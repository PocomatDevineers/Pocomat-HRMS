from datetime import date, datetime, timedelta
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from accounts.models import User, UserRole
from core.api.exceptions import (
    ConflictAppError,
    PermissionDeniedAppError,
    ValidationAppError,
)
from core.services import business_today, record_audit
from leave_request.models import (
    LeaveBalance,
    LeaveDecision,
    LeaveDecisionChoice,
    LeaveReasonCategory,
    LeaveRequest,
    LeaveRequestAllocation,
    LeaveRequestStatus,
    LeaveType,
)
from leave_request.services.balances import ensure_monthly_balances, get_balance_pending_days
from leave_request.services.dates import format_month, split_working_days_by_month
from leave_request.services.documents import is_proof_required, is_proof_upload_window_open
from leave_request.services.scope import (
    can_decide_leave_request,
    get_leave_approvers,
    is_admin_or_manager,
)
from notifications.models import NotificationType
from notifications.services import (
    create_notification,
    notify_many,
    render_leave_cancelled,
    render_leave_decided,
    render_leave_requested,
    render_leave_reverted_by_admin,
)


@transaction.atomic
def submit_leave_request(
    *,
    actor: User,
    leave_type: LeaveType,
    start_date: date,
    end_date: date,
    is_half_day: bool = False,
    reason_category: str = "",
    reason: str = "",
    ip_address: str | None = None,
) -> LeaveRequest:
    """Create and submit a leave request with per-month balance checks, locking, and allocations."""
    if not leave_type.is_active:
        raise ValidationAppError(
            "This leave type is inactive and cannot be requested.",
            code="leave_type_inactive",
        )

    cleaned_category = (reason_category or "").strip().lower()
    if cleaned_category not in LeaveReasonCategory.values:
        raise ValidationAppError(
            "Invalid or missing leave reason category.",
            code="validation_error",
            details={
                "reason_category": [
                    f"Reason category is required and must be one of: {', '.join(LeaveReasonCategory.values)}."
                ]
            },
        )

    cleaned_reason = (reason or "").strip()
    min_reason_len = int(getattr(settings, "LEAVE_REASON_MIN_LENGTH", 10))
    if len(cleaned_reason) < min_reason_len:
        raise ValidationAppError(
            f"Leave reason must be at least {min_reason_len} characters.",
            code="validation_error",
            details={
                "reason": [
                    f"Leave reason is required and must be at least {min_reason_len} characters."
                ]
            },
        )

    if end_date < start_date:
        raise ValidationAppError(
            "End date cannot be earlier than start date.",
            code="invalid_date_range",
            details={"end_date": ["End date must be on or after start date."]},
        )

    if is_half_day and start_date != end_date:
        raise ValidationAppError(
            "Half-day leave is only valid when start_date equals end_date.",
            code="invalid_half_day",
            details={"is_half_day": ["Half-day leave requires start_date == end_date."]},
        )

    today = business_today()
    max_backdate = int(getattr(settings, "LEAVE_MAX_BACKDATE_DAYS", 7))
    if (today - start_date).days > max_backdate:
        raise ValidationAppError(
            f"Leave start date cannot be more than {max_backdate} days in the past.",
            code="leave_backdate_limit_exceeded",
            details={"start_date": [f"Cannot backdate more than {max_backdate} days."]},
        )

    days_count, days_by_month = split_working_days_by_month(
        start_date,
        end_date,
        is_half_day=is_half_day,
    )
    touched_months = sorted(days_by_month.keys())

    # Lock existing pending/approved requests for this requester to prevent concurrent overlap races
    has_overlap = (
        LeaveRequest.objects.select_for_update()
        .filter(
            requester=actor,
            status__in=[LeaveRequestStatus.PENDING, LeaveRequestStatus.APPROVED],
            start_date__lte=end_date,
            end_date__gte=start_date,
        )
        .exists()
    )
    if has_overlap:
        raise ConflictAppError(
            "You already have an overlapping pending or approved leave request.",
            code="leave_request_overlap",
        )

    self_approval_enabled = bool(
        getattr(settings, "LEAVE_SELF_APPROVAL_FOR_ADMINS_AND_MANAGERS", False)
    )
    proof_needed = is_proof_required(cleaned_category)
    auto_approve = (not proof_needed) and (
        (not leave_type.requires_approval) or (self_approval_enabled and is_admin_or_manager(actor))
    )

    balance_by_month: dict[date, LeaveBalance] = {}
    if leave_type.tracks_balance:
        # Ensure monthly balances exist chronologically, accounting for earlier slices of this request
        in_flight_reserved: dict[date, Decimal] = {}
        for m in touched_months:
            ensure_monthly_balances(
                user=actor,
                leave_type=leave_type,
                up_to_month=m,
                reserved_by_month=in_flight_reserved,
            )
            in_flight_reserved[m] = days_by_month[m]

        # Lock affected balance rows in ascending period_start order (deadlock-free)
        locked_balances = list(
            LeaveBalance.objects.select_for_update()
            .filter(
                user=actor,
                leave_type=leave_type,
                period_start__in=touched_months,
            )
            .order_by("period_start")
        )
        balance_by_month = {b.period_start: b for b in locked_balances}

        month_details: list[dict[str, str]] = []
        any_short = False
        for m in touched_months:
            req_days = days_by_month[m]
            bal = balance_by_month.get(m)
            if bal is None:
                rem_days = Decimal("0.0")
                any_short = True
            else:
                pend_days = get_balance_pending_days(bal)
                rem_days = bal.allocated_days - bal.used_days - pend_days
                if req_days > rem_days:
                    any_short = True
            month_details.append(
                {
                    "month": format_month(m),
                    "requested": str(req_days),
                    "remaining": str(max(Decimal("0.0"), rem_days)),
                }
            )

        if any_short:
            raise ValidationAppError(
                "Insufficient leave balance.",
                code="insufficient_leave_balance",
                details={"months": month_details},
            )

    initial_status = LeaveRequestStatus.APPROVED if auto_approve else LeaveRequestStatus.PENDING
    leave_request = LeaveRequest.objects.create(
        requester=actor,
        leave_type=leave_type,
        start_date=start_date,
        end_date=end_date,
        is_half_day=is_half_day,
        reason_category=cleaned_category,
        reason=cleaned_reason,
        status=initial_status,
        days_count=days_count,
    )

    if leave_type.tracks_balance:
        allocations = [
            LeaveRequestAllocation(
                leave_request=leave_request,
                leave_balance=balance_by_month[m],
                days=days_by_month[m],
            )
            for m in touched_months
        ]
        LeaveRequestAllocation.objects.bulk_create(allocations)
        if auto_approve:
            for m in touched_months:
                bal = balance_by_month[m]
                bal.used_days += days_by_month[m]
                bal.save(update_fields=["used_days", "updated_at"])

    record_audit(
        actor=actor,
        action="leave_request.submitted",
        target_type="LeaveRequest",
        target_id=leave_request.id,
        before=None,
        after={
            "leave_type_id": str(leave_type.id),
            "start_date": start_date.isoformat(),
            "end_date": end_date.isoformat(),
            "is_half_day": is_half_day,
            "days_count": str(days_count),
            "status": leave_request.status,
            "allocations": [
                {"month": format_month(m), "days": str(days_by_month[m])} for m in touched_months
            ]
            if leave_type.tracks_balance
            else [],
        },
        reason=leave_request.reason,
        ip_address=ip_address,
    )

    if auto_approve:
        decision = LeaveDecision.objects.create(
            leave_request=leave_request,
            decider=actor,
            decision=LeaveDecisionChoice.APPROVED,
            comment="Auto-approved",
            decided_at=leave_request.created_at,
        )
        record_audit(
            actor=actor,
            action="leave_request.auto_approved",
            target_type="LeaveRequest",
            target_id=leave_request.id,
            before={"status": LeaveRequestStatus.PENDING},
            after={
                "status": LeaveRequestStatus.APPROVED,
                "decision_id": str(decision.id),
            },
            reason="Auto-approved per policy",
            ip_address=ip_address,
        )
        from attendance.services import recompute_attendance

        recompute_attendance(
            user_ids=[actor.id],
            date_from=start_date,
            date_to=end_date,
        )
    else:
        title, message = render_leave_requested(
            requester=actor,
            leave_type_name=leave_type.name,
            start_date=start_date,
            end_date=end_date,
        )
        notify_many(
            recipients=get_leave_approvers(leave_request),
            notification_type=NotificationType.LEAVE_REQUESTED,
            title=title,
            message=message,
            actor=actor,
            related_object_type="leave_request",
            related_object_id=leave_request.id,
        )

    return leave_request


@transaction.atomic
def decide_leave_request(
    *,
    actor: User,
    leave_request: LeaveRequest,
    decision: str,
    comment: str = "",
    ip_address: str | None = None,
) -> LeaveDecision:
    """Approve or reject a pending leave request atomically using its frozen LeaveRequestAllocation rows."""
    locked_req = (
        LeaveRequest.objects.select_for_update()
        .select_related("requester", "leave_type")
        .get(pk=leave_request.pk)
    )

    if not can_decide_leave_request(actor, locked_req):
        raise PermissionDeniedAppError(
            "You are not authorized to decide this leave request.",
            code="cannot_decide_leave_request",
        )

    if locked_req.status != LeaveRequestStatus.PENDING:
        raise ConflictAppError(
            "Only pending leave requests can be decided.",
            code="leave_request_already_decided",
        )

    if decision not in LeaveDecisionChoice.values:
        raise ValidationAppError(
            "Invalid decision.",
            code="invalid_decision",
            details={
                "decision": [f"Decision must be one of: {', '.join(LeaveDecisionChoice.values)}."]
            },
        )

    before_status = locked_req.status
    if decision == LeaveDecisionChoice.APPROVED:
        if is_proof_required(locked_req.reason_category) and not locked_req.documents.exists():
            window_open, deadline_date = is_proof_upload_window_open(locked_req)
            if not window_open and deadline_date is not None:
                raise ConflictAppError(
                    f"Proof document is required before approving this leave request, and the "
                    f"upload deadline ({deadline_date.isoformat()} in Asia/Kathmandu) has passed "
                    "without a document. This request stays pending and can only be rejected or cancelled.",
                    code="leave_document_required",
                )
            raise ConflictAppError(
                "A proof document is required before approving this leave request. "
                "If the travel proof deadline has passed without a document, the request "
                "stays pending and can only be rejected or cancelled.",
                code="leave_document_required",
            )
        if locked_req.leave_type.tracks_balance:
            allocations = list(
                LeaveRequestAllocation.objects.filter(leave_request=locked_req)
                .select_related("leave_balance")
                .order_by("leave_balance__period_start")
            )
            if not allocations:
                raise ConflictAppError(
                    "Insufficient leave balance to approve this request.",
                    code="insufficient_leave_balance",
                )
            balance_ids = [a.leave_balance_id for a in allocations]
            locked_balances = {
                b.id: b
                for b in LeaveBalance.objects.select_for_update()
                .filter(id__in=balance_ids)
                .order_by("period_start")
            }
            for alloc in allocations:
                bal = locked_balances.get(alloc.leave_balance_id)
                if bal is None or (bal.used_days + alloc.days) > bal.allocated_days:
                    raise ConflictAppError(
                        "Insufficient leave balance to approve this request.",
                        code="insufficient_leave_balance",
                    )
            for alloc in allocations:
                bal = locked_balances[alloc.leave_balance_id]
                bal.used_days += alloc.days
                bal.save(update_fields=["used_days", "updated_at"])
        locked_req.status = LeaveRequestStatus.APPROVED
    else:
        locked_req.status = LeaveRequestStatus.REJECTED

    locked_req.save(update_fields=["status", "updated_at"])

    decision_obj = LeaveDecision.objects.create(
        leave_request=locked_req,
        decider=actor,
        decision=decision,
        comment=(comment or "").strip(),
        decided_at=timezone.now(),
    )

    record_audit(
        actor=actor,
        action="leave_request.decided",
        target_type="LeaveRequest",
        target_id=locked_req.id,
        before={"status": before_status},
        after={
            "status": locked_req.status,
            "decision_id": str(decision_obj.id),
            "decision": decision_obj.decision,
            "decider_id": str(actor.id),
        },
        reason=decision_obj.comment,
        ip_address=ip_address,
    )
    title, message = render_leave_decided(
        decider=actor,
        leave_type_name=locked_req.leave_type.name,
        start_date=locked_req.start_date,
        end_date=locked_req.end_date,
        decision=decision_obj.decision,
        comment=decision_obj.comment,
    )
    create_notification(
        recipient=locked_req.requester,
        notification_type=NotificationType.LEAVE_DECIDED,
        title=title,
        message=message,
        actor=actor,
        related_object_type="leave_request",
        related_object_id=locked_req.id,
    )
    if decision_obj.decision == LeaveDecisionChoice.APPROVED:
        from attendance.services import recompute_attendance

        recompute_attendance(
            user_ids=[locked_req.requester_id],
            date_from=locked_req.start_date,
            date_to=locked_req.end_date,
        )
    return decision_obj


def get_leave_revert_deadline(leave_request: LeaveRequest) -> datetime | None:
    """Return the UTC/aware deadline until which an approved leave request may be reverted."""
    if leave_request.status != LeaveRequestStatus.APPROVED:
        return None

    prefetched_decisions = getattr(leave_request, "ordered_decisions", None)
    if prefetched_decisions is not None:
        approval_decision = next(
            (d for d in prefetched_decisions if d.decision == LeaveDecisionChoice.APPROVED),
            None,
        )
    else:
        approval_decision = (
            leave_request.decisions.filter(decision=LeaveDecisionChoice.APPROVED)
            .order_by("-decided_at", "-created_at")
            .first()
        )

    if (
        approval_decision is None
        or approval_decision.decider_id == leave_request.requester_id
        or not leave_request.leave_type.requires_approval
        or approval_decision.comment == "Auto-approved"
    ):
        approved_at = leave_request.created_at
    else:
        approved_at = approval_decision.decided_at

    revert_window_hours = int(getattr(settings, "LEAVE_REVERT_WINDOW_HOURS", 24))
    return approved_at + timedelta(hours=revert_window_hours)


def can_revert_leave_request(
    user: User | None,
    leave_request: LeaveRequest,
    *,
    now: datetime | None = None,
    today: date | None = None,
) -> bool:
    """Return True if `user` can currently revert this approved `leave_request`."""
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return False
    if leave_request.status != LeaveRequestStatus.APPROVED:
        return False
    if leave_request.requester_id != user.pk and user.role != UserRole.ADMIN:
        return False

    current_day = today if today is not None else business_today()
    if leave_request.start_date < current_day:
        return False

    deadline = get_leave_revert_deadline(leave_request)
    if deadline is None:
        return False

    current_now = now if now is not None else timezone.now()
    return current_now <= deadline


@transaction.atomic
def cancel_leave_request(
    *,
    actor: User,
    leave_request: LeaveRequest,
    reason: str = "",
    ip_address: str | None = None,
) -> LeaveRequest:
    """Cancel a pending leave request (requester only) or revert an approved leave request
    (requester or Admin) within LEAVE_REVERT_WINDOW_HOURS when start_date >= business_today().

    Restores `used_days` from each frozen `LeaveRequestAllocation` without recomputing from dates.
    """
    locked_req = (
        LeaveRequest.objects.select_for_update()
        .select_related("requester", "leave_type")
        .get(pk=leave_request.pk)
    )

    before_status = locked_req.status
    is_requester = locked_req.requester_id == actor.pk
    is_admin = actor.role == UserRole.ADMIN

    if before_status == LeaveRequestStatus.PENDING:
        if not is_requester:
            raise PermissionDeniedAppError(
                "Only the requester may cancel this leave request.",
                code="not_leave_requester",
            )
    elif before_status == LeaveRequestStatus.APPROVED:
        if not (is_requester or is_admin):
            raise PermissionDeniedAppError(
                "Only the requester or an admin may cancel an approved leave request.",
                code="not_leave_requester",
            )
        if locked_req.start_date < business_today():
            raise ConflictAppError(
                "Approved leave requests cannot be reverted after their start date has passed.",
                code="leave_request_cannot_cancel",
            )

        revert_window_hours = int(getattr(settings, "LEAVE_REVERT_WINDOW_HOURS", 24))
        deadline = get_leave_revert_deadline(locked_req)
        if deadline is None or timezone.now() > deadline:
            raise ConflictAppError(
                f"Approved leave requests can only be reverted within {revert_window_hours} hours of approval.",
                code="leave_revert_window_closed",
            )
    else:
        if not (is_requester or is_admin):
            raise PermissionDeniedAppError(
                "Only the requester may cancel this leave request.",
                code="not_leave_requester",
            )
        raise ConflictAppError(
            "Only pending or current/future approved leave requests can be cancelled.",
            code="leave_request_cannot_cancel",
        )

    if before_status == LeaveRequestStatus.APPROVED and locked_req.leave_type.tracks_balance:
        allocations = list(
            LeaveRequestAllocation.objects.filter(leave_request=locked_req)
            .select_related("leave_balance")
            .order_by("leave_balance__period_start")
        )
        if allocations:
            balance_ids = [a.leave_balance_id for a in allocations]
            locked_balances = {
                b.id: b
                for b in LeaveBalance.objects.select_for_update()
                .filter(id__in=balance_ids)
                .order_by("period_start")
            }
            for alloc in allocations:
                bal = locked_balances.get(alloc.leave_balance_id)
                if bal is not None:
                    bal.used_days = max(Decimal("0.0"), bal.used_days - alloc.days)
                    bal.save(update_fields=["used_days", "updated_at"])

    locked_req.status = LeaveRequestStatus.CANCELLED
    locked_req.save(update_fields=["status", "updated_at"])

    record_audit(
        actor=actor,
        action="leave_request.cancelled",
        target_type="LeaveRequest",
        target_id=locked_req.id,
        before={"status": before_status},
        after={"status": LeaveRequestStatus.CANCELLED},
        reason=(reason or "").strip(),
        ip_address=ip_address,
    )
    if before_status in (LeaveRequestStatus.PENDING, LeaveRequestStatus.APPROVED):
        title, message = render_leave_cancelled(
            requester=locked_req.requester,
            leave_type_name=locked_req.leave_type.name,
            start_date=locked_req.start_date,
            end_date=locked_req.end_date,
        )
        notify_many(
            recipients=get_leave_approvers(locked_req),
            notification_type=NotificationType.LEAVE_CANCELLED,
            title=title,
            message=message,
            actor=actor,
            related_object_type="leave_request",
            related_object_id=locked_req.id,
        )
        if before_status == LeaveRequestStatus.APPROVED and actor.pk != locked_req.requester_id:
            req_title, req_message = render_leave_reverted_by_admin(
                admin=actor,
                leave_type_name=locked_req.leave_type.name,
                start_date=locked_req.start_date,
                end_date=locked_req.end_date,
            )
            create_notification(
                recipient=locked_req.requester,
                notification_type=NotificationType.LEAVE_CANCELLED,
                title=req_title,
                message=req_message,
                actor=actor,
                related_object_type="leave_request",
                related_object_id=locked_req.id,
            )
    if before_status == LeaveRequestStatus.APPROVED:
        from attendance.services import recompute_attendance

        recompute_attendance(
            user_ids=[locked_req.requester_id],
            date_from=locked_req.start_date,
            date_to=locked_req.end_date,
        )
    return locked_req
