"""
Test settings for Pocomat HRMS.

Tests run against PostgreSQL so database-level constraints (partial unique,
check constraints, case-insensitive unique indexes) are verified accurately.
"""

import os

from .base import *  # noqa: F401, F403

DEBUG = False

COMPANY_EMAIL_DOMAIN = os.getenv("COMPANY_EMAIL_DOMAIN", "pocomat.com").strip()

# Speed up password hashing in tests (Argon2 configuration is tested explicitly)
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.MD5PasswordHasher",
]

MAILERS = {
    "default": {
        "BACKEND": "django.core.mail.backends.locmem.EmailBackend",
    }
}
EMAIL_SEND_ASYNC = False

# Run Celery tasks synchronously in tests
CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
