from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.settings import api_settings


class ActiveUserJWTAuthentication(JWTAuthentication):
    """JWT authentication that verifies `user.is_active` on every single request.

    When an admin deactivates a user, any previously issued access token
    immediately stops working on the next request with error code `account_inactive`.
    """

    def get_user(self, validated_token):
        try:
            user_id = validated_token[api_settings.USER_ID_CLAIM]
        except KeyError as exc:
            raise AuthenticationFailed(
                "Token contained no recognizable user identification.",
                code="invalid_token",
            ) from exc

        try:
            user = self.user_model.objects.get(**{api_settings.USER_ID_FIELD: user_id})
        except self.user_model.DoesNotExist as exc:
            raise AuthenticationFailed(
                "User not found.",
                code="user_not_found",
            ) from exc

        if not user.is_active:
            raise AuthenticationFailed(
                "This account has been deactivated.",
                code="account_inactive",
            )

        return user
