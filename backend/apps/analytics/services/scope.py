from calendar import monthrange
from dataclasses import dataclass
from datetime import date
from uuid import UUID

from django.conf import settings
from django.db.models import QuerySet

from accounts.models import User, UserRole
from core.api.exceptions import (
    NotFoundAppError,
    PermissionDeniedAppError,
    ValidationAppError,
)
from core.services import business_today
from organization.models import Department
from organization.services import get_managed_department_ids


@dataclass(frozen=True)
class AnalyticsScope:
    """Resolved access scope for an analytics request."""

    is_org_wide: bool
    department_ids: list[UUID]
    departments: list[Department]

    def active_users_queryset(self) -> QuerySet[User]:
        """Return currently active users within this scope."""
        qs = User.objects.filter(is_active=True)
        if self.is_org_wide:
            return qs
        return qs.filter(
            department_memberships__department_id__in=self.department_ids,
            department_memberships__end_date__isnull=True,
        ).distinct()


def _parse_uuid(value: str | UUID, field_name: str) -> UUID:
    if isinstance(value, UUID):
        return value
    try:
        return UUID(str(value))
    except (ValueError, TypeError) as exc:
        raise ValidationAppError(
            f"Invalid UUID for {field_name}.",
            code="validation_error",
            details={field_name: ["Must be a valid UUID."]},
        ) from exc


def resolve_analytics_scope(
    user: User,
    *,
    department_id: str | UUID | None = None,
) -> AnalyticsScope:
    """Resolve analytics scope for `user`, enforcing Admin / department manager access rules."""
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        raise PermissionDeniedAppError(
            "You do not have permission to access analytics.",
            code="permission_denied",
        )

    dept_uuid = _parse_uuid(department_id, "department_id") if department_id else None

    if user.role == UserRole.ADMIN:
        if dept_uuid is not None:
            dept = Department.objects.filter(pk=dept_uuid, is_active=True).first()
            if dept is None:
                raise NotFoundAppError(
                    "Active department not found.",
                    code="not_found",
                )
            return AnalyticsScope(
                is_org_wide=False,
                department_ids=[dept.id],
                departments=[dept],
            )
        depts = list(Department.objects.filter(is_active=True).order_by("name"))
        return AnalyticsScope(
            is_org_wide=True,
            department_ids=[d.id for d in depts],
            departments=depts,
        )

    managed_depts = list(
        Department.objects.filter(
            id__in=get_managed_department_ids(user),
            is_active=True,
        ).order_by("name")
    )
    if not managed_depts:
        raise PermissionDeniedAppError(
            "Only admins and department managers may access analytics.",
            code="permission_denied",
        )

    if dept_uuid is not None:
        matched = next((d for d in managed_depts if d.id == dept_uuid), None)
        if matched is None:
            raise PermissionDeniedAppError(
                "You do not have permission to view analytics for this department.",
                code="permission_denied",
            )
        return AnalyticsScope(
            is_org_wide=False,
            department_ids=[matched.id],
            departments=[matched],
        )

    return AnalyticsScope(
        is_org_wide=False,
        department_ids=[d.id for d in managed_depts],
        departments=managed_depts,
    )


def _parse_iso_date(raw: str | date, field_name: str) -> date:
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


def parse_date_range(
    *,
    date_from: str | date | None = None,
    date_to: str | date | None = None,
) -> tuple[date, date]:
    """Parse and validate `(date_from, date_to)` defaulting to current month in Asia/Kathmandu."""
    today = business_today()
    month_start = today.replace(day=1)
    month_end = today.replace(day=monthrange(today.year, today.month)[1])

    resolved_from = _parse_iso_date(date_from, "date_from") if date_from else month_start
    resolved_to = _parse_iso_date(date_to, "date_to") if date_to else month_end

    if resolved_from > resolved_to:
        raise ValidationAppError(
            "date_from cannot be later than date_to.",
            code="invalid_date_range",
            details={"date_from": ["date_from must be on or before date_to."]},
        )

    max_days = int(getattr(settings, "ANALYTICS_MAX_RANGE_DAYS", 366))
    span_days = (resolved_to - resolved_from).days + 1
    if span_days > max_days:
        raise ValidationAppError(
            f"Date range cannot exceed {max_days} days.",
            code="date_range_too_large",
            details={"date_to": [f"Maximum allowed range is {max_days} days."]},
        )

    return resolved_from, resolved_to
