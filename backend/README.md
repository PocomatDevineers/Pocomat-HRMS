# Pocomat HRMS Backend (Phase 1: Foundation)

Internal HRMS modular monolith built with Django, Django REST Framework, PostgreSQL, and `uv`.

Phase 1 delivers:
- **`core`**: UUID/timestamp base model, append-only `AuditLog`, date-effective `PolicySetting`, canonical error envelope, pagination, and `seed_dev_data` command.
- **`accounts`**: Custom `User` (email login, HR roles), JWT auth with rotation/blacklisting, first-login password change enforcement, password reset, rate limiting, and admin user lifecycle API.
- **`organization`**: `EmployeeProfile`, `Department`, `DepartmentMembership` (partial unique open-membership constraint), reusable scoping services (`get_managed_department_ids`, `get_visible_user_ids`, `can_manage_user`), and department/membership APIs.
- **`projects`**, **`reports`**, **`leave_request`**, **`notifications`**, **`analytics`**, and **`attendance`**: Full modular monolith aligned with company policy defaults (`LEAVE_WEEKLY_OFF_DAYS=5,6` for Saturday & Sunday off; `ATTENDANCE_WORK_START_TIME=10:00`; `ATTENDANCE_FULL_DAY_MINUTES=300` as reference; `ATTENDANCE_LATE_MARKING_ENABLED=False`; `ATTENDANCE_CORRECTION_WINDOW_DAYS=3` with Admin-only corrections; Admin-only leave decisions with `LEAVE_SELF_APPROVAL_FOR_ADMINS_AND_MANAGERS=False`, `LEAVE_REVERT_WINDOW_HOURS=24`, and `LEAVE_REASON_MIN_LENGTH=10`; daily reports with `REPORT_BACKFILL_WINDOW_DAYS=1` and `REPORT_EDIT_CUTOFF_DAYS=1`).

## Prerequisites
- Python 3.13 (pinned in `.python-version`)
- [uv](https://docs.astral.sh/uv/)
- Docker Desktop (for local PostgreSQL via `docker-compose.yml`) or a local PostgreSQL 16 instance

## Quick Start (Fresh Clone)

From `HRMS/backend/`:

```bash
# 1. Start PostgreSQL
docker compose up -d

# 2. Configure environment variables
cp .env.example .env

# 3. Install pinned dependencies
uv sync --locked

# 4. Run database migrations
uv run python manage.py migrate

# 5. (Development only) Seed sample departments, admin, managers, employees, intern, student
uv run python manage.py seed_dev_data

# 6. Start the development server
uv run python manage.py runserver
```

> **Note:** If you already run a local PostgreSQL server on port `5432`, either update `POSTGRES_*` in `.env` to point to it, or set `POSTGRES_PORT=5433` in `.env` before running `docker compose up -d`.

## API Documentation
- **Swagger UI:** http://127.0.0.1:8000/api/docs/
- **ReDoc:** http://127.0.0.1:8000/api/redoc/
- **OpenAPI Schema (JSON/YAML):** http://127.0.0.1:8000/api/schema/

## Development Commands

```bash
# Lint & format check
uv run ruff check .
uv run ruff format --check .

# Validate OpenAPI schema
uv run python manage.py spectacular --validate --fail-on-warn --file /dev/null

# Run test suite (requires PostgreSQL)
uv run pytest
```

## Maintenance (Scheduled-Job Ready)

To prune expired JWT `OutstandingToken` and `BlacklistedToken` rows (provided by `rest_framework_simplejwt.token_blacklist`):

```bash
uv run python manage.py flushexpiredtokens --settings=config.settings.production
```

Not scheduled in Phase 1; in production, run daily via cron or a platform scheduler (e.g. `0 3 * * * cd /path/to/backend && uv run python manage.py flushexpiredtokens --settings=config.settings.production`).

To materialize `AttendanceDay` rows (including marking unpunched employees `absent` after `ATTENDANCE_ABSENT_CUTOFF_TIME`, default `12:00` `Asia/Kathmandu`) and finalize yesterday's punches:

```bash
uv run python manage.py recompute_attendance --daily --settings=config.settings.production
```

Recommended production schedule: run daily shortly after `ATTENDANCE_ABSENT_CUTOFF_TIME` (e.g. `15 12 * * *` in `Asia/Kathmandu`), covering yesterday and today (`--daily` is also the default when `--date-from`/`--date-to` are omitted).

To configure or restore the company's canonical leave types (`CAS` Casual, `PER` Personal, `PRD` Period) during deployment without touching any other leave types:

```bash
uv run python manage.py setup_leave_types --settings=config.settings.production
```

To pre-materialize monthly `LeaveBalance` rows (including chronological carry-over for `Casual` leave, starting at the later of each user's employment start month and `LEAVE_ACCRUAL_START_MONTH` if configured in `YYYY-MM` format):

```bash
uv run python manage.py accrue_leave_balances --settings=config.settings.production
```

Recommended production schedule: run `setup_leave_types` on deploy, and run `accrue_leave_balances` daily or at the start of each month (`--month YYYY-MM` defaults to the current month in `Asia/Kathmandu`; both commands support `--dry-run`). Correctness does not depend on the cron job because `submit_leave_request` and `GET /api/v1/me/leave-balances` also call `ensure_monthly_balances` lazily.

### Private Leave Proof Documents Storage (`LEAVE_DOCUMENTS_ROOT`)

Leave proof documents (`LeaveDocument`) are stored via `LEAVE_DOCUMENTS_STORAGE` (default `django.core.files.storage.FileSystemStorage`) under `LEAVE_DOCUMENTS_ROOT` (default `<BASE_DIR>/private_media/leave_documents`, outside `STATIC_ROOT` and `MEDIA_ROOT`, and never served via any public URL).

- **Production Volume & Backups:** In production, mount `LEAVE_DOCUMENTS_ROOT` on a persistent, backed-up volume outside any web-server static/media location (or set `LEAVE_DOCUMENTS_STORAGE` to a private S3-compatible storage backend).
- **Validation & Security Scope:** Files are stored under random UUID filenames (`<uuid4>.<ext>`) after verifying magic bytes (`PDF`, `JPEG`, `PNG`), bounded by `LEAVE_DOCUMENT_MAX_BYTES` (default `5242880` = 5 MB) and `LEAVE_DOCUMENT_MAX_PER_REQUEST` (default `5`), and served only through the authenticated `GET /api/v1/leave-requests/{id}/documents/{document_id}/download` endpoint (`Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`) to the requester and Admins. Virus/malware scanning is out of scope for now.

### Missing Daily Report Reminders & Email Configuration

To send in-app (`report_reminder`) and email reminders to active expected staff (`ANALYTICS_REPORT_EXPECTED_ROLES`) who have not yet submitted their `DailyReport` for today (a `draft` does not count as submitted):

```bash
uv run python manage.py send_report_reminders --settings=config.settings.production
```

- **Schedule & Timezone Trap:** Run once daily at `REPORT_REMINDER_TIME` (default `20:00`) in `Asia/Kathmandu` (`UTC+05:45`). **Watch out for the cron timezone trap:** most Linux servers run cron in `UTC`, where `0 20 * * *` would fire at `01:45` the next morning in Nepal! Either set `CRON_TZ=Asia/Kathmandu` in the crontab (`0 20 * * *`) or convert `20:00 Asia/Kathmandu` to the server's timezone (`15 14 * * *` on a `UTC` server). Running the command more often (for example `*/15 14-17 * * *` in `UTC`) is safe and idempotent: rows with `email_sent_at` set are never re-sent, while rows that recorded a transient `email_error` are retried automatically.
- **Flags:** `--date YYYY-MM-DD` targets a specific date (defaults to today in `Asia/Kathmandu`), `--dry-run` prints who would be reminded without writing or sending, and `--force` bypasses the `REPORT_REMINDER_TIME` clock check.
- **Email & Reminder Environment Variables:**
  - `REPORT_REMINDER_ENABLED` (default `True`), `REPORT_REMINDER_TIME` (default `20:00` `Asia/Kathmandu`), `FRONTEND_BASE_URL` (default empty; when set, included as a link in the reminder email; omitted when empty).
  - `EMAIL_BACKEND` (defaults to `django.core.mail.backends.console.EmailBackend` in development so nothing is ever sent by accident; **production requires a real SMTP provider** with `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`), `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS`, `EMAIL_USE_SSL`, and `DEFAULT_FROM_EMAIL`.

## Break-Glass Admin Recovery

If no admin can log in (e.g. lost credentials or accidental lockout), recover access directly from the server using Django management commands — no public or unauthenticated recovery API endpoint exists.

### Option A: Create an emergency admin account
`createsuperuser` sets `role="admin"`, `is_active=True`, and `must_change_password=False`:

```bash
uv run python manage.py createsuperuser --settings=config.settings.production
```

### Option B: Reset an existing admin's password or reactivate them
Reset password directly:

```bash
uv run python manage.py changepassword admin@your-domain.com --settings=config.settings.production
```

Or reactivate / restore `role="admin"` via `manage.py shell`:

```bash
uv run python manage.py shell --settings=config.settings.production -c "
from accounts.models import User, UserRole
u = User.objects.get(email='admin@your-domain.com')
u.role = UserRole.ADMIN
u.is_active = True
u.save(update_fields=['role', 'is_active', 'updated_at'])
"
```

After regaining access, deactivate or remove any temporary break-glass account and rotate credentials.

## Documentation
- [API Conventions](docs/api-conventions.md)
- [Architecture & Design Decisions](docs/decisions.md)
