# Pocomat HRMS Security & Access Audit Report

- **Date:** 2026-12-04
- **Scope:** Invite-only Pocomat HRMS login, authentication, authorization, email identity lifecycle, and production configuration (Django 6.1.3 / DRF / SimpleJWT backend + Next.js frontend). Staff use personal/work Gmail addresses (`pocomat.name@gmail.com`) with no company email domain to rely on; the `accounts_user` table is the allowlist.
- **Mode:** **REPORT ONLY.** No code, configuration, migration, or database data was modified.
- **Verification Environment:**
  - Static inspection of backend (`HRMS/backend/`) and frontend (`HRMS/frontend/`).
  - Isolated in-memory Django `APIClient` and `DjangoClient` execution using `config.settings.development` overridden to SQLite `:memory:`, temporary `LEAVE_DOCUMENTS_ROOT`, and `locmem.EmailBackend`, migrated from project migrations and seeded via `python manage.py seed_dev_data`.
  - Production deployment checks via `DJANGO_SETTINGS_MODULE=config.settings.production python manage.py check --deploy` and startup inspection.

---

## Audit Summary Table

| Check | What I ran | Result | Severity (High/Medium/Low/OK) | Suggested fix |
| :--- | :--- | :--- | :--- | :--- |
| **1. No self-registration (Backend API)** | Walked all 72 resolved URL patterns in [urls.py](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/config/urls.py) via `get_resolver()`, searched `apps/` for `create_user`, `create_superuser`, `create_account`, and `User.objects.create`, and tested `POST /api/v1/users` as unauthenticated, Employee (`bikash.dev@pocomat.com`), Manager (`maya.manager@pocomat.com`), and Admin (`admin@pocomat.com`). | Only `POST /api/v1/users` ([UserListCreateView](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/apps/accounts/api/views.py#L396-L503)) creates accounts via the API. Responses: unauthenticated -> `401` (`not_authenticated`), Employee -> `403` (`permission_denied`), Manager -> `403` (`permission_denied`), Admin -> `201 Created`. | **OK** | None required for API self-registration. |
| **1. No self-registration (Frontend)** | Listed all files under `HRMS/frontend/app/` and ran case-insensitive searches across all `.ts`, `.tsx`, `.js`, and `.jsx` files for `signup`, `sign-up`, `sign_up`, `register`, `create account`, `createAccount`, and `self-registration`. | Zero signup/registration pages, links, or API calls exist. The only matches were `"Register Biometric Device"` in [attendance/page.tsx](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/frontend/app/admin/attendance/page.tsx#L925). | **OK** | None. |
| **1. No self-registration (Django Admin & Management Commands)** | Inspected all `admin.py` files and all 7 custom management commands; tested Django `/admin/` login and access via `DjangoClient` for Employee (`bikash.dev@pocomat.com`), seeded superuser (`admin@pocomat.com`, `is_staff=True, is_superuser=True`), and an API-created HR admin (`is_staff=False`). | `/admin/` ([UserAdmin](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/apps/accounts/admin.py#L7-L42)) allows user creation only for `is_staff=True` with `add_user` permission or `is_superuser=True`: `GET /admin/` returned `302` (redirect to admin login) for Employee and API-created HR admin (`is_staff=False`), and `200` for seeded superuser. Among management commands, only Django's built-in `createsuperuser` and [seed_dev_data.py](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/apps/core/management/commands/seed_dev_data.py#L13-L31) create users (`seed_dev_data` refuses to run outside `config.settings.development` / `config.settings.test`). | **Low** | Restrict `/admin/` by IP/VPN at the reverse proxy (or disable it in production if unused) and keep `is_staff`/`is_superuser` strictly limited to infrastructure operators. |
| **2. Login behavior (Enumeration & timing)** | Sent 6x `POST /api/v1/auth/login` with nonexistent emails (`doesnotexist*@gmail.com`) and 6x with real email (`bikash.dev@pocomat.com`) + wrong password, clearing cache between requests, with `Argon2PasswordHasher` active. | Both returned identical HTTP `401` and body `{"error":{"code":"invalid_credentials","message":"Invalid email or password.","details":{}}}`. However, median latency was **1.58 ms** (`[1.1, 1.7, 1.7, 1.6, 1.5, 1.5] ms`) for nonexistent emails vs **42.27 ms** (`[44.2, 42.1, 44.5, 42.2, 41.8, 42.3] ms`) for existing email + wrong password (~27x difference) because [login_user()](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/apps/accounts/services/auth.py#L44-L66) short-circuits `user is None` before calling `check_password()`. | **Medium** | When `user is None` in `login_user()`, perform a dummy Argon2 verification (`make_password(password)` or `User().set_password(password)` / `check_password` against a precomputed Argon2 hash) so nonexistent and wrong-password requests take comparable time. |
| **2. Login behavior (Inactive users)** | Deactivated a test user (`is_active=False`) and sent `POST /api/v1/auth/login` with a wrong password and with the correct password. | Inactive + wrong password -> `401` (`invalid_credentials`). Inactive + correct password -> `401` (`account_inactive`: `"This account has been deactivated."`). Inactive users cannot log in; note that `account_inactive` confirms password correctness for deactivated accounts. | **OK** | Optional: return generic `invalid_credentials` even when the password matches a deactivated account if you want to avoid confirming credentials of deactivated staff. |
| **3. Deactivation & token lifetimes** | Inspected `SIMPLE_JWT` in [base.py](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/config/settings/base.py#L215-L226). Verified `GET /api/v1/me` (`200`), deactivated user via `POST /api/v1/users/<id>/deactivate`, then immediately called `GET /api/v1/me` with old access token and `POST /api/v1/auth/refresh` with old refresh token. | Configured lifetimes: `ACCESS_TOKEN_LIFETIME = 15 min`, `REFRESH_TOKEN_LIFETIME = 7 days`, `ROTATE_REFRESH_TOKENS = True`, `BLACKLIST_AFTER_ROTATION = True`. Immediately after deactivation: old access token -> `401` (`account_inactive`, **0 seconds** remaining validity, checked on every request by [ActiveUserJWTAuthentication](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/apps/accounts/api/authentication.py#L6-L36)); old refresh token -> `401` (`invalid_token`, blacklisted by `deactivate_user()`). | **OK** | None for deactivation revocation. |
| **3. Refresh rotation, logout & client storage** | Rotated refresh token (`POST /api/v1/auth/refresh`), replayed old refresh token, called `POST /api/v1/auth/logout`, then retried logged-out refresh and access tokens; tested `bikash` calling `/auth/logout` with `sita`'s refresh token; reviewed [auth.ts](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/frontend/lib/auth.ts#L37-L51) and [session.ts](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/frontend/lib/session.ts#L12-L35). | Rotation succeeded (`200`) and replaying old refresh token returned `401` (`invalid_token`). Logout returned `204` and blacklisted the refresh token (`/auth/refresh` -> `401`), **but**: (1) the logged-out **access token still returned `200` on `GET /api/v1/me`** for up to 15 min; (2) `POST /api/v1/auth/logout` returned `204` when `bikash` submitted `sita`'s refresh token (no ownership check); (3) frontend stores both access and 7-day refresh JWTs in `localStorage` (`pocomat_auth`) with no CSP in [next.config.ts](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/frontend/next.config.ts). | **Medium** | (1) Move refresh tokens to `HttpOnly; Secure; SameSite=Lax` cookies and keep access tokens in memory, plus add a strict CSP; (2) enforce a per-user `token_valid_after` timestamp (or JTI revocation list) checked against JWT `iat` on logout; (3) verify `str(token["user_id"]) == str(request.user.pk)` in `logout_user()`. |
| **4. Email handling (Normalization, DB uniqueness, dots/plus)** | Created user `"  Foo@Gmail.com  "` via `POST /api/v1/users`; logged in with `"foo@gmail.com"` and `"  FOO@GMAIL.COM  "`; updated to `"  Foo.New@Gmail.COM  "`; requested reset with `"  FOO.NEW@GMAIL.COM  "`; tested duplicate `"FOO@GMAIL.COM"` via API and raw SQL `INSERT` bypassing `User.save()`; created `f.o.o@gmail.com` and `foo+tag@gmail.com`. | Trimmed & lowercased on create (`foo@gmail.com`), update (`foo.new@gmail.com`), login (`200`), and reset (`200`, mail sent). API duplicate -> `409` (`email_already_exists`). Raw SQL duplicate -> **blocked by DB constraint** `uq_accounts_user_email_ci` (`UniqueConstraint(Lower("email"))`). Dots and `+` are treated literally (`f.o.o@gmail.com` and `foo+tag@gmail.com` both created as distinct users, `201`); no code assumes Gmail dot/plus canonicalization. | **Low** | Keep literal uniqueness (standard), and optionally warn admins when creating a `@gmail.com` account that matches an existing account after stripping dots and `+tag` to prevent duplicate staff invites. |
| **5. Email change (Admin flow, keys, audit & tokens)** | Searched backend for `.email` usages; had Admin run `PATCH /api/v1/users/<id>` with `"  Foo.New@Gmail.COM  "`; tested login with old & new email, tested old access & refresh tokens after change, and checked `AuditLog` count before/after. | End-to-end change works: old email login -> `401`, new email login -> `200`. Email is not used as a FK or file path anywhere (all FKs use UUID `User.id`; `LeaveDocument` files use random UUID filenames). **Gaps**: (1) email changes write **0 `AuditLog` entries** ([update_user()](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/apps/accounts/services/users.py#L133-L226) only audits role changes); (2) existing access and refresh tokens remained valid (`200`) after email change. | **Low** | Add an `account.email_changed` audit log entry (before/after email) and revoke active refresh/access tokens whenever an admin changes a user's email. |
| **5. Email change / self-update (`PATCH /api/v1/me`)** | Called `PATCH /api/v1/me` as normal user with `first_name`, `last_name`, `phone`, `email`, `role`, `is_active`, `is_staff`, `is_superuser`, `employee_id`, `designation`, `department`, and `must_change_password`; also called `PATCH /api/v1/users/<self>`. | `PATCH /api/v1/me` returned `200` and modified **only** `first_name`, `last_name`, and `phone` ([MeUpdateRequestSerializer](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/apps/accounts/api/serializers.py#L149-L152)); all other fields were ignored. `PATCH /api/v1/users/<self>` returned `403` (`permission_denied`). | **OK** | Optional: configure serializer to reject unknown fields with `400` rather than silently ignoring them. |
| **6. Password reset (Enumeration, expiry, single-use, session invalidation)** | Tested `POST /api/v1/auth/password/reset/request` for missing vs active email; tested `POST /api/v1/auth/password/reset/confirm` (1st use, replay, expired via `PASSWORD_RESET_TIMEOUT=-1`); checked old access & refresh tokens after reset; reviewed [auth.py](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/apps/accounts/services/auth.py#L156-L219). | HTTP response is identical (`200`). Reset token is single-use (replay -> `400 invalid_reset_token`) and expires after `PASSWORD_RESET_TIMEOUT = 3600` seconds (1 hour). Refresh tokens are blacklisted (`401`), **but**: (1) `request_password_reset()` calls synchronous `send_mail(..., fail_silently=False)` only for active existing accounts, creating an SMTP latency / `500` error enumeration oracle in production; (2) existing access tokens still returned `200` on `GET /api/v1/me` after reset. | **Medium** | Send reset emails asynchronously (or catch/log SMTP exceptions without changing the HTTP response) and invalidate existing access tokens on password reset by checking JWT `iat` against `password_changed_at` / `token_valid_after`. |
| **6. Temporary passwords & password strength** | Created user via `POST /api/v1/users` and reset via `POST /api/v1/users/<id>/reset-password`; tested 7 endpoints while `must_change_password=True`; tested 4 weak passwords (7-char, 12-digit numeric, `"password1234"`, email-similar) on `/auth/password/change` and `/auth/password/reset/confirm`. | Temporary passwords are 16 chars generated with `secrets.choice` + `secrets.SystemRandom().shuffle` ([identity.py](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/apps/accounts/services/identity.py#L71-L89)), returned once in the admin JSON response (out-of-band delivery). `must_change_password=True` blocks `PATCH /api/v1/me`, `GET /api/v1/leave-requests`, `GET /api/v1/reports`, `GET /api/v1/notifications`, `GET /api/v1/attendance/me`, and `GET /api/v1/policy` with `403 password_change_required` (allowing `GET /api/v1/me`, `/auth/password/change`, `/auth/logout`). All 4 `AUTH_PASSWORD_VALIDATORS` (`min_length=10`, similarity, common, numeric) rejected weak passwords (`400 invalid_password`). | **OK** | Consider offering an email-based onboarding link instead of rendering temporary passwords in the admin DOM ([admin/users/page.tsx](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/frontend/app/admin/users/page.tsx#L326-L335)) if out-of-band sharing over chat/email is undesirable. |
| **7. Brute-force protection** | Inspected `DEFAULT_THROTTLE_RATES`, `NUM_PROXIES`, `CACHES`, and [throttles.py](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/apps/accounts/api/throttles.py); sent 12x `/auth/login`, 7x `/auth/password/reset/request`, 7x `/auth/password/reset/confirm`, 15x `/auth/refresh`, and 15x `/auth/password/change`. | `/auth/login` throttled at `10/min` (10x `401`, 2x `429`); `/auth/password/reset/request` & `/confirm` throttled at `5/min` (5x `200`/`400`, 2x `429`). **Gaps**: (1) `/auth/refresh` and `/auth/password/change` have **no rate limiting** (all 15 requests processed, zero `429`s); (2) throttling is **IP-only** (`AnonRateThrottle`) with **no per-account lockout/backoff**; (3) `FailOpenAnonRateThrottle` fails open if Redis is unreachable; (4) `TRUSTED_PROXY_COUNT=0` default collapses all clients behind a proxy into one IP bucket if left unconfigured. | **Medium** | Add rate limits to `/auth/refresh` and `/auth/password/change`; implement per-account failed-attempt lockout/exponential backoff (keyed by normalized email + IP); monitor fail-open throttle warnings; enforce `TRUSTED_PROXY_COUNT` behind reverse proxies. |
| **8. Object-level access: Employee A vs B (Read, Edit, Delete)** | Sent 25 requests as Employee A (`bikash.dev@pocomat.com`, ENG & OPS) targeting Employee B (`sita.product@pocomat.com`, PRD) records (profile, leave, leave proof PDF list/download/upload/delete, leave cancel, report read/edit/submit/review, attendance day/team/corrections, notifications, PRD members, OPS project, filter params). | 23 of 23 direct data read/edit/delete attempts blocked (`404`, `403`, or `200` with `count=0` / `has_B=False`). **Minor finding**: on `POST /api/v1/projects/<eng_proj>/members`, regular member Employee A received `403` for a valid `user_id` (`nischal`) vs `404` for a nonexistent UUID, leaking user UUID existence because `get_object_or_404(User, ...)` runs before `can_manage_project()`. | **Low** | Authorize `can_manage_project(request.user, project)` before resolving `target_user` in [ProjectMemberListCreateView.post()](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/apps/projects/api/views.py#L298-L310) and [ProjectMemberRemoveView.delete()](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/apps/projects/api/views.py#L344-L352). |
| **8. Object-level access: Manager outside own department** | Sent 23 requests as Manager Maya (manages ENG & PRD, NOT OPS) targeting Nischal (OPS) and OPS department, plus Sita's leave proof documents, plus Manager Rohan (ENG only) targeting Sita (PRD). | 22 of 23 blocked (`404`, `403`, or excluded from lists; leave documents correctly return `404` even for Maya's own PRD reportee Sita). **FAIL**: `POST /api/v1/projects/<eng_proj>/members` by Maya with `user_id=<nischal_id>` (OPS user outside Maya's departments) returned **`201 Created`** and returned Nischal's PII (`nischal.ops@pocomat.com`, `employee_id`, name) while adding them to the project. Any project lead has this same capability. | **Medium** | Scope `target_user` in `POST /api/v1/projects/<id>/members` for non-admins to `get_visible_user_ids(request.user)` (or require Admin approval for cross-department assignments). |
| **8. Object-level access: Non-admins on Admin endpoints & API docs** | Sent 45 requests as Employee A and Manager Maya to 22 admin endpoints (leave decide, attendance corrections/devices/mappings/unmapped/recompute, audit logs, settings GET/PATCH, user create/deactivate/activate/reset-password, departments, leave types/balances/allocate, holidays, `/api/v1/exports`, analytics), plus unauthenticated `GET /api/schema/`, `/api/docs/`, `/api/redoc/`. | All 45 non-admin calls to admin endpoints were denied (`403` or `404`; `/api/v1/exports` returns `404` because exports are client-side CSV in [exports/page.tsx](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/frontend/app/admin/exports/page.tsx) over scoped endpoints). **Issue**: `/api/schema/`, `/api/docs/`, and `/api/redoc/` all returned **`200`** unauthenticated ([urls.py](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/config/urls.py#L25-L47) sets `AllowAny`) even with `DEBUG=False`. | **Low** | Gate `/api/schema/`, `/api/docs/`, and `/api/redoc/` behind `if settings.DEBUG:` or require `IsAdminRole` in production. |
| **9. Production settings & committed credentials** | Inspected `base.py`, `production.py`, `development.py`, `wsgi.py`, `asgi.py`, `.env.example`, `.env`, `docker-compose.yml`, `backend-ci.yml`, `seed_dev_data.py`, `login/page.tsx`, `next.config.ts`; ran `git grep`; ran `manage.py check --deploy` and startup check with empty `COMPANY_EMAIL_DOMAIN`. | `check --deploy` **failed (exit 1)** with `mail.E001` (`console.EmailBackend` default in prod — drops emails and logs reset links to stdout) and `security.W004` (`SECURE_HSTS_SECONDS = 0`). `production.py:14-20` has a duplicated check crashing startup when `COMPANY_EMAIL_DOMAIN` is empty (incompatible with Gmail allowlist). `base.py:19` runs `load_dotenv()` unconditionally. `ALLOWED_HOSTS` (`localhost,127.0.0.1`), `CORS_ALLOWED_ORIGINS` (`localhost:3000` + `CORS_ALLOW_CREDENTIALS=True`), `CSRF_TRUSTED_ORIGINS=[]`, and `SECURE_PROXY_SSL_HEADER=None` have unsafe/missing prod defaults. Dev password `DevPassword!123` is committed in `seed_dev_data.py` and `login/page.tsx` (dev-guarded); `.env` and `db.sqlite3` are untracked/gitignored; no live prod secrets committed. | **High** | Enforce SMTP `EMAIL_BACKEND` in `production.py`; remove the `COMPANY_EMAIL_DOMAIN` crash and require explicit `email` on user creation when unset; skip `load_dotenv()` in prod and reject `django-insecure-` keys or `localhost` `ALLOWED_HOSTS`/`CORS`; configure `SECURE_HSTS_SECONDS`, `SECURE_PROXY_SSL_HEADER`, and `CSRF_TRUSTED_ORIGINS`; remove deprecated `SECURE_BROWSER_XSS_FILTER` and hardcoded `DevPassword!123` from `login/page.tsx`. |

---

## Check 8: Complete Object-Level Access Test Matrix

Seeded accounts used:
- **Admin:** `admin@pocomat.com` (`EMP-0001`)
- **Manager Maya (`mgrMaya`):** `maya.manager@pocomat.com` (`EMP-0002`, manages `ENG` and `PRD`, does **not** manage `OPS`)
- **Manager Rohan (`mgrRohan`):** `rohan.lead@pocomat.com` (`EMP-0003`, manages `ENG` only)
- **Employee A (`empA`):** `bikash.dev@pocomat.com` (`EMP-0004`, member of `ENG` and `OPS`)
- **Employee B (`empB`):** `sita.product@pocomat.com` (`EMP-0005`, member of `PRD`)
- **Employee C (`nischal`):** `nischal.ops@pocomat.com` (`EMP-0006`, member of `OPS`)

### 8A. Employee A Reading Employee B's Records

| Actor | Method | Path | Status | Result / Error Code |
| :--- | :--- | :--- | :--- | :--- |
| `empA` | `GET` | `/api/v1/users/<sita_id>` | `404` | `not_found` |
| `empA` | `GET` | `/api/v1/leave-requests/<b_leave_id>` | `404` | `not_found` |
| `empA` | `GET` | `/api/v1/leave-requests?user=<sita_id>` | `200` | `count=0` (scoped to `empA` only) |
| `empA` | `GET` | `/api/v1/leave-requests/team` | `403` | `permission_denied` |
| `empA` | `GET` | `/api/v1/leave-requests/<b_leave_id>/documents` | `404` | `not_found` |
| `empA` | `GET` | `/api/v1/leave-requests/<b_leave_id>/documents/<b_doc_id>/download` | `404` | `not_found` |
| `empA` | `GET` | `/api/v1/reports/<b_report_id>` | `404` | `not_found` |
| `empA` | `GET` | `/api/v1/reports?author=<sita_id>` | `200` | `count=0` (scoped to `empA` only) |
| `empA` | `GET` | `/api/v1/reports/team` | `403` | `permission_denied` |
| `empA` | `GET` | `/api/v1/attendance/days/<b_att_id>` | `404` | `not_found` |
| `empA` | `GET` | `/api/v1/attendance/team?user_id=<sita_id>` | `403` | `permission_denied` |
| `empA` | `GET` | `/api/v1/attendance/corrections` | `200` | `count=0` (`b_corr` excluded) |
| `empA` | `GET` | `/api/v1/notifications` | `200` | `has_B=False` (`b_notif` excluded) |
| `empA` | `POST` | `/api/v1/notifications/<b_notif_id>/read` | `404` | `not_found` |
| `empA` | `GET` | `/api/v1/departments/<prd_id>/members` | `403` | `permission_denied` |
| `empA` | `GET` | `/api/v1/projects/<ops_proj_id>` | `404` | `not_found` |

### 8B. Employee A Editing or Deleting Employee B's Records (and UUID Probe)

| Actor | Method | Path | Status | Result / Error Code |
| :--- | :--- | :--- | :--- | :--- |
| `empA` | `POST` | `/api/v1/leave-requests/<b_leave_id>/cancel` | `404` | `not_found` |
| `empA` | `POST` | `/api/v1/leave-requests/<b_leave_id>/documents` | `404` | `not_found` |
| `empA` | `DELETE` | `/api/v1/leave-requests/<b_leave_id>/documents/<b_doc_id>` | `404` | `not_found` |
| `empA` | `PATCH` | `/api/v1/reports/<b_report_id>` | `404` | `not_found` |
| `empA` | `POST` | `/api/v1/reports/<b_report_id>/submit` | `404` | `not_found` |
| `empA` | `POST` | `/api/v1/reports/<b_report_id>/review` | `404` | `not_found` |
| `empA` | `PATCH` | `/api/v1/users/<sita_id>` | `403` | `permission_denied` |
| `empA` | `POST` | `/api/v1/projects/<eng_proj_id>/members` (`user_id=<nischal_id>`) | `403` | `permission_denied` (valid UUID confirmed) |
| `empA` | `POST` | `/api/v1/projects/<eng_proj_id>/members` (`user_id=0000...0099`) | `404` | `not_found` (distinguishable from valid UUID) |

### 8C. Manager Accessing Users/Departments Outside Own Department (and Leave Docs)

| Actor | Method | Path | Status | Result / Error Code |
| :--- | :--- | :--- | :--- | :--- |
| `mgrMaya` | `GET` | `/api/v1/users/<nischal_id>` | `404` | `not_found` |
| `mgrMaya` | `GET` | `/api/v1/users` | `200` | `has_nischal=False` |
| `mgrMaya` | `GET` | `/api/v1/departments/<ops_id>/members` | `403` | `permission_denied` |
| `mgrMaya` | `GET` | `/api/v1/leave-requests/<n_leave_id>` | `404` | `not_found` |
| `mgrMaya` | `GET` | `/api/v1/leave-requests/team` | `200` | `has_nischal=False` |
| `mgrMaya` | `GET` | `/api/v1/leave-requests/<b_leave_id>/documents` | `404` | `not_found` (managers blocked from proof docs) |
| `mgrMaya` | `GET` | `/api/v1/leave-requests/<b_leave_id>/documents/<b_doc_id>/download` | `404` | `not_found` |
| `mgrMaya` | `GET` | `/api/v1/reports/<n_report_id>` | `404` | `not_found` |
| `mgrMaya` | `POST` | `/api/v1/reports/<n_report_id>/review` | `404` | `not_found` |
| `mgrMaya` | `GET` | `/api/v1/attendance/days/<n_att_id>` | `404` | `not_found` |
| `mgrMaya` | `GET` | `/api/v1/attendance/team?user_id=<nischal_id>` | `404` | `not_found` |
| `mgrMaya` | `GET` | `/api/v1/attendance/team?department_id=<ops_id>` | `403` | `permission_denied` |
| `mgrMaya` | `GET` | `/api/v1/analytics/overview?department_id=<ops_id>` | `403` | `permission_denied` |
| `mgrMaya` | `GET` | `/api/v1/analytics/leave?department_id=<ops_id>` | `403` | `permission_denied` |
| `mgrMaya` | `GET` | `/api/v1/analytics/reports?department_id=<ops_id>` | `403` | `permission_denied` |
| `mgrMaya` | `GET` | `/api/v1/analytics/departments?department_id=<ops_id>` | `403` | `permission_denied` |
| `mgrMaya` | `GET` | `/api/v1/projects/<ops_proj_id>` | `404` | `not_found` |
| `mgrMaya` | `POST` | `/api/v1/projects` (`department_id=<ops_id>`) | `403` | `permission_denied` |
| `mgrMaya` | `POST` | `/api/v1/projects/<eng_proj_id>/members` (`user_id=<nischal_id>`) | **`201`** | **FAIL:** Added out-of-dept OPS user & returned `nischal.ops@pocomat.com` |
| `mgrRohan` | `GET` | `/api/v1/users/<sita_id>` | `404` | `not_found` |
| `mgrRohan` | `GET` | `/api/v1/leave-requests/<b_leave_id>` | `404` | `not_found` |
| `mgrRohan` | `GET` | `/api/v1/reports/<b_report_id>` | `404` | `not_found` |
| `mgrRohan` | `GET` | `/api/v1/attendance/days/<b_att_id>` | `404` | `not_found` |

### 8D. Non-Admins Calling Admin Endpoints

| Endpoint | `empA` Status | `mgrMaya` Status | Notes |
| :--- | :--- | :--- | :--- |
| `POST /api/v1/leave-requests/<b_leave_id>/decide` | `404` (`not_found`) | `403` (`cannot_decide_leave_request`) | Blocked for both |
| `POST /api/v1/attendance/corrections` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `GET /api/v1/attendance/devices` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `POST /api/v1/attendance/devices` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `GET /api/v1/attendance/device-mappings` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `GET /api/v1/attendance/unmapped-punches` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `POST /api/v1/attendance/recompute` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `GET /api/v1/audit-logs` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `GET /api/v1/settings` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `PATCH /api/v1/settings` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `POST /api/v1/users` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `POST /api/v1/users/<sita_id>/deactivate` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `POST /api/v1/users/<sita_id>/activate` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `POST /api/v1/users/<sita_id>/reset-password` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `POST /api/v1/departments` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `POST /api/v1/departments/<eng_id>/archive` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `POST /api/v1/departments/<eng_id>/members` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `POST /api/v1/leave-types` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `GET /api/v1/leave-balances` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `POST /api/v1/leave-balances/allocate` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `POST /api/v1/holidays` | `403` (`permission_denied`) | `403` (`permission_denied`) | Blocked |
| `GET /api/v1/exports` | `404` | `404` | No backend export endpoint (client-side CSV over scoped APIs) |
| `GET /api/v1/analytics/overview` | `403` (`permission_denied`) | N/A (allowed scoped) | Employee blocked |

### 8E & 8F. Unauthenticated Schema Endpoints & Django Admin

| Actor | Method | Path | Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Unauthenticated | `GET` | `/api/schema/` | `200` | Public OpenAPI schema even when `DEBUG=False` |
| Unauthenticated | `GET` | `/api/docs/` | `200` | Public Swagger UI even when `DEBUG=False` |
| Unauthenticated | `GET` | `/api/redoc/` | `200` | Public ReDoc UI even when `DEBUG=False` |
| `empA` (`is_staff=False`) | `GET` | `/admin/` (after `client.login`) | `302` | Denied (redirected to `/admin/login/`) |
| HR Admin (`is_staff=False`) | `GET` | `/admin/` (after `client.login`) | `302` | Denied (only `is_staff=True` allowed) |
| Seeded Admin (`is_staff=True`) | `GET` | `/admin/` (after `client.login`) | `200` | Allowed |

---

## Top 5 Issues (Ordered by Risk)

1. **[High] Production Deployment & Configuration Hazards**
   - `manage.py check --deploy` fails (`mail.E001`, `security.W004`): `MAILERS` defaults to `console.EmailBackend` in production unless `EMAIL_BACKEND` is explicitly overridden, dropping password-reset emails and writing reset tokens to server stdout/logs.
   - [production.py](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/config/settings/production.py#L14-L20) has a duplicated `COMPANY_EMAIL_DOMAIN` check that crashes startup when empty—directly conflicting with the invite-only Gmail setup (and setting `gmail.com` would synthesize fake `@gmail.com` addresses if `email` is omitted on user creation).
   - [base.py](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/backend/config/settings/base.py#L19) calls `load_dotenv(BASE_DIR / ".env")` unconditionally, allowing an accidentally deployed `.env` to satisfy `os.environ["SECRET_KEY"]` with an insecure dev key; `ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS` (with `CORS_ALLOW_CREDENTIALS=True`) default to `localhost`; `SECURE_HSTS_SECONDS` is `0`; `CSRF_TRUSTED_ORIGINS` is `[]`; `SECURE_PROXY_SSL_HEADER` is `None`.

2. **[Medium] Client Token Storage in `localStorage` & Post-Logout / Post-Reset Access Token Validity**
   - [auth.ts](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/frontend/lib/auth.ts#L20-L41) stores both the access token and the 7-day refresh token in `localStorage` (`pocomat_auth`), and [next.config.ts](file:///c:/Users/Aditya/Desktop/Pocomat%20HRMS/HRMS/frontend/next.config.ts) defines no Content-Security-Policy, making any XSS vulnerability capable of exfiltrating 7-day sessions.
   - Access tokens remain valid for up to 15 minutes after `POST /api/v1/auth/logout`, `POST /api/v1/auth/password/reset/confirm`, and `PATCH /api/v1/users/<id>` (email change). Additionally, `POST /api/v1/auth/logout` accepts and blacklists another user's refresh token (`204`) without verifying ownership.

3. **[Medium] Account Enumeration Timing Oracles on Login and Password Reset**
   - On `POST /api/v1/auth/login`, nonexistent emails return in ~1.58 ms while existing emails with a wrong password take ~42.27 ms (~27x slower due to Argon2 hashing in `user.check_password()`), allowing attackers to enumerate registered Gmail accounts.
   - On `POST /api/v1/auth/password/reset/request`, synchronous `send_mail(..., fail_silently=False)` runs only for active existing accounts, exposing both an SMTP network-latency oracle and a `500` error oracle if SMTP fails.

4. **[Medium] Incomplete Brute-Force Protection**
   - `POST /api/v1/auth/refresh` and `POST /api/v1/auth/password/change` have no throttling (`15/15` unthrottled requests succeeded).
   - Login and password-reset throttling (`10/min` and `5/min`) is strictly IP-based (`AnonRateThrottle`) with no per-account lockout or progressive backoff, fails open on cache errors (`FailOpenAnonRateThrottle`), and relies on `TRUSTED_PROXY_COUNT=0` by default (which collapses all clients into one IP bucket if deployed behind a reverse proxy without updating it).

5. **[Medium] Cross-Department Project Member Addition & PII Disclosure**
   - `POST /api/v1/projects/<id>/members` allows a department manager (or any project lead) to pass any arbitrary `user_id` outside their managed departments, forcibly add that user to the project (`201 Created`), and read back their `email`, `employee_id`, and profile name.
   - Combined with `get_object_or_404(User, ...)` running before `can_manage_project()`, regular project members can also probe UUID existence (`403` vs `404`), and unauthenticated users can read the full API schema at `/api/schema/` and `/api/docs/` even when `DEBUG=False`.

---

## What Could Not Be Verified (and Why)

1. **Live PostgreSQL Database (`127.0.0.1:5433`):** Outbound/local TCP socket connections are blocked by the execution sandbox (`Permission denied 0x0000271D/10013`). Dynamic tests ran against an isolated SQLite `:memory:` database using the repository's migrations and `seed_dev_data`, so live PostgreSQL data, PostgreSQL-specific index behavior, and `select_for_update()` row-locking concurrency were not tested against a running Postgres instance.
2. **Live Redis Cache & Multi-Worker Throttling:** Redis (`redis://127.0.0.1:6379/1`) was unreachable in the sandbox; rate-limiting checks executed against single-process `LocMemCache`. Multi-worker throttle synchronization and Redis outage fail-open behavior were verified by code inspection only.
3. **Live SMTP Delivery & Timing:** Password reset emails were verified using Django's `locmem.EmailBackend`. Production SMTP latency and failure modes were identified from code inspection of `request_password_reset()` and `MAILERS` configuration.
4. **Live Next.js Runtime, TLS Termination & Reverse-Proxy Headers:** The Next.js frontend server and reverse proxy were not launched; frontend routes, `localStorage` session handling, and HTTP security/CORS/proxy headers were verified via static inspection and `manage.py check --deploy`.
