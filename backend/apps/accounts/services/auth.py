from typing import Any

from django.conf import settings
from django.contrib.auth.models import update_last_login
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import User
from core.api.exceptions import AuthenticationAppError, ValidationAppError

password_reset_token_generator = PasswordResetTokenGenerator()


def blacklist_user_refresh_tokens(user: User) -> int:
    """Blacklist all outstanding refresh tokens belonging to `user`."""
    tokens = OutstandingToken.objects.filter(user=user)
    count = 0
    for token in tokens:
        _, created = BlacklistedToken.objects.get_or_create(token=token)
        if created:
            count += 1
    return count


def issue_token_pair(user: User) -> dict[str, Any]:
    """Issue a fresh JWT access + refresh token pair for `user`."""
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "must_change_password": user.must_change_password,
    }


def login_user(*, email: str, password: str) -> dict[str, Any]:
    """Authenticate a user by email and password and issue JWT tokens."""
    normalized_email = User.objects.normalize_email(email)
    user = User.objects.filter(email__iexact=normalized_email).first()

    if user is None or not user.check_password(password):
        raise AuthenticationAppError(
            "Invalid email or password.",
            code="invalid_credentials",
        )

    if not user.is_active:
        raise AuthenticationAppError(
            "This account has been deactivated.",
            code="account_inactive",
        )

    update_last_login(None, user)
    tokens = issue_token_pair(user)
    return {
        **tokens,
        "user": user,
    }


@transaction.atomic
def refresh_tokens(*, refresh_token_str: str) -> dict[str, Any]:
    """Validate, rotate, and blacklist a refresh token, rejecting inactive users."""
    try:
        token = RefreshToken(refresh_token_str)
    except TokenError as exc:
        raise AuthenticationAppError(
            "Refresh token is invalid or expired.",
            code="invalid_token",
        ) from exc

    user_id = token.get("user_id")
    user = User.objects.filter(id=user_id).first()
    if user is None:
        raise AuthenticationAppError(
            "User for this token no longer exists.",
            code="invalid_token",
        )

    if not user.is_active:
        try:
            token.blacklist()
        except TokenError:
            pass
        raise AuthenticationAppError(
            "This account has been deactivated.",
            code="account_inactive",
        )

    try:
        token.blacklist()
    except TokenError as exc:
        raise AuthenticationAppError(
            "Refresh token has already been used or revoked.",
            code="invalid_token",
        ) from exc

    return issue_token_pair(user)


def logout_user(*, refresh_token_str: str) -> None:
    """Blacklist the provided refresh token to log out a session."""
    try:
        token = RefreshToken(refresh_token_str)
        token.blacklist()
    except TokenError as exc:
        raise ValidationAppError(
            "Refresh token is invalid or already revoked.",
            code="invalid_token",
        ) from exc


@transaction.atomic
def change_password(
    *,
    user: User,
    current_password: str,
    new_password: str,
) -> dict[str, Any]:
    """Change the authenticated user's password, clear first-login flag, and rotate tokens."""
    if not user.check_password(current_password):
        raise ValidationAppError(
            "Current password is incorrect.",
            code="invalid_current_password",
            details={"current_password": ["Current password is incorrect."]},
        )

    try:
        validate_password(new_password, user=user)
    except DjangoValidationError as exc:
        raise ValidationAppError(
            "New password does not meet security requirements.",
            code="invalid_password",
            details={"new_password": list(exc.messages)},
        ) from exc

    user.set_password(new_password)
    user.must_change_password = False
    user.password_changed_at = timezone.now()
    user.save(
        update_fields=["password", "must_change_password", "password_changed_at", "updated_at"]
    )

    blacklist_user_refresh_tokens(user)
    return issue_token_pair(user)


def request_password_reset(*, email: str) -> None:
    """Send a password reset email if an active user matches `email`.

    Always completes silently without revealing whether the email exists.
    """
    normalized_email = User.objects.normalize_email(email)
    user = User.objects.filter(email__iexact=normalized_email, is_active=True).first()
    if user is None:
        return

    uid = urlsafe_base64_encode(force_bytes(str(user.pk)))
    token = password_reset_token_generator.make_token(user)
    reset_url_template = getattr(
        settings,
        "PASSWORD_RESET_URL_TEMPLATE",
        "http://localhost:3000/reset-password?uid={uid}&token={token}",
    )
    reset_url = reset_url_template.format(uid=uid, token=token)

    send_mail(
        subject="Reset your Pocomat HRMS password",
        message=(
            "You requested a password reset for your Pocomat HRMS account.\n\n"
            f"Use the link below to set a new password:\n{reset_url}\n\n"
            "If you did not request this, you can safely ignore this email."
        ),
        from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@pocomat.com"),
        recipient_list=[user.email],
        fail_silently=False,
    )


@transaction.atomic
def confirm_password_reset(*, uid: str, token: str, new_password: str) -> None:
    """Verify a single-use expiring reset token and update the user's password."""
    try:
        user_id = force_str(urlsafe_base64_decode(uid))
        user = User.objects.filter(pk=user_id, is_active=True).first()
    except (TypeError, ValueError, OverflowError):
        user = None

    if user is None or not password_reset_token_generator.check_token(user, token):
        raise ValidationAppError(
            "Password reset token is invalid or has expired.",
            code="invalid_reset_token",
        )

    try:
        validate_password(new_password, user=user)
    except DjangoValidationError as exc:
        raise ValidationAppError(
            "New password does not meet security requirements.",
            code="invalid_password",
            details={"new_password": list(exc.messages)},
        ) from exc

    user.set_password(new_password)
    user.must_change_password = False
    user.password_changed_at = timezone.now()
    user.save(
        update_fields=["password", "must_change_password", "password_changed_at", "updated_at"]
    )

    blacklist_user_refresh_tokens(user)
