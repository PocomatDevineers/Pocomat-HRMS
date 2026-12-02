from calendar import monthrange
from datetime import date, time
from uuid import UUID

from django.conf import settings
from django.db.models import QuerySet

from accounts.models import User, UserRole
from attendance.models import AttendanceCorrection, AttendanceDay
from core.api.exceptions import (
    NotFoundAppError,
    PermissionDeniedAppError,
    ValidationAppError,
)
from core.services import business_today
from organization.services import get_managed_department_ids, get_visible_user_ids


def parse_hhmm(value: str, fallback: time) -> time:
    try:
        parts = str(value).strip().split(":")
        return time(int(parts[0]), int(parts[1]))
    except (ValueError, IndexError, TypeError):
        return fallback


def parse_attendance_date_range(
    *,
    date_from: str | date | None = None,
    date_to: str | date | None = None,
) -> tuple[date, date]:
    """Parse `(date_from, date_to)` defaulting to current month in Asia/Kathmandu, max 366 days."""
    today = business_today()
    month_start = today.replace(day=1)
    month_end = today.replace(day=monthrange(today.year, today.month)[1])

    def _parse(raw, field_name: str) -> date:
        if isinstance(raw, date):
            return raw
        try:
            return date.fromisoformat(str(raw).strip())
        except (ValueError, TypeError) as exc:
            raise ValidationAppError(
                f"Invalid ISO date for {field_name}.",
                code="validation_error",
                details={field_name: ["Expected YYYY-MM-DD format."]},
            ) from exc

    resolved_from = _parse(date_from, "date_from") if date_from else month_start
    resolved_to = _parse(date_to, "date_to") if date_to else month_end

    if resolved_from > resolved_to:
        raise ValidationAppError(
            "date_from cannot be later than date_to.",
            code="invalid_date_range",
            details={"date_from": ["date_from must be on or before date_to."]},
        )

    max_days = int(getattr(settings, "ATTENDANCE_MAX_RANGE_DAYS", 366))
    if (resolved_to - resolved_from).days + 1 > max_days:
        raise ValidationAppError(
            f"Date range cannot exceed {max_days} days.",
            code="date_range_too_large",
            details={"date_to": [f"Maximum allowed range is {max_days} days."]},
        )

    return resolved_from, resolved_to


def get_visible_attendance_days_queryset(user: User) -> QuerySet[AttendanceDay]:
    """Return AttendanceDay queryset scoped to what `user` may view."""
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return AttendanceDay.objects.none()
    if user.role == UserRole.ADMIN:
        return AttendanceDay.objects.all()
    visible_user_ids = get_visible_user_ids(user)
    return AttendanceDay.objects.filter(user_id__in=visible_user_ids)


def get_team_attendance_days_queryset(
    user: User,
    *,
    department_id: str | UUID | None = None,
    user_id: str | UUID | None = None,
) -> QuerySet[AttendanceDay]:
    """Return team AttendanceDay queryset for Admin or department manager.

    Out-of-scope `user_id` returns 404 (not 403). Non-managers get 403.
    """
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        raise PermissionDeniedAppError(
            "You do not have permission to view team attendance.",
            code="permission_denied",
        )

    if user.role == UserRole.ADMIN:
        qs = AttendanceDay.objects.all()
        if department_id:
            qs = qs.filter(
                user__department_memberships__department_id=department_id,
                user__department_memberships__end_date__isnull=True,
            ).distinct()
        if user_id:
            if not User.objects.filter(pk=user_id).exists():
                raise NotFoundAppError("User not found.", code="not_found")
            qs = qs.filter(user_id=user_id)
        return qs

    managed_dept_ids = list(get_managed_department_ids(user))
    if not managed_dept_ids:
        raise PermissionDeniedAppError(
            "Only admins and department managers may view team attendance.",
            code="permission_denied",
        )

    if department_id:
        try:
            dept_uuid = UUID(str(department_id))
        except ValueError as exc:
            raise ValidationAppError("Invalid department_id.", code="validation_error") from exc
        if dept_uuid not in managed_dept_ids:
            raise PermissionDeniedAppError(
                "You do not manage this department.",
                code="permission_denied",
            )
        target_dept_ids = [dept_uuid]
    else:
        target_dept_ids = managed_dept_ids

    visible_user_ids = set(get_visible_user_ids(user))
    if user_id:
        try:
            u_uuid = UUID(str(user_id))
        except ValueError as exc:
            raise ValidationAppError("Invalid user_id.", code="validation_error") from exc
        if u_uuid not in visible_user_ids:
            raise NotFoundAppError("User not found.", code="not_found")
        return AttendanceDay.objects.filter(user_id=u_uuid)

    return AttendanceDay.objects.filter(
        user__department_memberships__department_id__in=target_dept_ids,
        user__department_memberships__end_date__isnull=True,
    ).distinct()


def get_visible_corrections_queryset(user: User) -> QuerySet[AttendanceCorrection]:
    """Return AttendanceCorrection queryset scoped to what `user` may view."""
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return AttendanceCorrection.objects.none()
    if user.role == UserRole.ADMIN:
        return AttendanceCorrection.objects.all()
    visible_user_ids = get_visible_user_ids(user)
    return AttendanceCorrection.objects.filter(user_id__in=visible_user_ids)
