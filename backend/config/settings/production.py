"""
Production settings for Pocomat HRMS.
"""

import importlib.util
import os

from .base import *  # noqa: F401, F403

DEBUG = False

SECRET_KEY = os.environ["SECRET_KEY"]

COMPANY_EMAIL_DOMAIN = os.getenv("COMPANY_EMAIL_DOMAIN", "").strip()
if not COMPANY_EMAIL_DOMAIN:
    raise RuntimeError("COMPANY_EMAIL_DOMAIN environment variable must be set in production.")

COMPANY_EMAIL_DOMAIN = os.getenv("COMPANY_EMAIL_DOMAIN", "").strip()
if not COMPANY_EMAIL_DOMAIN:
    raise RuntimeError(
        "COMPANY_EMAIL_DOMAIN environment variable must be set in production."
    )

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
