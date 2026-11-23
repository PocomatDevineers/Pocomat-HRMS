# API Conventions

## Base Path & Versioning
All REST endpoints live under `/api/v1/`. Routes do not use trailing slashes (e.g., `/api/v1/auth/login`, `/api/v1/users/{id}`).

## Authentication
- Bearer JWT tokens (`Authorization: Bearer <access_token>`) obtained from `POST /api/v1/auth/login`.
- Access tokens are short-lived (default 15 minutes, configurable via `ACCESS_TOKEN_LIFETIME_MINUTES`).
- Refresh tokens rotate on every `POST /api/v1/auth/refresh` and old tokens are blacklisted.
- `user.is_active` is checked on every request; deactivated users receive HTTP `401` with `error.code = "account_inactive"`.

### First-Login Enforcement
Newly created accounts and admin-reset accounts have `must_change_password = true`.
While this flag is true, all protected endpoints return HTTP `403`:

```json
{
  "error": {
    "code": "password_change_required",
    "message": "You must change your temporary password before accessing this resource.",
    "details": {}
  }
}
```

Only `POST /api/v1/auth/password/change`, `POST /api/v1/auth/logout`, and `GET /api/v1/me` are permitted until the password is changed.

## Error Envelope
Every error response follows a single canonical structure:

```json
{
  "error": {
    "code": "<machine_code>",
    "message": "<human readable text>",
    "details": {}
  }
}
```

Common machine codes:
- `validation_error`, `invalid_current_password`, `invalid_password`, `invalid_reset_token`, `invalid_date_range`
- `invalid_credentials`, `invalid_token`, `account_inactive`, `not_authenticated`
- `password_change_required`, `permission_denied`
- `not_found`
- `email_already_exists`, `employee_id_already_exists`, `department_name_exists`, `department_code_exists`, `membership_already_open`, `membership_already_closed`
- `rate_limit_exceeded`

## Pagination, Filtering, and Ordering
- **Pagination:** Page-number pagination (`?page=1&page_size=20`, default 20, max 100) returning `{count, next, previous, results}`.
- **Filtering:** Powered by `django-filter` query parameters (see Swagger UI for per-endpoint filters).
- **Ordering:** `?ordering=<field>` or `?ordering=-<field>`.

## Identifiers & Timezones
- All primary keys are **UUIDv4**.
- `created_at`, `updated_at`, `last_login`, `password_changed_at`, and `archived_at` are stored and serialized in **UTC**.
- Business dates (`join_date`, `start_date`, `end_date`, `effective_from`) are plain ISO dates (`YYYY-MM-DD`) anchored to `Asia/Kathmandu`.

## Soft Deletes & Audit Trail
- Users, departments, and department memberships are **never** hard-deleted.
  - Users are deactivated (`is_active=false`).
  - Departments are archived (`is_active=false`, `archived_at=<utc>`).
  - Memberships are closed (`end_date=<date>`).
- Sensitive mutations write append-only records to `core_audit_log` via `core.services.record_audit(...)`.

## Rate Limiting & Reverse Proxy Client IP
- `POST /api/v1/auth/login` (`LOGIN_THROTTLE_RATE`, default `10/min`) and password-reset endpoints (`PASSWORD_RESET_THROTTLE_RATE`, default `5/min`) are rate-limited per client IP using DRF's `AnonRateThrottle`.
- Client IP resolution is controlled by the `TRUSTED_PROXY_COUNT` environment variable (mapped to `REST_FRAMEWORK["NUM_PROXIES"]`, default `0`):
  - **`0` (default / local dev):** Uses `REMOTE_ADDR` directly and ignores `X-Forwarded-For` so clients cannot spoof their IP.
  - **`N > 0` (behind `N` trusted reverse proxies, e.g. `1` for Nginx or `2` for Cloudflare + Nginx):** Reads the `N`-th IP from the right of `X-Forwarded-For` (both for DRF throttling via `BaseThrottle.get_ident()` and for audit log IP recording via `core.api.utils.get_client_ip()`).
