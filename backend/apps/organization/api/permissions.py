from rest_framework.permissions import BasePermission

from accounts.models import UserRole
from organization.services import (
    can_manage_user,
    get_managed_department_ids,
    get_visible_user_ids,
)


class CanViewUser(BasePermission):
    """Object-level check: caller may view `obj` (User or object with `.user`)."""

    message = "You do not have permission to view this user."

    def has_object_permission(self, request, view, obj) -> bool:
        target_user_id = getattr(obj, "user_id", getattr(obj, "id", None))
        if target_user_id is None:
            return False
        return get_visible_user_ids(request.user).filter(id=target_user_id).exists()


class CanManageUser(BasePermission):
    """Object-level check: caller is admin or manages a department containing `obj`."""

    message = "You do not have permission to manage this user."

    def has_object_permission(self, request, view, obj) -> bool:
        target = getattr(obj, "user", obj)
        return can_manage_user(request.user, target)


class IsDepartmentManagerOrAdmin(BasePermission):
    """Department-scoped check: caller is admin or manages the target department."""

    message = "You must be an admin or a manager of this department."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not user or not user.is_authenticated or not user.is_active:
            return False
        if user.role == UserRole.ADMIN:
            return True
        dept_id = view.kwargs.get("id") or view.kwargs.get("department_id")
        if not dept_id:
            return get_managed_department_ids(user).exists()
        return get_managed_department_ids(user).filter(department_id=dept_id).exists()
