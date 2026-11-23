from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.permissions import BasePermission


class PasswordChangeRequiredException(APIException):
    status_code = status.HTTP_403_FORBIDDEN
    default_detail = "You must change your temporary password before accessing this resource."
    default_code = "password_change_required"


class PasswordChangeNotRequired(BasePermission):
    """Server-side first-login enforcement.

    Blocks every endpoint (except change-password, logout, and me) while
    `request.user.must_change_password` is True, returning error code
    `password_change_required`.
    """

    def has_permission(self, request, view) -> bool:
        user = request.user
        if user and user.is_authenticated and getattr(user, "must_change_password", False):
            raise PasswordChangeRequiredException()
        return True
