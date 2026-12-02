from django.db.models import Q, QuerySet

from accounts.models import User, UserRole
from core.api.exceptions import PermissionDeniedAppError
from leave_request.models import LeaveRequest
from organization.services import get_managed_department_ids


def get_leave_approvers(leave_request: LeaveRequest) -> list[User]:
    """Return active admins eligible to approve/reject `leave_request` (never the requester)."""
    return list(
        User.objects.filter(role=UserRole.ADMIN, is_active=True).exclude(
            pk=leave_request.requester_id
        )
    )


def is_admin_or_manager(user: User) -> bool:
    """Return True if `user` is an active Admin or an active department manager."""
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return False
    if user.role == UserRole.ADMIN:
        return True
    return get_managed_department_ids(user).exists()


def can_decide_leave_request(actor: User, leave_request: LeaveRequest) -> bool:
    """Return True if `actor` may approve or reject `leave_request`.

    Only active Admins other than the requester may decide leave requests.
    """
    if actor is None or not getattr(actor, "is_authenticated", False) or not actor.is_active:
        return False
    if actor.role != UserRole.ADMIN:
        return False
    return actor.pk != leave_request.requester_id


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
