from rest_framework.permissions import BasePermission


class IsAdminRole(BasePermission):
    """Allows access only to active users with the HR 'admin' role."""

    message = "Admin role is required to perform this action."

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and getattr(user, "is_active", False)
            and getattr(user, "role", None) == "admin"
        )


def has_role(*roles: str) -> type[BasePermission]:
    """Return a DRF permission class allowing only active users with one of `roles`."""
    allowed_roles = frozenset(roles)

    class _HasRolePermission(BasePermission):
        message = f"One of the following roles is required: {', '.join(sorted(allowed_roles))}."

        def has_permission(self, request, view) -> bool:
            user = request.user
            return bool(
                user
                and user.is_authenticated
                and getattr(user, "is_active", False)
                and getattr(user, "role", None) in allowed_roles
            )

    _HasRolePermission.__name__ = f"HasRole_{'_'.join(sorted(allowed_roles))}"
    return _HasRolePermission
