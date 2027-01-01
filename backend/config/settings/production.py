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

# Shared multi-worker cache for DRF throttling when REDIS_CACHE_URL is configured;
# falls back to in-memory cache for single-instance deploys without Redis.
_redis_cache_url = os.getenv("REDIS_CACHE_URL", "").strip()
if _redis_cache_url:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": _redis_cache_url,
        }
    }

# Static files (WhiteNoise compressed manifest storage)
STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
    },
}

# Reverse proxy & TLS headers (required on Render to prevent HTTPS redirect loops)
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True
if "TRUSTED_PROXY_COUNT" not in os.environ:
    REST_FRAMEWORK["NUM_PROXIES"] = 1  # noqa: F405

# Security headers
SECURE_BROWSER_XSS_FILTER = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_SSL_REDIRECT = os.getenv("SECURE_SSL_REDIRECT", "True").lower() in ("true", "1", "yes")
SECURE_REDIRECT_EXEMPT = [r"^healthz$"]
X_FRAME_OPTIONS = "DENY"
