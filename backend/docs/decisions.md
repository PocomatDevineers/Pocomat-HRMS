# Architecture & Design Decisions (Phase 1)

## 1. Built Inside Existing `HRMS/backend/` Monorepo
- **Decision:** Build Phase 1 inside the existing `HRMS/backend/` directory and keep the existing `apps/leave_request/` scaffold and `config/celery.py` untouched.
- **Rationale:** Another developer is building the leave module in this repository. Preserving `apps/leave_request/` avoids merge conflicts while giving them clean, stable boundaries (`accounts`, `organization`, `core`) to depend on.

## 2. Clean Service Layer & Cross-App Boundaries
- **Decision:** Views only handle HTTP parsing/serialization/status codes; all domain mutations and queries live in `apps/<domain>/services/`.
- **Boundary rules:**
  - `core` has no model-level imports of `accounts` or `organization` (references `settings.AUTH_USER_MODEL` lazily).
  - `accounts.models` has no dependency on `organization.models`.
  - `organization.services.scope` exposes `get_managed_department_ids`, `get_visible_user_ids`, and `can_manage_user` as the single source of truth for future modules (e.g., `leave_request`).

## 3. Manager Is Derived From Membership, Not a Role
- **Decision:** `User.role` is strictly `admin | employee | intern | student`. Management authority is derived solely from open `DepartmentMembership` rows where `is_manager=True` in active departments.
- **Rationale:** Allows a user to manage multiple departments, allows multiple managers in one department, and preserves full historical auditability when management changes.

## 4. `DELETE /api/v1/departments/{id}/members/{membership_id}` Closes Membership
- **Decision:** `DELETE` on a membership sets `end_date` (defaulting to today in `Asia/Kathmandu`) and returns `200 OK` with the updated membership payload rather than `204` or hard-deleting the row.
- **Rationale:** Satisfies the "no hard deletes for history" rule while giving the Next.js frontend the persisted `end_date` immediately.

## 5. Immediate Deactivation via Per-Request `is_active` Check
- **Decision:** `ActiveUserJWTAuthentication` checks `user.is_active` against PostgreSQL on every request, returning `401` with `error.code = "account_inactive"`.
- **Rationale:** For a 30-100 person internal HRMS, a single indexed PK lookup per request is negligible in latency and guarantees that revoking a user immediately invalidates all existing access tokens without waiting for the 15-minute expiry.

## 6. No Trailing Slashes on `/api/v1/` Routes
- **Decision:** Endpoints under `/api/v1/` omit trailing slashes (matching the specification: `auth/login`, `me`, `users`, `users/{id}`, etc.).
- **Rationale:** Avoids 301 redirect pitfalls on `POST`/`PATCH`/`DELETE` requests from Next.js `fetch`/Axios clients.

## 7. PostgreSQL-Backed Test Suite
- **Decision:** `config/settings/test.py` runs tests against PostgreSQL rather than SQLite.
- **Rationale:** Phase 1 relies on PostgreSQL-enforced constraints (case-insensitive functional unique indexes on `Lower(email)`, `Lower(name)`, `Lower(code)`, partial unique index on open memberships, and check constraints). Testing against PostgreSQL ensures these constraints are actually exercised.

## 8. Plain Python Test Factories & Built-in DRF Throttling
- **Decision:** Test factories are implemented as lightweight typed functions in `tests/factories.py`, and rate limiting uses DRF's built-in `AnonRateThrottle` (`login` and `password_reset` scopes).
- **Rationale:** Avoids adding unrequested third-party dependencies while keeping tests concise and rate limits configurable via environment variables.

## 9. Argon2 Password Hashing with Graceful Fallback
- **Decision:** `argon2-cffi` is installed and `Argon2PasswordHasher` is placed first in `PASSWORD_HASHERS` when `argon2` is importable, falling back to Django's default `PBKDF2PasswordHasher` otherwise.

## 10. Django 6.1 `MAILERS` Configuration
- **Decision:** `development.py` and `test.py` configure `MAILERS` (`console.EmailBackend` / `locmem.EmailBackend`) instead of the deprecated `EMAIL_BACKEND` setting.
- **Rationale:** Django 6.1 deprecates `EMAIL_BACKEND` (`RemovedInDjango2028Warning`); using `MAILERS` keeps the project warning-free.

## 11. Active Departments Are Globally Readable; Members Are Strictly Scoped
- **Decision:** `GET /api/v1/departments` returns all active departments (`is_active=True`) to every authenticated role (admins also see archived departments). However, `GET /api/v1/departments/{id}/members` is strictly scoped: admins and managers of that department see all its members, members of that department see only their own membership, and non-members receive `403 permission_denied`.
- **Rationale:** All staff need to view the company's organizational structure (e.g. for directory filters and future leave/project selectors), without exposing member rosters of departments they do not belong to or manage.

## 12. Production Throttle Cache: Redis Over `DatabaseCache` (Fail-Open on Outage)
- **Decision:** `config/settings/production.py` uses Django's built-in `RedisCache` (`REDIS_CACHE_URL`) for DRF rate limiting instead of `DatabaseCache`, and `FailOpenAnonRateThrottle` catches cache connectivity errors (logging a warning and allowing the request) rather than returning HTTP 500.
- **Rationale:**
  - `DatabaseCache` writes to PostgreSQL on every login/password-reset attempt, requires creating and periodically culling a cache table, and couples auth availability to DB write locks during brute-force spikes.
  - `redis` is already in `pyproject.toml` for future Celery workers, provides native TTL expiration, and shares throttle counters cleanly across multiple WSGI/ASGI worker processes.
  - Fail-open ensures a transient Redis outage does not lock employees out of logging in while still surfacing a `WARNING` log (including the exception type). **Trade-off:** while the Redis cache is unreachable, login and password-reset endpoints have **no rate limiting** until Redis recovers; alert on `Throttle cache unavailable` warnings in production monitoring.

## 13. Daily Attendance Recompute Schedule
- **Decision:** Provide `python manage.py recompute_attendance --daily` (also the default when `--date-from`/`--date-to` are omitted) covering `yesterday .. today` in `Asia/Kathmandu`, and schedule it daily after `ATTENDANCE_ABSENT_CUTOFF_TIME` (default `12:00`, recommended cron `15 12 * * *` `Asia/Kathmandu`).
- **Rationale:** Recomputing yesterday finalizes late-evening/cross-midnight punches, while recomputing today after the absent cutoff materializes `absent` rows for tracked employees with no punches without prematurely marking them absent earlier in the morning.

## 14. Company Policy Alignment (Attendance, Leave, and Daily Reports)
- **Work Week & Reference Hours:** `LEAVE_WEEKLY_OFF_DAYS=[5, 6]` (Saturday and Sunday off; Monday to Friday working). `ATTENDANCE_WORK_START_TIME="10:00"` and `ATTENDANCE_FULL_DAY_MINUTES=300` (5h reference, halved on half-day leave, not used to mark attendance status).
- **Attendance Status by Punch Count:** `half_day` is never produced by recomputation (`AttendanceStatus.HALF_DAY` is retained in the enum to avoid unnecessary schema churn). On a working day with no full-day leave: no punches past cutoff produces `absent`; a single punch (or `first_in == last_out` after debounce) produces `incomplete` (`worked_minutes=0`); two or more distinct punches produce `present` with `worked_minutes` always populated regardless of duration. Late marking is gated by `ATTENDANCE_LATE_MARKING_ENABLED` (default `False`).
- **Attendance Corrections:** Only users with `role == "admin"` may create attendance corrections (never self-correction), and only within `ATTENDANCE_CORRECTION_WINDOW_DAYS` (default `3`, i.e., `date >= business_today() - 3 days` and `date <= business_today()`), returning `409 correction_window_closed` otherwise. Department managers retain read access to team attendance.
- **Leave Approvals, Revert Window & Reason Validation:** Only users with `role == "admin"` may decide leave requests (`LEAVE_SELF_APPROVAL_FOR_ADMINS_AND_MANAGERS=False` by default, so an admin's request is decided by another admin and a manager's request by an admin). Department managers retain read access via `GET /api/v1/leave-requests/team`. Leave reasons must be non-blank with at least `LEAVE_REASON_MIN_LENGTH` characters (default `10`). Approved leave requests whose `start_date` has not passed can be reverted (cancelled) by the requester or an admin within `LEAVE_REVERT_WINDOW_HOURS` (default `24`) of approval (`LeaveDecision.decided_at`, or `created_at` for auto-approved requests), returning `409 leave_revert_window_closed` thereafter.
- **Daily Report Windows:** `REPORT_BACKFILL_WINDOW_DAYS=1` (reports can be created for `business_today()` or yesterday only) and `REPORT_EDIT_CUTOFF_DAYS=1` (reports can be edited on their own date and through the end of the next day in `Asia/Kathmandu`).

## 15. Monthly Leave Balances, One-Month Carry-Over, and Frozen Request Allocations
- **Monthly Accrual & Carry-Over Rules:** Yearly leave balances (`LeaveBalance.year` and `LeaveRequest.leave_year`) are replaced by monthly `LeaveBalance` rows keyed by `(user, leave_type, period_start)` where `period_start` is the 1st of the calendar month in `Asia/Kathmandu`. Company leave types are **Casual** (`code="CAS"`, `monthly_allowance=1.0`, `carries_over=True`, `carry_over_max_days=1.0`), **Personal** (`code="PER"`, `monthly_allowance=1.0`, `carries_over=False`), and **Period** (`code="PRD"`, `monthly_allowance=1.0`, `carries_over=False`), managed idempotently via `python manage.py setup_leave_types` (also called by `seed_dev_data`) and accrued equally across all active roles in `LEAVE_ACCRUAL_ROLES` (`admin,employee,intern,student`).
- **Chronological Lazy & Scheduled Accrual (`LEAVE_ACCRUAL_START_MONTH`):** `ensure_monthly_balances(user, leave_type, up_to_month)` creates missing monthly rows in chronological order starting at the later of the user's employment start month and `LEAVE_ACCRUAL_START_MONTH` (`YYYY-MM`, default empty meaning employment start only), capped at `LEAVE_BALANCE_MAX_BACKFILL_MONTHS=24` before `up_to_month`, through `up_to_month`, never modifying existing rows. No balance rows are ever created before `LEAVE_ACCRUAL_START_MONTH`, and carry-over starts from zero in that first month. Because `allocated_days = monthly_allowance + min(carry_over_max_days, prev_remaining)`, Casual leave never accumulates beyond `2.0` days in a single month. `python manage.py accrue_leave_balances --month YYYY-MM` can be scheduled daily or monthly, while `submit_leave_request` and `GET /api/v1/me/leave-balances` also ensure rows lazily.
- **Known Simplification on Pending-at-Month-End Carry-Over:** When a new month's `LeaveBalance` row is created, `prev_remaining` subtracts both `used_days` and currently `pending` allocation days of the previous month. If a request that was pending at month-end is rejected after the new month's row has already been created, the new month's `carried_in_days` is not retroactively recomputed (an admin can adjust `allocated_days` with a required reason and audit log if needed).
- **Frozen Per-Month `LeaveRequestAllocation`:** On submission, working days are grouped by calendar month, balances are locked with `select_for_update()` in ascending `period_start` order, each month is verified independently (no borrowing across months), and one `LeaveRequestAllocation(leave_request, leave_balance, days)` row is created per touched month. Approval, rejection, cancellation, and 24-hour revert consume or release those exact allocation rows without ever recomputing working days from dates, preventing drift if holidays are added or deleted after submission.

## 16. Leave Proof Documents, Category Deadlines, and Private Storage
- **Reason Categories & Proof Requirements:** `LeaveRequest.reason_category` (`sick | travel | other`) is required on submission. Categories listed in `LEAVE_PROOF_REQUIRED_CATEGORIES` (default `["sick", "travel"]`) require at least one proof document (`LeaveDocument`) before an Admin can approve the request (`409 leave_document_required` if missing; rejecting is always permitted). Category `other` requires no proof.
- **Upload & Delete Windows in Business Time (`Asia/Kathmandu`):** Uploads and deletions are allowed only by the requester while the leave request is `pending`. For `travel`, proof must be uploaded (or deleted) on or before `created_date + LEAVE_TRAVEL_PROOF_WINDOW_DAYS` (default `0`, meaning the end of the creation day in `Asia/Kathmandu`). If the travel deadline passes without a document, uploads are rejected with `409 leave_document_deadline_passed` and the request remains pending until rejected by an Admin or cancelled by the requester. For `sick`, `LEAVE_SICK_PROOF_WINDOW_DAYS` defaults to `""` (no deadline while `pending`).
- **Private Storage, Magic-Byte Detection & Privacy:** Files are stored via `LeaveDocumentsStorage` (`LEAVE_DOCUMENTS_STORAGE`, default `FileSystemStorage` rooted at `LEAVE_DOCUMENTS_ROOT` outside `MEDIA_ROOT`/`STATIC_ROOT`, with `base_url=None` and random UUID filenames). Content type is detected strictly from magic bytes (`%PDF-`, `\xff\xd8\xff`, `\x89PNG\r\n\x1a\n`), rejecting any other payload regardless of client filename or Content-Type header, up to `LEAVE_DOCUMENT_MAX_BYTES` (5 MB) and `LEAVE_DOCUMENT_MAX_PER_REQUEST` (5). Virus scanning is out of scope for now. Only the requester and users with `role == "admin"` may list or download documents (`404` for department managers and other users); on `LeaveRequest` responses, managers see only the booleans `proof_required` and `has_proof` (`documents_count` is omitted), and notifications/audit logs never contain file names, categories, or document contents.

## 17. Missing Daily Report Reminders, Idempotency Log, and SMTP Configuration
- **Shared Expected-Day Logic & Bounded Queries:** `reports.services.send_missing_report_reminders` reuses `analytics.services.expected_reports.get_expected_report_users_for_date` so working days (`LEAVE_WEEKLY_OFF_DAYS` + `Holiday`), `ANALYTICS_REPORT_EXPECTED_ROLES`, `get_employment_window`, and full-day approved leave exemptions (`is_half_day=False`) have a single source of truth. Draft reports (`status="draft"`) do not count as submitted. Database queries are strictly `O(1)` per run via `bulk_create` / `bulk_update` regardless of user count.
- **At-Most-Once Delivery & Partial-Failure Retry (`ReportReminderLog`):** Unique on `(user, report_date)`. A row with `email_sent_at` set is final and never re-sent. If an email fails for one user, `email_error` (sanitized of any configured password/secret) is saved without rolling back other users' notifications or emails, and the failed user is retried on the next run without creating a duplicate `report_reminder` notification.
- **Email Settings & Django 6.1 `MAILERS`:** `config/settings/base.py` reads `EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS`, `EMAIL_USE_SSL`, `DEFAULT_FROM_EMAIL`, and `FRONTEND_BASE_URL` from environment variables into Django 6.1's `MAILERS` setting (avoiding `RemovedInDjango2028Warning`), defaulting `EMAIL_BACKEND` to `django.core.mail.backends.console.EmailBackend` so development never sends real emails by accident. Production deployments must configure a real SMTP provider (`EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`).
- **Scheduling & Timezone Trap:** Schedule `python manage.py send_report_reminders --settings=config.settings.production` once daily at `REPORT_REMINDER_TIME` (default `20:00` `Asia/Kathmandu`, gated by `REPORT_REMINDER_ENABLED=True`). Because server crontabs often run in `UTC`, either set `CRON_TZ=Asia/Kathmandu` (`0 20 * * *`) or convert `20:00 NPT` (`UTC+05:45`) to `14:15 UTC` (`15 14 * * *`). Running the command more frequently after `20:00` is safe and idempotent.
