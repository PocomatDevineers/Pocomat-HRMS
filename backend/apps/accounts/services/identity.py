import re
import secrets
import string

from django.conf import settings
from django.utils.module_loading import import_string

from accounts.models import User
from core.api.exceptions import ValidationAppError


def default_employee_id_generator() -> str:
    """Generate the next sequential employee ID (e.g. EMP-0001).

    Prefix and zero-padding width are configurable via settings:
    EMPLOYEE_ID_PREFIX and EMPLOYEE_ID_PADDING.
    """
    prefix = getattr(settings, "EMPLOYEE_ID_PREFIX", "EMP")
    padding = int(getattr(settings, "EMPLOYEE_ID_PADDING", 4))
    pattern = re.compile(rf"^{re.escape(prefix)}-(\d+)$")

    existing_ids = User.objects.filter(employee_id__startswith=f"{prefix}-").values_list(
        "employee_id", flat=True
    )
    max_num = 0
    for emp_id in existing_ids:
        match = pattern.match(emp_id)
        if match:
            max_num = max(max_num, int(match.group(1)))

    next_num = max_num + 1
    return f"{prefix}-{next_num:0{padding}d}"


def generate_employee_id() -> str:
    """Invoke the configured employee ID generator."""
    dotted_path = getattr(
        settings,
        "EMPLOYEE_ID_GENERATOR",
        "accounts.services.identity.default_employee_id_generator",
    )
    generator = import_string(dotted_path)
    return generator()


def _slug_part(value: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "", (value or "").strip().lower())
    return cleaned


def suggest_company_email(first_name: str, last_name: str, employee_id: str) -> str:
    """Suggest a unique company email from the user's name (with collision fallback)."""
    domain = getattr(settings, "COMPANY_EMAIL_DOMAIN", "").strip().lower()
    if not domain:
        raise ValidationAppError(
            "Email is required when COMPANY_EMAIL_DOMAIN is not configured.",
            code="email_required",
            details={"email": ["This field is required."]},
        )
    first = _slug_part(first_name)
    last = _slug_part(last_name)

    if first and last:
        local_base = f"{first}.{last}"
    elif first or last:
        local_base = first or last
    else:
        local_base = _slug_part(employee_id) or "user"

    candidate = f"{local_base}@{domain}"
    suffix = 2
    while User.objects.filter(email__iexact=candidate).exists():
        candidate = f"{local_base}{suffix}@{domain}"
        suffix += 1
    return candidate


def generate_temporary_password(length: int = 16) -> str:
    """Generate a cryptographically random temporary password meeting Django validators."""
    if length < 12:
        length = 12
    upper = string.ascii_uppercase
    lower = string.ascii_lowercase
    digits = string.digits
    symbols = "!@#$%^&*-_=+"
    alphabet = upper + lower + digits + symbols

    chars = [
        secrets.choice(upper),
        secrets.choice(lower),
        secrets.choice(digits),
        secrets.choice(symbols),
        *[secrets.choice(alphabet) for _ in range(length - 4)],
    ]
    secrets.SystemRandom().shuffle(chars)
    return "".join(chars)
