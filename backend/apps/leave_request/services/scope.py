from django.db.models import Q, QuerySet

from accounts.models import User, UserRole
from core.api.exceptions import PermissionDeniedAppError
from leave_request.models import LeaveRequest
from organization.models import DepartmentMembership
from organization.services import can_manage_user, get_managed_department_ids


def get_leave_approvers(leave_request: LeaveRequest) -> list[User]:
    """Return active users eligible to approve/reject `leave_request` (never the requester).

    - If the requester is an Admin or an active department manager: all other active Admins.
    - Otherwise: active department managers of any active department the requester belongs to;
      if none exist, fall back to active Admins (excluding the requester).
    """
    requester = leave_request.requester
    if requester.role == UserRole.ADMIN or get_managed_department_ids(requester).exists():
        return list(
            User.objects.filter(role=UserRole.ADMIN, is_active=True).exclude(pk=requester.pk)
        )

    requester_dept_ids = DepartmentMembership.objects.filter(
        user=requester,
        end_date__isnull=True,
        department__is_active=True,
    ).values_list("department_id", flat=True)

    managers = list(
        User.objects.filter(
            is_active=True,
            department_memberships__department_id__in=requester_dept_ids,
            department_memberships__is_manager=True,
            department_memberships__end_date__isnull=True,
            department_memberships__department__is_active=True,
        )
        .exclude(pk=requester.pk)
        .distinct()
    )
    if managers:
        return managers

    return list(User.objects.filter(role=UserRole.ADMIN, is_active=True).exclude(pk=requester.pk))


def is_admin_or_manager(user: User) -> bool:
    """Return True if `user` is an active Admin or an active department manager."""
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return False
    if user.role == UserRole.ADMIN:
        return True
    return get_managed_department_ids(user).exists()


def can_decide_leave_request(actor: User, leave_request: LeaveRequest) -> bool:
    """Return True if `actor` may approve or reject `leave_request`.

    - Never self-decision via `/decide` (auto-approval is handled on submission when enabled).
    - If requester is an Admin or a department manager (when self-approval is disabled),
      another active Admin must decide.
    - For regular requesters, any active Admin OR any active department manager of a
      department where the requester has an open membership may decide.
    """
    if actor is None or not getattr(actor, "is_authenticated", False) or not actor.is_active:
        return False
    if actor.pk == leave_request.requester_id:
        return False

    if actor.role == UserRole.ADMIN:
        return True

    requester = leave_request.requester
    if requester.role == UserRole.ADMIN or get_managed_department_ids(requester).exists():
        return False

    return can_manage_user(actor, requester)


def get_visible_leave_requests_queryset(user: User) -> QuerySet[LeaveRequest]:
    """Return LeaveRequest queryset scoped to what `user` may view.

    - Admin: all requests.
    - Department manager: own requests + requests from active members of managed departments.
    - Employee / Intern / Student: own requests only.
    """
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return LeaveRequest.objects.none()

    if user.role == UserRole.ADMIN:
        return LeaveRequest.objects.all()

    managed_dept_ids = get_managed_department_ids(user)
    if managed_dept_ids.exists():
        return LeaveRequest.objects.filter(
            Q(requester=user)
            | Q(
                requester__department_memberships__department_id__in=managed_dept_ids,
                requester__department_memberships__end_date__isnull=True,
            )
        ).distinct()

    return LeaveRequest.objects.filter(requester=user)


def get_team_leave_requests_queryset(user: User) -> QuerySet[LeaveRequest]:
    """Return team leave requests for `/api/v1/leave-requests/team`.

    - Admin: all leave requests.
    - Department manager: requests from active members of managed departments (excluding self).
    - Others: raises 403.
    """
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        raise PermissionDeniedAppError(
            "You do not have permission to view team leave requests.",
            code="permission_denied",
        )

    if user.role == UserRole.ADMIN:
        return LeaveRequest.objects.all()

    managed_dept_ids = get_managed_department_ids(user)
    if not managed_dept_ids.exists():
        raise PermissionDeniedAppError(
            "Only admins and department managers may view team leave requests.",
            code="permission_denied",
        )

    return (
        LeaveRequest.objects.filter(
            requester__department_memberships__department_id__in=managed_dept_ids,
            requester__department_memberships__end_date__isnull=True,
        )
        .exclude(requester=user)
        .distinct()
    )
