"""
Production settings for Pocomat HRMS.
"""

import importlib.util
import os

from .base import *  # noqa: F401, F403
from .base import _EMAIL_SETTINGS
from .email_config import validate_production_email_settings

DEBUG = False

SECRET_KEY = os.environ["SECRET_KEY"]

# Fail loudly if email backend or SMTP credentials are missing in production
validate_production_email_settings(_EMAIL_SETTINGS)

# Fail loudly if Argon2 is unavailable in production
if importlib.util.find_spec("argon2") is None:
    raise RuntimeError("argon2-cffi is required in production so Argon2PasswordHasher is active.")

# Shared multi-worker cache for DRF throttling (login & password-reset rate limits)
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": os.getenv("REDIS_CACHE_URL", "redis://127.0.0.1:6379/1"),
    }
}

# Security headers
SECURE_BROWSER_XSS_FILTER = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_SSL_REDIRECT = os.getenv("SECURE_SSL_REDIRECT", "True").lower() in ("true", "1", "yes")
X_FRAME_OPTIONS = "DENY"
