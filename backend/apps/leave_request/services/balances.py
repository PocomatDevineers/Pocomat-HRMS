from decimal import Decimal

from django.db import IntegrityError, transaction
from django.db.models import Sum

from accounts.models import User, UserRole
from core.api.exceptions import ConflictAppError, ValidationAppError
from core.services import record_audit
from leave_request.models import LeaveBalance, LeaveRequest, LeaveRequestStatus, LeaveType
from organization.models import Department


def get_pending_days(user: User, leave_type: LeaveType, year: int) -> Decimal:
    """Return total days currently reserved by pending requests for `(user, leave_type, year)`."""
    agg = LeaveRequest.objects.filter(
        requester=user,
        leave_type=leave_type,
        leave_year=year,
        status=LeaveRequestStatus.PENDING,
    ).aggregate(total=Sum("days_count"))
    return agg["total"] or Decimal("0.0")


@transaction.atomic
def create_leave_balance(
    *,
    actor: User,
    user: User,
    leave_type: LeaveType,
    year: int,
    allocated_days: Decimal,
    used_days: Decimal = Decimal("0.0"),
    reason: str = "",
    ip_address: str | None = None,
) -> LeaveBalance:
    if allocated_days < Decimal("0.0") or used_days < Decimal("0.0"):
        raise ValidationAppError(
            "Allocated and used days must be non-negative.",
            code="invalid_balance_value",
        )

    if LeaveBalance.objects.filter(user=user, leave_type=leave_type, year=year).exists():
        raise ConflictAppError(
            "Leave balance already exists for this user, leave type, and year.",
            code="leave_balance_exists",
        )

    try:
        balance = LeaveBalance.objects.create(
            user=user,
            leave_type=leave_type,
            year=year,
            allocated_days=allocated_days,
            used_days=used_days,
        )
    except IntegrityError as exc:
        raise ConflictAppError(
            "Leave balance already exists for this user, leave type, and year.",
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
            "year": year,
            "allocated_days": str(balance.allocated_days),
            "used_days": str(balance.used_days),
        },
        reason=reason,
        ip_address=ip_address,
    )
    return balance


@transaction.atomic
def adjust_leave_balance(
    *,
    actor: User,
    balance: LeaveBalance,
    allocated_days: Decimal | None = None,
    used_days: Decimal | None = None,
    reason: str = "",
    ip_address: str | None = None,
) -> LeaveBalance:
    locked = LeaveBalance.objects.select_for_update().get(pk=balance.pk)
    before = {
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

    if used_days is not None:
        if used_days < Decimal("0.0"):
            raise ValidationAppError(
                "Used days must be non-negative.",
                code="invalid_balance_value",
            )
        locked.used_days = used_days

    locked.save(update_fields=["allocated_days", "used_days", "updated_at"])

    after = {
        "allocated_days": str(locked.allocated_days),
        "used_days": str(locked.used_days),
    }
    if before != after:
        record_audit(
            actor=actor,
            action="leave_balance.adjusted",
            target_type="LeaveBalance",
            target_id=locked.id,
            before=before,
            after=after,
            reason=reason,
            ip_address=ip_address,
        )
    return locked


@transaction.atomic
def bulk_allocate_balances(
    *,
    actor: User,
    leave_type: LeaveType,
    year: int,
    allocated_days: Decimal,
    role: str | None = None,
    department: Department | None = None,
    reason: str = "",
    ip_address: str | None = None,
) -> dict:
    """Bulk-create LeaveBalance rows for active users (optionally filtered by role/department).

    Skips users who already have a balance for `(leave_type, year)`.
    """
    if allocated_days < Decimal("0.0"):
        raise ValidationAppError(
            "Allocated days must be non-negative.",
            code="invalid_balance_value",
        )
    if role is not None and role not in UserRole.values:
        raise ValidationAppError("Invalid role filter.", code="invalid_role")

    users_qs = User.objects.filter(is_active=True)
    if role is not None:
        users_qs = users_qs.filter(role=role)
    if department is not None:
        users_qs = users_qs.filter(
            department_memberships__department=department,
            department_memberships__end_date__isnull=True,
        ).distinct()

    target_user_ids = list(users_qs.values_list("id", flat=True))
    existing_user_ids = set(
        LeaveBalance.objects.filter(
            user_id__in=target_user_ids,
            leave_type=leave_type,
            year=year,
        ).values_list("user_id", flat=True)
    )

    to_create = [
        LeaveBalance(
            user_id=uid,
            leave_type=leave_type,
            year=year,
            allocated_days=allocated_days,
            used_days=Decimal("0.0"),
        )
        for uid in target_user_ids
        if uid not in existing_user_ids
    ]
    if to_create:
        LeaveBalance.objects.bulk_create(to_create, ignore_conflicts=True)

    result = {
        "leave_type_id": str(leave_type.id),
        "year": year,
        "allocated_days": str(allocated_days),
        "created_count": len(to_create),
        "skipped_count": len(existing_user_ids),
    }

    record_audit(
        actor=actor,
        action="leave_balance.bulk_allocated",
        target_type="LeaveType",
        target_id=leave_type.id,
        before=None,
        after={
            **result,
            "role_filter": role,
            "department_id_filter": str(department.id) if department else None,
        },
        reason=reason,
        ip_address=ip_address,
    )
    return result
