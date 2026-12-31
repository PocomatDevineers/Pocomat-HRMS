import json
import logging
import threading
import time
from typing import Any
from urllib import error as urllib_error
from urllib import parse as urllib_parse
from urllib import request as urllib_request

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
from core.api.exceptions import (
    ApplicationError,
    AuthenticationAppError,
    PermissionDeniedAppError,
    ValidationAppError,
)

logger = logging.getLogger(__name__)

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


_GOOGLE_VALID_ISSUERS = frozenset({"accounts.google.com", "https://accounts.google.com"})


def verify_google_id_token(*, credential: str) -> dict[str, Any]:
    """Verify a Google Identity Services ID token and return its validated claims."""
    client_id = getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", "").strip()
    if not client_id:
        raise ApplicationError(
            "Google sign-in is not configured on the server.",
            code="google_oauth_not_configured",
            status_code=503,
        )

    tokeninfo_url = getattr(
        settings,
        "GOOGLE_OAUTH_TOKENINFO_URL",
        "https://oauth2.googleapis.com/tokeninfo",
    )
    timeout = getattr(settings, "GOOGLE_OAUTH_TIMEOUT_SECONDS", 5)

    body = urllib_parse.urlencode({"id_token": credential}).encode("utf-8")
    req = urllib_request.Request(
        tokeninfo_url,
        data=body,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )

    try:
        with urllib_request.urlopen(req, timeout=timeout) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except urllib_error.HTTPError as exc:
        raise AuthenticationAppError(
            "Invalid or expired Google sign-in token.",
            code="invalid_google_token",
        ) from exc
    except (urllib_error.URLError, TimeoutError, json.JSONDecodeError, OSError) as exc:
        logger.error("Google token verification failed: %s", type(exc).__name__)
        raise AuthenticationAppError(
            "Unable to verify Google sign-in right now. Please try again.",
            code="google_verification_failed",
        ) from exc

    if payload.get("aud") != client_id:
        raise AuthenticationAppError(
            "Google token was not issued for this application.",
            code="invalid_google_token",
        )

    if payload.get("iss") not in _GOOGLE_VALID_ISSUERS:
        raise AuthenticationAppError(
            "Google token has an invalid issuer.",
            code="invalid_google_token",
        )

    exp_raw = payload.get("exp")
    if exp_raw is not None:
        try:
            if int(exp_raw) <= int(time.time()):
                raise AuthenticationAppError(
                    "Google sign-in token has expired.",
                    code="invalid_google_token",
                )
        except (TypeError, ValueError) as exc:
            raise AuthenticationAppError(
                "Invalid Google token expiration.",
                code="invalid_google_token",
            ) from exc

    email_verified = payload.get("email_verified")
    is_verified = email_verified is True or (
        isinstance(email_verified, str) and email_verified.lower() == "true"
    )
    email = (payload.get("email") or "").strip()
    if not email or not is_verified:
        raise AuthenticationAppError(
            "Your Google account email must be verified to sign in.",
            code="google_email_unverified",
        )

    return payload


def login_with_google(*, credential: str) -> dict[str, Any]:
    """Authenticate an existing, active HRMS user via a verified Google ID token.

    Never auto-registers new users: only emails already created by an Admin in
    `accounts_user` are allowed to sign in.
    """
    payload = verify_google_id_token(credential=credential)
    normalized_email = User.objects.normalize_email(payload["email"])

    user = (
        User.objects.select_related("profile")
        .prefetch_related("department_memberships__department")
        .filter(email__iexact=normalized_email)
        .first()
    )

    if user is None:
        raise PermissionDeniedAppError(
            "This email is not registered in Pocomat HRMS. Please contact your administrator.",
            code="email_not_registered",
        )

    if not user.is_active:
        raise AuthenticationAppError(
            "This account has been deactivated.",
            code="account_inactive",
        )

    if user.must_change_password:
        user.must_change_password = False
        user.save(update_fields=["must_change_password", "updated_at"])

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


def _deliver_password_reset_email(
    *,
    recipient_email: str,
    subject: str,
    message: str,
    from_email: str,
) -> None:
    """Send password reset email and log only the error type on failure (never secrets or body)."""
    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=from_email,
            recipient_list=[recipient_email],
            fail_silently=False,
        )
    except Exception as exc:
        logger.error("Failed to send password reset email: %s", type(exc).__name__)


def request_password_reset(*, email: str) -> None:
    """Send a password reset email if an active user matches `email`.

    Always completes silently without revealing whether the email exists, and
    dispatches SMTP delivery off the request path when EMAIL_SEND_ASYNC is True
    so existing accounts do not take noticeably longer than nonexistent ones.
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

    delivery_kwargs = {
        "recipient_email": user.email,
        "subject": "Reset your Pocomat HRMS password",
        "message": (
            "You requested a password reset for your Pocomat HRMS account.\n\n"
            f"Use the link below to set a new password:\n{reset_url}\n\n"
            "If you did not request this, you can safely ignore this email."
        ),
        "from_email": getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@pocomat.com"),
    }

    if getattr(settings, "EMAIL_SEND_ASYNC", True):
        thread = threading.Thread(
            target=_deliver_password_reset_email,
            kwargs=delivery_kwargs,
            name="password-reset-email",
            daemon=True,
        )
        thread.start()
    else:
        _deliver_password_reset_email(**delivery_kwargs)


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
