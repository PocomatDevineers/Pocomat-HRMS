from django.db.models import Q, QuerySet

from accounts.models import User, UserRole
from core.api.exceptions import PermissionDeniedAppError
from organization.services import (
    can_manage_user,
    get_managed_department_ids,
    get_visible_user_ids,
)
from reports.models import DailyReport


def can_review_report(reviewer: User, report: DailyReport) -> bool:
    """Return True if `reviewer` is allowed to review `report`.

    Rules (Option B):
    - Never self-review (`reviewer != report.author`).
    - If author is an Admin, ONLY another active Admin may review.
    - Otherwise, any active Admin OR any active department manager of a department
      where the author holds an open membership may review.
    """
    if (
        reviewer is None
        or not getattr(reviewer, "is_authenticated", False)
        or not reviewer.is_active
    ):
        return False
    if reviewer.pk == report.author_id:
        return False

    if report.author.role == UserRole.ADMIN:
        return reviewer.role == UserRole.ADMIN

    if reviewer.role == UserRole.ADMIN:
        return True

    return can_manage_user(reviewer, report.author)


def get_visible_reports_queryset(user: User) -> QuerySet[DailyReport]:
    """Return a queryset of `DailyReport` rows visible to `user`.

    - Admin: all reports.
    - Active department manager: own reports + reports of non-admin active members
      in departments they manage.
    - Employee / Intern / Student: own reports only.
    """
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return DailyReport.objects.none()

    if user.role == UserRole.ADMIN:
        return DailyReport.objects.all()

    managed_dept_ids = get_managed_department_ids(user)
    if managed_dept_ids.exists():
        visible_user_ids = get_visible_user_ids(user)
        return DailyReport.objects.filter(
            Q(author=user) | (Q(author_id__in=visible_user_ids) & ~Q(author__role=UserRole.ADMIN))
        ).distinct()

    return DailyReport.objects.filter(author=user)


def get_team_reports_queryset(user: User) -> QuerySet[DailyReport]:
    """Return team reports for `/api/v1/reports/team`.

    - Admin: all reports authored by others (or all team reports across the org).
    - Active department manager: reports authored by active non-admin members of
      the manager's managed departments (excluding self).
    - Employee / Intern / Student (not managing any department): raises 403.
    """
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        raise PermissionDeniedAppError(
            "You do not have permission to view team reports.",
            code="permission_denied",
        )

    if user.role == UserRole.ADMIN:
        return DailyReport.objects.exclude(author=user)

    managed_dept_ids = get_managed_department_ids(user)
    if not managed_dept_ids.exists():
        raise PermissionDeniedAppError(
            "Only admins and department managers may view team reports.",
            code="permission_denied",
        )

    return (
        DailyReport.objects.filter(
            author__department_memberships__department_id__in=managed_dept_ids,
            author__department_memberships__end_date__isnull=True,
        )
        .exclude(author=user)
        .exclude(author__role=UserRole.ADMIN)
        .distinct()
    )
