"""
Email / Mailers configuration helpers for Pocomat HRMS.

Builds Django 6.1 MAILERS and DEFAULT_FROM_EMAIL from environment variables,
supporting Gmail SMTP (smtp.gmail.com:587 STARTTLS) and both standard
EMAIL_HOST_USER / EMAIL_HOST_PASSWORD and project-specific SMTP_GMAIL /
SMTP_APP_PASSWORD variable names.
"""

from collections.abc import Mapping
from email.utils import formataddr, parseaddr
from typing import Any

CONSOLE_EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
SMTP_EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
DEFAULT_SMTP_HOST = "smtp.gmail.com"
DEFAULT_EMAIL_TIMEOUT = 10
DEFAULT_FROM_DISPLAY_NAME = "Pocomat HRMS"

NON_PRODUCTION_EMAIL_BACKENDS = frozenset(
    {
        "django.core.mail.backends.console.EmailBackend",
        "django.core.mail.backends.locmem.EmailBackend",
        "django.core.mail.backends.dummy.EmailBackend",
        "django.core.mail.backends.filebased.EmailBackend",
    }
)


def _is_truthy(value: str) -> bool:
    return value.strip().lower() in ("true", "1", "yes")


def _strip_app_password(raw_password: str) -> str:
    """Strip spaces/whitespace from Gmail 16-char app passwords."""
    return "".join(raw_password.split())


def _resolve_default_from_email(
    *,
    raw_from: str,
    email_host: str,
    email_host_user: str,
) -> str:
    """Ensure DEFAULT_FROM_EMAIL uses a display name and matches the authenticated Gmail sender."""
    display_name, parsed_addr = parseaddr(raw_from)
    resolved_display = display_name.strip() or DEFAULT_FROM_DISPLAY_NAME

    if email_host_user:
        is_gmail = email_host.lower() == DEFAULT_SMTP_HOST or email_host_user.lower().endswith(
            "@gmail.com"
        )
        if not parsed_addr or (is_gmail and parsed_addr.lower() != email_host_user.lower()):
            return formataddr((resolved_display, email_host_user))
        return formataddr((resolved_display, parsed_addr))

    if raw_from:
        return raw_from
    return formataddr((DEFAULT_FROM_DISPLAY_NAME, "noreply@pocomat.com"))


def build_email_settings(env: Mapping[str, str]) -> dict[str, Any]:
    """Build normalized email configuration and Django 6.1 MAILERS dict from `env`."""
    backend = env.get("EMAIL_BACKEND", "").strip() or CONSOLE_EMAIL_BACKEND
    host = env.get("EMAIL_HOST", "").strip() or DEFAULT_SMTP_HOST
    use_ssl = _is_truthy(env.get("EMAIL_USE_SSL", "False"))

    raw_use_tls = env.get("EMAIL_USE_TLS", "").strip()
    use_tls = _is_truthy(raw_use_tls) if raw_use_tls else (not use_ssl)

    raw_port = env.get("EMAIL_PORT", "").strip()
    port = int(raw_port) if raw_port else (465 if use_ssl else 587)

    username = env.get("EMAIL_HOST_USER", "").strip() or env.get("SMTP_GMAIL", "").strip()
    raw_password = env.get("EMAIL_HOST_PASSWORD", "") or env.get("SMTP_APP_PASSWORD", "")
    password = _strip_app_password(raw_password)

    raw_timeout = env.get("EMAIL_TIMEOUT", "").strip()
    timeout = int(raw_timeout) if raw_timeout else DEFAULT_EMAIL_TIMEOUT

    raw_from = env.get("DEFAULT_FROM_EMAIL", "").strip()
    default_from_email = _resolve_default_from_email(
        raw_from=raw_from,
        email_host=host,
        email_host_user=username,
    )

    default_mailer: dict[str, Any] = {"BACKEND": backend}
    if backend.endswith(".smtp.EmailBackend"):
        default_mailer["OPTIONS"] = {
            "host": host,
            "port": port,
            "username": username or None,
            "password": password or None,
            "use_tls": use_tls,
            "use_ssl": use_ssl,
            "timeout": timeout,
        }

    return {
        "backend": backend,
        "host": host,
        "port": port,
        "use_tls": use_tls,
        "use_ssl": use_ssl,
        "username": username,
        "password": password,
        "timeout": timeout,
        "default_from_email": default_from_email,
        "mailers": {"default": default_mailer},
    }


def validate_production_email_settings(email_cfg: Mapping[str, Any]) -> None:
    """Fail loudly at startup if production email settings are misconfigured."""
    backend = str(email_cfg.get("backend", "")).strip()
    if not backend or backend in NON_PRODUCTION_EMAIL_BACKENDS:
        raise RuntimeError(
            f"EMAIL_BACKEND cannot be '{backend or 'unset'}' in production. "
            f"Set EMAIL_BACKEND={SMTP_EMAIL_BACKEND} to enable real email delivery."
        )

    if email_cfg.get("use_tls") and email_cfg.get("use_ssl"):
        raise RuntimeError(
            "EMAIL_USE_TLS and EMAIL_USE_SSL cannot both be True. "
            "For Gmail SMTP, use EMAIL_USE_TLS=True and EMAIL_USE_SSL=False on port 587."
        )

    if not str(email_cfg.get("username", "")).strip():
        raise RuntimeError(
            "EMAIL_HOST_USER (or SMTP_GMAIL) must be set in production for SMTP authentication."
        )

    if not str(email_cfg.get("password", "")).strip():
        raise RuntimeError(
            "EMAIL_HOST_PASSWORD (or SMTP_APP_PASSWORD) must be set in production for SMTP authentication."
        )
