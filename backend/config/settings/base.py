"""
Base Django settings for Pocomat HRMS project.
Shared across development, production, and test environments.
"""

import importlib.util
import os
import sys
from datetime import timedelta
from pathlib import Path

import dj_database_url
from dotenv import load_dotenv

from .email_config import build_email_settings

# Build paths inside the project like this: BASE_DIR / 'subdir'.
# Since this file is at config/settings/base.py, parent.parent.parent points to backend/
BASE_DIR = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(BASE_DIR / "apps"))

load_dotenv(BASE_DIR / ".env")

SECRET_KEY = os.getenv(
    "SECRET_KEY",
    "django-insecure-dev-only-change-in-production",
)

DEBUG = False

ALLOWED_HOSTS = [
    host.strip()
    for host in os.getenv("ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")
    if host.strip()
]
_render_external_hostname = os.getenv("RENDER_EXTERNAL_HOSTNAME", "").strip()
if _render_external_hostname and _render_external_hostname not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(_render_external_hostname)


# Application definition

DJANGO_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
]

THIRD_PARTY_APPS = [
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "django_filters",
    "drf_spectacular",
]

LOCAL_APPS = [
    "core",
    "accounts",
    "organization",
    "projects",
    "reports",
    "leave_request",
    "notifications",
    "analytics",
    "attendance",
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

AUTH_USER_MODEL = "accounts.User"

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"


# Database (PostgreSQL; supports DATABASE_URL for Render/cloud or POSTGRES_* for local dev)
_database_url = os.getenv("DATABASE_URL", "").strip()
if _database_url:
    DATABASES = {
        "default": dj_database_url.parse(
            _database_url,
            conn_max_age=int(os.getenv("POSTGRES_CONN_MAX_AGE", "60")),
            conn_health_checks=True,
            ssl_require=os.getenv("DATABASE_SSL_REQUIRE", "True").lower() in ("true", "1", "yes"),
        )
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.getenv("POSTGRES_DB", "hrms"),
            "USER": os.getenv("POSTGRES_USER", "hrms"),
            "PASSWORD": os.getenv("POSTGRES_PASSWORD", "hrms"),
            "HOST": os.getenv("POSTGRES_HOST", "127.0.0.1"),
            "PORT": os.getenv("POSTGRES_PORT", "5432"),
            "CONN_MAX_AGE": int(os.getenv("POSTGRES_CONN_MAX_AGE", "60")),
        }
    }


# Password hashing: prefer Argon2, fall back to Django defaults if unavailable
_DEFAULT_HASHERS = [
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2SHA1PasswordHasher",
    "django.contrib.auth.hashers.ScryptPasswordHasher",
]
if importlib.util.find_spec("argon2") is not None:
    PASSWORD_HASHERS = [
        "django.contrib.auth.hashers.Argon2PasswordHasher",
        *_DEFAULT_HASHERS,
    ]
else:
    PASSWORD_HASHERS = _DEFAULT_HASHERS


# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 10},
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]

PASSWORD_RESET_TIMEOUT = int(os.getenv("PASSWORD_RESET_TIMEOUT_SECONDS", "3600"))


# Internationalization & Timezones
LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
BUSINESS_TIMEZONE = os.getenv("BUSINESS_TIMEZONE", "Asia/Kathmandu")
USE_I18N = True
USE_TZ = True


# Static and Media files
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# CORS & CSRF settings
CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if origin.strip()
]
CORS_ALLOW_CREDENTIALS = True

CSRF_TRUSTED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CSRF_TRUSTED_ORIGINS", "").split(",")
    if origin.strip()
]
if _render_external_hostname:
    _render_origin = f"https://{_render_external_hostname}"
    if _render_origin not in CSRF_TRUSTED_ORIGINS:
        CSRF_TRUSTED_ORIGINS.append(_render_origin)


# Cache (used by DRF throttling)
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "hrms-default-cache",
    }
}


# Django REST Framework
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ("accounts.api.authentication.ActiveUserJWTAuthentication",),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
        "accounts.api.permissions.PasswordChangeNotRequired",
    ),
    "DEFAULT_FILTER_BACKENDS": (
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.OrderingFilter",
    ),
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_PAGINATION_CLASS": "core.api.pagination.StandardPageNumberPagination",
    "PAGE_SIZE": 20,
    "EXCEPTION_HANDLER": "core.api.exceptions.custom_exception_handler",
    "DEFAULT_THROTTLE_RATES": {
        "login": os.getenv("LOGIN_THROTTLE_RATE", "10/min"),
        "password_reset": os.getenv("PASSWORD_RESET_THROTTLE_RATE", "5/min"),
    },
    "NUM_PROXIES": int(os.getenv("TRUSTED_PROXY_COUNT", "0")),
}


# Simple JWT settings
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(
        minutes=int(os.getenv("ACCESS_TOKEN_LIFETIME_MINUTES", "15"))
    ),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=int(os.getenv("REFRESH_TOKEN_LIFETIME_DAYS", "7"))),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
    "USER_ID_FIELD": "id",
    "USER_ID_CLAIM": "user_id",
}


# drf-spectacular (OpenAPI / Swagger)
SPECTACULAR_SETTINGS = {
    "TITLE": "Pocomat HRMS API",
    "DESCRIPTION": (
        "Internal HRMS backend API (Phase 1: Core, Accounts, Organization). "
        "All endpoints live under `/api/v1/` and return errors in the standard envelope "
        '`{"error": {"code": "...", "message": "...", "details": {...}}}`.'
    ),
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
    "SCHEMA_PATH_PREFIX": r"/api/v1",
    "SECURITY": [{"jwtAuth": []}],
    "APPEND_COMPONENTS": {
        "securitySchemes": {
            "jwtAuth": {
                "type": "http",
                "scheme": "bearer",
                "bearerFormat": "JWT",
                "description": "JWT access token obtained from `POST /api/v1/auth/login`.",
            }
        }
    },
    "TAGS": [
        {
            "name": "Core",
            "description": "Active company policy, system settings, and audit logs.",
        },
        {
            "name": "Auth",
            "description": "Authentication, token refresh, logout, and password lifecycle.",
        },
        {"name": "Me", "description": "Current authenticated user profile and memberships."},
        {"name": "Users", "description": "User directory and admin account lifecycle management."},
        {"name": "Departments", "description": "Department directory and lifecycle management."},
        {"name": "Memberships", "description": "Department membership and manager assignments."},
        {
            "name": "Projects",
            "description": "Project directory, lifecycle, and project membership management.",
        },
        {
            "name": "Reports",
            "description": "Daily work reports, submission, and manager/admin reviews.",
        },
        {
            "name": "Leave",
            "description": "Leave types, balances, holidays, leave requests, and approvals.",
        },
        {
            "name": "Notifications",
            "description": "In-app notifications, unread counters, and read state management.",
        },
        {
            "name": "Analytics",
            "description": "Read-only HR, leave, report, project, and department analytics.",
        },
        {
            "name": "Attendance",
            "description": "Attendance days, corrections, devices, mappings, and recomputation.",
        },
    ],
    "ENUM_NAME_OVERRIDES": {
        "ProjectStatusEnum": "projects.models.ProjectStatus.choices",
        "ReportStatusEnum": "reports.models.ReportStatus.choices",
        "ReportReviewStatusEnum": "reports.models.ReportReviewStatus.choices",
        "LeaveRequestStatusEnum": "leave_request.models.LeaveRequestStatus.choices",
        "LeaveReasonCategoryEnum": "leave_request.models.LeaveReasonCategory.choices",
        "LeaveDecisionEnum": "leave_request.models.LeaveDecisionChoice.choices",
        "NotificationTypeEnum": "notifications.models.NotificationType.choices",
        "AttendanceStatusEnum": "attendance.models.AttendanceStatus.choices",
        "PunchSourceEnum": "attendance.models.PunchSource.choices",
    },
}


# Account identity & email configuration
COMPANY_EMAIL_DOMAIN = os.getenv("COMPANY_EMAIL_DOMAIN", "").strip()
EMPLOYEE_ID_PREFIX = os.getenv("EMPLOYEE_ID_PREFIX", "EMP")
EMPLOYEE_ID_PADDING = int(os.getenv("EMPLOYEE_ID_PADDING", "4"))
EMPLOYEE_ID_GENERATOR = os.getenv(
    "EMPLOYEE_ID_GENERATOR",
    "accounts.services.identity.default_employee_id_generator",
)

# Google OAuth configuration (supports OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_ID)
GOOGLE_OAUTH_CLIENT_ID = (
    os.getenv("GOOGLE_OAUTH_CLIENT_ID") or os.getenv("OAUTH_CLIENT_ID", "")
).strip()
GOOGLE_OAUTH_CLIENT_SECRET = (
    os.getenv("GOOGLE_OAUTH_CLIENT_SECRET") or os.getenv("OAUTH_CLIENT_SECRET", "")
).strip()
GOOGLE_OAUTH_TOKENINFO_URL = os.getenv(
    "GOOGLE_OAUTH_TOKENINFO_URL",
    "https://oauth2.googleapis.com/tokeninfo",
).strip()
GOOGLE_OAUTH_TIMEOUT_SECONDS = int(os.getenv("GOOGLE_OAUTH_TIMEOUT_SECONDS", "5"))

_EMAIL_SETTINGS = build_email_settings(os.environ)

DEFAULT_FROM_EMAIL = _EMAIL_SETTINGS["default_from_email"]
FRONTEND_BASE_URL = os.getenv("FRONTEND_BASE_URL", "").strip().rstrip("/")
PASSWORD_RESET_URL_TEMPLATE = os.getenv(
    "PASSWORD_RESET_URL_TEMPLATE",
    "http://localhost:3000/reset-password?uid={uid}&token={token}",
)

# Email / Mailers configuration (Django 6.1 MAILERS built from env vars)
MAILERS = _EMAIL_SETTINGS["mailers"]
EMAIL_SEND_ASYNC = os.getenv("EMAIL_SEND_ASYNC", "True").lower() in ("true", "1", "yes")


# Daily Reports configuration
REPORT_EDIT_CUTOFF_DAYS = int(os.getenv("REPORT_EDIT_CUTOFF_DAYS", "1"))
REPORT_BACKFILL_WINDOW_DAYS = int(os.getenv("REPORT_BACKFILL_WINDOW_DAYS", "1"))
REPORT_REVIEW_MANDATORY = os.getenv("REPORT_REVIEW_MANDATORY", "True").lower() in (
    "true",
    "1",
    "yes",
)
REPORT_REMINDER_ENABLED = os.getenv("REPORT_REMINDER_ENABLED", "True").lower() in (
    "true",
    "1",
    "yes",
)
REPORT_REMINDER_TIME = os.getenv("REPORT_REMINDER_TIME", "20:00").strip() or "20:00"


# Leave configuration
LEAVE_SELF_APPROVAL_FOR_ADMINS_AND_MANAGERS = os.getenv(
    "LEAVE_SELF_APPROVAL_FOR_ADMINS_AND_MANAGERS", "False"
).lower() in ("true", "1", "yes")
LEAVE_MAX_BACKDATE_DAYS = int(os.getenv("LEAVE_MAX_BACKDATE_DAYS", "7"))
LEAVE_WEEKLY_OFF_DAYS = [
    int(day.strip()) for day in os.getenv("LEAVE_WEEKLY_OFF_DAYS", "5,6").split(",") if day.strip()
]
LEAVE_REVERT_WINDOW_HOURS = int(os.getenv("LEAVE_REVERT_WINDOW_HOURS", "24"))
LEAVE_REASON_MIN_LENGTH = int(os.getenv("LEAVE_REASON_MIN_LENGTH", "10"))
LEAVE_ACCRUAL_START_MONTH = os.getenv("LEAVE_ACCRUAL_START_MONTH", "").strip()
LEAVE_BALANCE_MAX_BACKFILL_MONTHS = int(os.getenv("LEAVE_BALANCE_MAX_BACKFILL_MONTHS", "24"))
LEAVE_ACCRUAL_ROLES = [
    role.strip()
    for role in os.getenv("LEAVE_ACCRUAL_ROLES", "admin,employee,intern,student").split(",")
    if role.strip()
]
_leave_docs_root_env = os.getenv("LEAVE_DOCUMENTS_ROOT", "").strip()
LEAVE_DOCUMENTS_ROOT = (
    Path(_leave_docs_root_env)
    if _leave_docs_root_env
    else BASE_DIR / "private_media" / "leave_documents"
)
LEAVE_DOCUMENTS_STORAGE = (
    os.getenv("LEAVE_DOCUMENTS_STORAGE", "").strip()
    or "django.core.files.storage.FileSystemStorage"
)
LEAVE_DOCUMENT_MAX_BYTES = int(os.getenv("LEAVE_DOCUMENT_MAX_BYTES", str(5 * 1024 * 1024)))
LEAVE_DOCUMENT_MAX_PER_REQUEST = int(os.getenv("LEAVE_DOCUMENT_MAX_PER_REQUEST", "5"))
LEAVE_PROOF_REQUIRED_CATEGORIES = [
    category.strip().lower()
    for category in os.getenv("LEAVE_PROOF_REQUIRED_CATEGORIES", "sick,travel").split(",")
    if category.strip()
]
LEAVE_TRAVEL_PROOF_WINDOW_DAYS = int(os.getenv("LEAVE_TRAVEL_PROOF_WINDOW_DAYS", "0"))
LEAVE_SICK_PROOF_WINDOW_DAYS = os.getenv("LEAVE_SICK_PROOF_WINDOW_DAYS", "").strip()


# Notifications configuration
NOTIFICATION_RETENTION_DAYS = int(os.getenv("NOTIFICATION_RETENTION_DAYS", "90"))


# Analytics configuration
ANALYTICS_MAX_RANGE_DAYS = int(os.getenv("ANALYTICS_MAX_RANGE_DAYS", "366"))
ANALYTICS_REPORT_EXPECTED_ROLES = [
    role.strip()
    for role in os.getenv("ANALYTICS_REPORT_EXPECTED_ROLES", "employee,intern,student").split(",")
    if role.strip()
]


# Attendance configuration (company defaults, all env-configurable)
ATTENDANCE_TRACKED_ROLES = [
    role.strip()
    for role in os.getenv("ATTENDANCE_TRACKED_ROLES", "admin,employee,intern,student").split(",")
    if role.strip()
]
ATTENDANCE_WORK_START_TIME = os.getenv("ATTENDANCE_WORK_START_TIME", "10:00")
ATTENDANCE_WORK_END_TIME = os.getenv("ATTENDANCE_WORK_END_TIME", "15:00")
ATTENDANCE_GRACE_MINUTES = int(os.getenv("ATTENDANCE_GRACE_MINUTES", "15"))
ATTENDANCE_FULL_DAY_MINUTES = int(os.getenv("ATTENDANCE_FULL_DAY_MINUTES", "300"))
ATTENDANCE_HALF_DAY_MINUTES = int(os.getenv("ATTENDANCE_HALF_DAY_MINUTES", "150"))
ATTENDANCE_LATE_MARKING_ENABLED = os.getenv("ATTENDANCE_LATE_MARKING_ENABLED", "False").lower() in (
    "true",
    "1",
    "yes",
)
ATTENDANCE_CORRECTION_WINDOW_DAYS = int(os.getenv("ATTENDANCE_CORRECTION_WINDOW_DAYS", "3"))
ATTENDANCE_DEBOUNCE_SECONDS = int(os.getenv("ATTENDANCE_DEBOUNCE_SECONDS", "120"))
ATTENDANCE_ABSENT_CUTOFF_TIME = os.getenv("ATTENDANCE_ABSENT_CUTOFF_TIME", "12:00")
ATTENDANCE_MAX_RANGE_DAYS = int(os.getenv("ATTENDANCE_MAX_RANGE_DAYS", "366"))


# Celery Configuration (preserved for future phases)
CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0")
CELERY_RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6379/0")
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TASK_SERIALIZER = "json"
CELERY_RESULT_SERIALIZER = "json"
CELERY_TIMEZONE = TIME_ZONE
