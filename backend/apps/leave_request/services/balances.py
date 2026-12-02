from datetime import date
from decimal import Decimal
from uuid import UUID

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import DecimalField, Exists, OuterRef, Subquery, Sum
from django.db.models.functions import Coalesce

from accounts.models import User, UserRole
from core.api.exceptions import ConflictAppError, ValidationAppError
from core.services import record_audit
from leave_request.models import (
    LeaveBalance,
    LeaveRequestAllocation,
    LeaveRequestStatus,
    LeaveType,
)
from leave_request.services.dates import add_months, format_month, parse_month_param
from organization.models import Department
from organization.services import get_employment_window


def annotate_balances_with_pending(queryset):
    """Annotate a `LeaveBalance` queryset with `pending_days_annotated` from pending allocations."""
    pending_sq = (
        LeaveRequestAllocation.objects.filter(
            leave_balance_id=OuterRef("pk"),
            leave_request__status=LeaveRequestStatus.PENDING,
        )
        .values("leave_balance_id")
        .annotate(total=Sum("days"))
        .values("total")[:1]
    )
    return queryset.annotate(
        pending_days_annotated=Coalesce(
            Subquery(pending_sq, output_field=DecimalField(max_digits=5, decimal_places=1)),
            Decimal("0.0"),
        )
    )


def get_balance_pending_days(balance: LeaveBalance) -> Decimal:
    """Return total days currently reserved by pending allocations on `balance`."""
    annotated = getattr(balance, "pending_days_annotated", None)
    if annotated is not None:
        return annotated
    agg = LeaveRequestAllocation.objects.filter(
        leave_balance=balance,
        leave_request__status=LeaveRequestStatus.PENDING,
    ).aggregate(total=Sum("days"))
    return agg["total"] or Decimal("0.0")


def get_pending_days(user: User, leave_type: LeaveType, period_start: date) -> Decimal:
    """Return total pending allocation days for `(user, leave_type, period_start)`."""
    agg = LeaveRequestAllocation.objects.filter(
        leave_balance__user=user,
        leave_balance__leave_type=leave_type,
        leave_balance__period_start=period_start.replace(day=1),
        leave_request__status=LeaveRequestStatus.PENDING,
    ).aggregate(total=Sum("days"))
    return agg["total"] or Decimal("0.0")


def _get_configured_accrual_start_month() -> date | None:
    """Return `LEAVE_ACCRUAL_START_MONTH` parsed as `date(YYYY, MM, 1)`, or `None` if unset/empty."""
    raw = getattr(settings, "LEAVE_ACCRUAL_START_MONTH", "")
    if raw is None or (isinstance(raw, str) and not raw.strip()):
        return None
    return parse_month_param(raw, default_today=False, field_name="LEAVE_ACCRUAL_START_MONTH")


def _get_user_accrual_month_bounds(user: User, up_to_month: date) -> tuple[date, date] | None:
    """Return `(start_month, end_month)` for `user` up to `up_to_month`, or `None` if ineligible."""
    accrual_roles = set(
        getattr(
            settings,
            "LEAVE_ACCRUAL_ROLES",
            ["admin", "employee", "intern", "student"],
        )
    )
    if not user.is_active or user.role not in accrual_roles:
        return None

    target_month = up_to_month.replace(day=1)
    emp_start, emp_end = get_employment_window(user)
    emp_start_month = emp_start.replace(day=1)

    configured_start = _get_configured_accrual_start_month()
    effective_start = (
        max(emp_start_month, configured_start) if configured_start is not None else emp_start_month
    )

    max_backfill = int(getattr(settings, "LEAVE_BALANCE_MAX_BACKFILL_MONTHS", 24))
    backfill_floor = add_months(target_month, -max_backfill)
    start_month = max(effective_start, backfill_floor)
    end_month = min(target_month, emp_end.replace(day=1)) if emp_end is not None else target_month

    if start_month > end_month:
        return None
    return start_month, end_month


@transaction.atomic
def ensure_monthly_balances(
    user: User,
    leave_type: LeaveType,
    up_to_month: date,
    *,
    reserved_by_month: dict[date, Decimal] | None = None,
) -> list[LeaveBalance]:
    """Create any missing monthly `LeaveBalance` rows in chronological order up to `up_to_month`.

    - Starts at the later of the user's employment start month (via `get_employment_window`)
      and `LEAVE_ACCRUAL_START_MONTH` (when configured), capped at
      `LEAVE_BALANCE_MAX_BACKFILL_MONTHS` (default 24) before `up_to_month`.
    - No balance rows are ever created before `LEAVE_ACCRUAL_START_MONTH`, and carry-over
      starts from zero in that first month.
    - Never modifies an existing `LeaveBalance` row.
    - For each new row: `allocated_days = monthly_allowance + carried_in_days`, where
      `carried_in_days = min(carry_over_max_days, max(0, prev.allocated - prev.used - prev.pending))`
      when `leave_type.carries_over` is True, and `0.0` otherwise.
    - Simplification: a request that is `pending` at the moment the next month's row is
      created reduces `remaining` for carry-over purposes; if rejected later, the next
      month's `carried_in_days` is not retroactively recomputed.
    """
    if not leave_type.tracks_balance:
        return []

    bounds = _get_user_accrual_month_bounds(user, up_to_month)
    if bounds is None:
        return []
    start_month, end_month = bounds
    configured_start = _get_configured_accrual_start_month()
    query_floor = add_months(start_month, -1)
    if configured_start is not None and query_floor < configured_start:
        query_floor = configured_start

    existing_qs = annotate_balances_with_pending(
        LeaveBalance.objects.filter(
            user=user,
            leave_type=leave_type,
            period_start__gte=query_floor,
            period_start__lte=end_month,
        ).order_by("period_start")
    )
    by_month: dict[date, LeaveBalance] = {b.period_start: b for b in existing_qs}

    cur = start_month
    while cur <= end_month:
        if cur not in by_month:
            if not leave_type.carries_over or (
                configured_start is not None and cur <= configured_start
            ):
                carried_in = Decimal("0.0")
            else:
                prev_month = add_months(cur, -1)
                prev_bal = by_month.get(prev_month)
                if prev_bal is None:
                    carried_in = Decimal("0.0")
                else:
                    prev_pend = get_balance_pending_days(prev_bal)
                    extra_res = (reserved_by_month or {}).get(prev_month, Decimal("0.0"))
                    prev_rem = max(
                        Decimal("0.0"),
                        prev_bal.allocated_days - prev_bal.used_days - prev_pend - extra_res,
                    )
                    carried_in = min(leave_type.carry_over_max_days, prev_rem).quantize(
                        Decimal("0.1")
                    )

            allocated = (leave_type.monthly_allowance + carried_in).quantize(Decimal("0.1"))
            bal, created = LeaveBalance.objects.get_or_create(
                user=user,
                leave_type=leave_type,
                period_start=cur,
                defaults={
                    "carried_in_days": carried_in,
                    "allocated_days": allocated,
                    "used_days": Decimal("0.0"),
                },
            )
            if created:
                bal.pending_days_annotated = Decimal("0.0")
            by_month[cur] = bal
        cur = add_months(cur, 1)

    return [by_month[m] for m in sorted(by_month) if start_month <= m <= end_month]


def ensure_user_monthly_balances_for_active_types(user: User, up_to_month: date) -> None:
    """Ensure monthly balances exist for `user` across all active balance-tracked leave types
    in a bounded O(1) number of queries."""
    target_month = up_to_month.replace(day=1)
    accrual_roles = set(
        getattr(
            settings,
            "LEAVE_ACCRUAL_ROLES",
            ["admin", "employee", "intern", "student"],
        )
    )
    if not user.is_active or user.role not in accrual_roles:
        return

    # Fast single-query check (no savepoint unless a balance row is actually missing)
    has_balance_for_month = LeaveBalance.objects.filter(
        leave_type_id=OuterRef("pk"),
        user=user,
        period_start=target_month,
    )
    if (
        not LeaveType.objects.filter(is_active=True, tracks_balance=True)
        .exclude(Exists(has_balance_for_month))
        .exists()
    ):
        return

    bounds = _get_user_accrual_month_bounds(user, target_month)
    if bounds is None:
        return
    start_month, end_month = bounds
    configured_start = _get_configured_accrual_start_month()
    query_floor = add_months(start_month, -1)
    if configured_start is not None and query_floor < configured_start:
        query_floor = configured_start

    with transaction.atomic():
        active_types = list(
            LeaveType.objects.filter(is_active=True, tracks_balance=True).order_by("name")
        )
        if not active_types:
            return

        existing_rows = list(
            annotate_balances_with_pending(
                LeaveBalance.objects.filter(
                    user=user,
                    leave_type__in=active_types,
                    period_start__gte=query_floor,
                    period_start__lte=end_month,
                )
            )
        )
        by_type_month: dict[tuple[UUID, date], LeaveBalance] = {
            (b.leave_type_id, b.period_start): b for b in existing_rows
        }

        to_create: list[LeaveBalance] = []
        for lt in active_types:
            cur = start_month
            while cur <= end_month:
                if (lt.id, cur) not in by_type_month:
                    if not lt.carries_over or (
                        configured_start is not None and cur <= configured_start
                    ):
                        carried_in = Decimal("0.0")
                    else:
                        prev_bal = by_type_month.get((lt.id, add_months(cur, -1)))
                        if prev_bal is None:
                            carried_in = Decimal("0.0")
                        else:
                            prev_pend = get_balance_pending_days(prev_bal)
                            prev_rem = max(
                                Decimal("0.0"),
                                prev_bal.allocated_days - prev_bal.used_days - prev_pend,
                            )
                            carried_in = min(lt.carry_over_max_days, prev_rem).quantize(
                                Decimal("0.1")
                            )
                    allocated = (lt.monthly_allowance + carried_in).quantize(Decimal("0.1"))
                    new_bal = LeaveBalance(
                        user=user,
                        leave_type=lt,
                        period_start=cur,
                        carried_in_days=carried_in,
                        allocated_days=allocated,
                        used_days=Decimal("0.0"),
                    )
                    new_bal.pending_days_annotated = Decimal("0.0")
                    by_type_month[(lt.id, cur)] = new_bal
                    to_create.append(new_bal)
                cur = add_months(cur, 1)

        if to_create:
            LeaveBalance.objects.bulk_create(to_create, ignore_conflicts=True)


@transaction.atomic
def create_leave_balance(
    *,
    actor: User,
    user: User,
    leave_type: LeaveType,
    period_start: date | str,
    allocated_days: Decimal,
    carried_in_days: Decimal = Decimal("0.0"),
    used_days: Decimal = Decimal("0.0"),
    reason: str = "",
    ip_address: str | None = None,
) -> LeaveBalance:
    resolved_period = parse_month_param(period_start, default_today=False)

    if (
        allocated_days < Decimal("0.0")
        or carried_in_days < Decimal("0.0")
        or used_days < Decimal("0.0")
    ):
        raise ValidationAppError(
            "Allocated, carried-in, and used days must be non-negative.",
            code="invalid_balance_value",
        )

    if LeaveBalance.objects.filter(
        user=user,
        leave_type=leave_type,
        period_start=resolved_period,
    ).exists():
        raise ConflictAppError(
            "Leave balance already exists for this user, leave type, and month.",
            code="leave_balance_exists",
        )

    try:
        balance = LeaveBalance.objects.create(
            user=user,
            leave_type=leave_type,
            period_start=resolved_period,
            carried_in_days=carried_in_days,
            allocated_days=allocated_days,
            used_days=used_days,
        )
    except IntegrityError as exc:
        raise ConflictAppError(
            "Leave balance already exists for this user, leave type, and month.",
            code="leave_balance_exists",
        ) from exc

    record_audit(
        actor=actor,
        action="leave_balance.created",
        target_type="LeaveBalance",
        target_id=balance.id,
        before=None,
        after={
            "user_id": str(user.id),
            "leave_type_id": str(leave_type.id),
            "month": format_month(resolved_period),
            "period_start": resolved_period.isoformat(),
            "carried_in_days": str(balance.carried_in_days),
            "allocated_days": str(balance.allocated_days),
            "used_days": str(balance.used_days),
        },
        reason=(reason or "").strip(),
        ip_address=ip_address,
    )
    return balance


@transaction.atomic
def adjust_leave_balance(
    *,
    actor: User,
    balance: LeaveBalance,
    allocated_days: Decimal | None = None,
    carried_in_days: Decimal | None = None,
    used_days: Decimal | None = None,
    reason: str = "",
    ip_address: str | None = None,
) -> LeaveBalance:
    cleaned_reason = (reason or "").strip()
    if not cleaned_reason:
        raise ValidationAppError(
            "A reason is required when adjusting a leave balance.",
            code="validation_error",
            details={"reason": ["Reason is required for leave balance adjustments."]},
        )

    locked = LeaveBalance.objects.select_for_update().get(pk=balance.pk)
    before = {
        "month": format_month(locked.period_start),
        "period_start": locked.period_start.isoformat(),
        "carried_in_days": str(locked.carried_in_days),
        "allocated_days": str(locked.allocated_days),
        "used_days": str(locked.used_days),
    }

    if allocated_days is not None:
        if allocated_days < Decimal("0.0"):
            raise ValidationAppError(
                "Allocated days must be non-negative.",
                code="invalid_balance_value",
            )
        locked.allocated_days = allocated_days

    if carried_in_days is not None:
        if carried_in_days < Decimal("0.0"):
            raise ValidationAppError(
                "Carried-in days must be non-negative.",
                code="invalid_balance_value",
            )
        locked.carried_in_days = carried_in_days

    if used_days is not None:
        if used_days < Decimal("0.0"):
            raise ValidationAppError(
                "Used days must be non-negative.",
                code="invalid_balance_value",
            )
        locked.used_days = used_days

    locked.save(update_fields=["carried_in_days", "allocated_days", "used_days", "updated_at"])

    after = {
        "month": format_month(locked.period_start),
        "period_start": locked.period_start.isoformat(),
        "carried_in_days": str(locked.carried_in_days),
        "allocated_days": str(locked.allocated_days),
        "used_days": str(locked.used_days),
    }
    record_audit(
        actor=actor,
        action="leave_balance.adjusted",
        target_type="LeaveBalance",
        target_id=locked.id,
        before=before,
        after=after,
        reason=cleaned_reason,
        ip_address=ip_address,
    )
    return locked


@transaction.atomic
def bulk_allocate_balances(
    *,
    actor: User | None = None,
    month: str | date,
    leave_type: LeaveType | None = None,
    role: str | None = None,
    department: Department | None = None,
    reason: str = "",
    ip_address: str | None = None,
    record_audit_log: bool = True,
) -> dict:
    """Run monthly accrual (including chronological carry-over) for `month`.

    Skips `(user, leave_type, month)` rows that already exist; never modifies existing rows.
    """
    target_month = parse_month_param(month, default_today=False)

    if role is not None and role not in UserRole.values:
        raise ValidationAppError("Invalid role filter.", code="invalid_role")

    if leave_type is not None:
        leave_types = [leave_type] if leave_type.tracks_balance else []
    else:
        leave_types = list(
            LeaveType.objects.filter(is_active=True, tracks_balance=True).order_by("name")
        )

    accrual_roles = list(
        getattr(
            settings,
            "LEAVE_ACCRUAL_ROLES",
            ["admin", "employee", "intern", "student"],
        )
    )
    users_qs = User.objects.filter(is_active=True, role__in=accrual_roles).select_related("profile")
    if role is not None:
        users_qs = users_qs.filter(role=role)
    if department is not None:
        users_qs = users_qs.filter(
            department_memberships__department=department,
            department_memberships__end_date__isnull=True,
        ).distinct()

    users = list(users_qs.order_by("employee_id"))
    configured_start = _get_configured_accrual_start_month()
    created_count = 0
    skipped_count = 0

    for user in users:
        emp_start, emp_end = get_employment_window(user)
        effective_start = emp_start.replace(day=1)
        if configured_start is not None:
            effective_start = max(effective_start, configured_start)
        if target_month < effective_start:
            continue
        if emp_end is not None and target_month > emp_end.replace(day=1):
            continue

        for lt in leave_types:
            already_exists = LeaveBalance.objects.filter(
                user=user,
                leave_type=lt,
                period_start=target_month,
            ).exists()
            if already_exists:
                skipped_count += 1
            else:
                ensure_monthly_balances(user=user, leave_type=lt, up_to_month=target_month)
                if LeaveBalance.objects.filter(
                    user=user,
                    leave_type=lt,
                    period_start=target_month,
                ).exists():
                    created_count += 1

    result = {
        "month": format_month(target_month),
        "period_start": target_month.isoformat(),
        "leave_type_id": leave_type.id if leave_type is not None else None,
        "created_count": created_count,
        "skipped_count": skipped_count,
    }

    if record_audit_log and actor is not None:
        record_audit(
            actor=actor,
            action="leave_balance.bulk_allocated",
            target_type="LeaveType" if leave_type is not None else "LeaveBalance",
            target_id=leave_type.id if leave_type is not None else format_month(target_month),
            before=None,
            after={
                "month": result["month"],
                "period_start": result["period_start"],
                "leave_type_id": str(leave_type.id) if leave_type is not None else None,
                "created_count": created_count,
                "skipped_count": skipped_count,
                "role_filter": role,
                "department_id_filter": str(department.id) if department else None,
            },
            reason=(reason or "").strip(),
            ip_address=ip_address,
        )
    return result
