from datetime import date, datetime, timedelta

from django.conf import settings
from django.db import transaction

from accounts.models import User, UserRole
from attendance.models import AttendanceCorrection, AttendanceDay, AttendanceStatus
from attendance.services.recompute import recompute_attendance
from core.api.exceptions import (
    ConflictAppError,
    PermissionDeniedAppError,
    ValidationAppError,
)
from core.services import business_today, record_audit
from notifications.models import NotificationType
from notifications.services import create_notification, render_attendance_corrected


@transaction.atomic
def create_correction(
    *,
    actor: User,
    target_user: User,
    target_date: date,
    reason: str,
    corrected_first_in: datetime | None = None,
    corrected_last_out: datetime | None = None,
    status_override: str | None = None,
    ip_address: str | None = None,
) -> tuple[AttendanceCorrection, AttendanceDay | None]:
    """Create an immutable AttendanceCorrection (Admin only, within window), recompute, audit, and notify."""
    if actor is None or not getattr(actor, "is_authenticated", False) or not actor.is_active:
        raise PermissionDeniedAppError(
            "Only admins may create attendance corrections.",
            code="permission_denied",
        )

    if actor.role != UserRole.ADMIN:
        raise PermissionDeniedAppError(
            "Only admins may create attendance corrections.",
            code="permission_denied",
        )

    if actor.pk == target_user.pk:
        raise PermissionDeniedAppError(
            "You cannot correct your own attendance.",
            code="cannot_correct_own_attendance",
        )

    today = business_today()
    window_days = int(getattr(settings, "ATTENDANCE_CORRECTION_WINDOW_DAYS", 3))
    earliest_allowed = today - timedelta(days=window_days)
    if target_date > today or target_date < earliest_allowed:
        raise ConflictAppError(
            f"Attendance corrections are only allowed from {earliest_allowed.isoformat()} through {today.isoformat()}.",
            code="correction_window_closed",
        )

    cleaned_reason = (reason or "").strip()
    if not cleaned_reason:
        raise ValidationAppError(
            "Correction reason is required.",
            code="validation_error",
            details={"reason": ["Reason cannot be empty."]},
        )

    if corrected_first_in is None and corrected_last_out is None and status_override is None:
        raise ValidationAppError(
            "At least one of corrected_first_in, corrected_last_out, or status_override is required.",
            code="validation_error",
        )

    if (
        corrected_first_in is not None
        and corrected_last_out is not None
        and corrected_last_out < corrected_first_in
    ):
        raise ValidationAppError(
            "corrected_last_out cannot be earlier than corrected_first_in.",
            code="invalid_time_range",
        )

    if status_override is not None and status_override not in AttendanceStatus.values:
        raise ValidationAppError(
            "Invalid status_override.",
            code="invalid_attendance_status",
        )

    correction = AttendanceCorrection.objects.create(
        user=target_user,
        date=target_date,
        corrected_first_in=corrected_first_in,
        corrected_last_out=corrected_last_out,
        status_override=status_override,
        reason=cleaned_reason,
        created_by=actor,
    )

    recompute_attendance(
        user_ids=[target_user.id],
        date_from=target_date,
        date_to=target_date,
        target_pairs={(target_user.id, target_date)},
    )
    day_obj = AttendanceDay.objects.filter(user=target_user, date=target_date).first()

    record_audit(
        actor=actor,
        action="attendance.corrected",
        target_type="AttendanceCorrection",
        target_id=correction.id,
        before=None,
        after={
            "user_id": str(target_user.id),
            "date": target_date.isoformat(),
            "corrected_first_in": (corrected_first_in.isoformat() if corrected_first_in else None),
            "corrected_last_out": (corrected_last_out.isoformat() if corrected_last_out else None),
            "status_override": status_override,
            "resulting_status": day_obj.status if day_obj else None,
        },
        reason=cleaned_reason,
        ip_address=ip_address,
    )

    title, message = render_attendance_corrected(
        actor=actor,
        attendance_date=target_date,
        status=day_obj.status if day_obj else (status_override or "updated"),
    )
    create_notification(
        recipient=target_user,
        notification_type=NotificationType.ATTENDANCE_CORRECTED,
        title=title,
        message=message,
        actor=actor,
        related_object_type="attendance_day",
        related_object_id=day_obj.id if day_obj else correction.id,
    )

    return correction, day_obj
