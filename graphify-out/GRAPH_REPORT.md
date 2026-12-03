# Graph Report - HRMS  (2026-12-02)

## Corpus Check
- 494 files · ~176,834 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 3, .lock 2, .ico 2)

## Summary
- 3511 nodes · 9698 edges · 198 communities (113 shown, 85 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 847 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `94e8bc08`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ErrorState
- django_db
- AnalyticsDashboard.tsx
- create_user
- Button
- employee/projects/[id]/page.tsx
- admin/daily-reports/AdminReportsClient.tsx
- attendance/api/serializers.py
- UserTable.tsx
- requests/[id]/page.tsx
- leave_request/api/serializers.py
- recompute_attendance
- reports/api/views.py
- ProfileClient.tsx
- business_today
- react
- projectService.ts
- users/page.tsx
- PasswordChangeNotRequired
- leaveService.ts
- performanceService.ts
- Pocomat HRMS Frontend
- get_client_ip
- EmptyState
- goalService.ts
- getErrorMessage
- daily-report/DailyReportsClient.tsx
- api.ts
- dailyReportService.ts
- env
- leave_request/api/views.py
- EmployeeShell.tsx
- notifications.py
- send_missing_report_reminders
- test_reports.py
- projectMockApi.ts
- analytics/api/serializers.py
- django_apps
- projects/api/views.py
- AppShell.tsx
- LeaveRequestSerializer
- balances.py
- settings/base.py
- documents.py
- proposalService.ts
- ValidationAppError
- departmentService.ts
- auth.py
- analytics.py
- PermissionDeniedAppError
- test_core.py
- Phase 5: Backend API Requirements
- record_audit
- .patch
- lib/auth.ts
- Architecture & Design Decisions (Phase 1)
- get_managed_department_ids
- create_report
- DepartmentForm.tsx
- attendanceService.ts
- components.json
- request.py
- userService.ts
- users.py
- leave_request/services/dates.py
- postgres
- Department
- compilerOptions
- compute_expected_and_submitted
- UserSerializer
- UUIDTimestampedModel
- projects/services/scope.py
- create_account
- AuditLogImmutableError
- submit_leave_request
- NotificationsBell.tsx
- dependencies
- FailOpenAnonRateThrottle
- accounts/api/serializers.py
- ProjectMemberListCreateView
- accounts/api/views.py
- leave_request/admin.py
- LeaveDocumentsStorage
- get_visible_leave_requests_queryset
- templates.py
- members/page.tsx
- devDependencies
- conftest.py
- extend_schema
- RawPunch
- LeaveRequestAllocation
- API Conventions
- Pocomat HRMS Backend (Phase 1: Foundation)
- settingsService.ts
- attendance/admin.py
- .handle
- IsDepartmentManagerOrAdmin
- add_member
- Department
- create_project
- DepartmentListClient.tsx
- auditService.ts
- AttendanceCorrection
- LeaveType
- MyProjectSerializer
- ProjectMember
- package.json
- projectSchema.ts
- User
- LeaveDecision
- DailyReport
- AuditLogAdmin
- django_contrib
- app/layout.tsx
- LogoutView
- UserManager
- Command
- [memberId]/page.tsx
- eslint.config.mjs
- accounts/admin.py
- ActiveUserJWTAuthenticationScheme
- StandardPageNumberPagination
- organization/admin.py
- EmployeeProfile
- reports/admin.py
- scripts
- UserFilter
- LoginView
- projects/admin.py
- GoalProgressBar.tsx
- use-toast.ts
- daily-reports/layout.tsx
- next.config.ts
- AGENTS.md
- @types/node@^20
- @types/react@^19
- postcss.config.mjs
- hrms-backend

## God Nodes (most connected - your core abstractions)
1. `getErrorMessage()` - 135 edges
2. `react` - 133 edges
3. `Button()` - 116 edges
4. `ErrorState()` - 93 edges
5. `lucide-react` - 91 edges
6. `Card()` - 85 edges
7. `create_user()` - 80 edges
8. `PasswordChangeNotRequired` - 74 edges
9. `isMockMode()` - 63 edges
10. `useAsync()` - 62 edges

## Surprising Connections (you probably didn't know these)
- `Rate Limiting & Reverse Proxy Client IP` --references--> `get_client_ip()`  [INFERRED]
  backend/docs/api-conventions.md → backend/apps/core/api/utils.py
- `14. Company Policy Alignment (Attendance, Leave, and Daily Reports)` --references--> `business_today()`  [INFERRED]
  backend/docs/decisions.md → backend/apps/core/services/dates.py
- `16. Leave Proof Documents, Category Deadlines, and Private Storage` --references--> `LeaveDocumentsStorage`  [INFERRED]
  backend/docs/decisions.md → backend/apps/leave_request/models/request.py
- `5. Immediate Deactivation via Per-Request `is_active` Check` --references--> `ActiveUserJWTAuthentication`  [INFERRED]
  backend/docs/decisions.md → backend/apps/accounts/api/authentication.py
- `12. Production Throttle Cache: Redis Over `DatabaseCache` (Fail-Open on Outage)` --references--> `FailOpenAnonRateThrottle`  [INFERRED]
  backend/docs/decisions.md → backend/apps/accounts/api/throttles.py

## Import Cycles
- None detected.

## Communities (198 total, 85 thin omitted)

### Community 0 - "ErrorState"
Cohesion: 0.06
Nodes (67): AdminAttendancePage(), handleCreateDevice(), handleCreateMapping(), handleRecompute(), handleSaveCorrection(), formatTime(), formatWorked(), STATUS_BADGE (+59 more)

### Community 1 - "django_db"
Cohesion: 0.05
Nodes (22): Migration, UserRole, Migration, AttendanceStatus, PunchSource, RawPunchManager, Migration, Migration (+14 more)

### Community 2 - "AnalyticsDashboard.tsx"
Cohesion: 0.06
Nodes (63): AdminDashboardPage(), AnalyticsPage(), DepartmentAnalyticsTable(), Props, ProjectStatusChart(), Props, AnalyticsDashboard(), AnalyticsDashboardProps (+55 more)

### Community 3 - "create_user"
Cohesion: 0.07
Nodes (17): TestAdminAccountActions, TestAnalyticsAccessAndValidation, TestAnalyticsExpectedReportsAndAggregates, _next_weekday(), TestNotificationAPIAndPruning, TestNotificationHooks, TestDepartmentsAndMemberships, TestRoleScoping (+9 more)

### Community 4 - "Button"
Cohesion: 0.13
Nodes (44): AdminProposalsPage(), defaultFilters, SettingsPage(), DailyReportFilters(), FilterFields(), Props, DailyReportForm(), handleSubmit() (+36 more)

### Community 5 - "employee/projects/[id]/page.tsx"
Cohesion: 0.09
Nodes (44): AVATAR_COLORS, AdminProjectDetailsPage(), ProjectDetailsContent(), ProjectDetailsWrapper(), defaultFilters, EmployeeProjectDetailsPage(), ProjectDetailsContent(), ProjectDetailsWrapper() (+36 more)

### Community 7 - "admin/daily-reports/AdminReportsClient.tsx"
Cohesion: 0.05
Nodes (40): AdminReportsClient(), avatarBg(), bodyFromContent(), CalendarView(), DeptBadge(), fmtDateTime(), initials(), ReportDetailPanel() (+32 more)

### Community 8 - "attendance/api/serializers.py"
Cohesion: 0.05
Nodes (37): AttendanceCorrectionFilter, Meta, AttendanceDayFilter, Meta, DeviceFilter, Meta, DeviceUserMappingFilter, Meta (+29 more)

### Community 9 - "UserTable.tsx"
Cohesion: 0.06
Nodes (37): AuditPage(), Avatar(), AvatarFallback(), DropdownMenu(), DropdownMenuContent(), DropdownMenuItem(), DropdownMenuSeparator(), DropdownMenuSubContent() (+29 more)

### Community 10 - "requests/[id]/page.tsx"
Cohesion: 0.11
Nodes (45): AdminLeavePage(), AdminRequestDetailContent(), AdminRequestDetailPage(), AdminRequestDetailPageProps, BackButton(), Field(), formatDateTime(), LeaveDetailContent() (+37 more)

### Community 11 - "leave_request/api/serializers.py"
Cohesion: 0.07
Nodes (23): LeaveBalanceBulkAllocateRequestSerializer, LeaveBalanceBulkAllocateResponseSerializer, LeaveBalanceCreateRequestSerializer, LeaveBalanceSerializer, Meta, LeaveBalanceUpdateRequestSerializer, LeaveDecisionSerializer, Meta (+15 more)

### Community 12 - "recompute_attendance"
Cohesion: 0.06
Nodes (14): Command, Command, _in_interval(), ingest_punches(), _collapse_debounced_punches(), _evaluate_punched_day(), _in_interval(), recompute_attendance() (+6 more)

### Community 13 - "reports/api/views.py"
Cohesion: 0.07
Nodes (22): DailyReportFilter, Meta, DailyReportCreateRequestSerializer, DailyReportSerializer, Meta, DailyReportUpdateRequestSerializer, ReportProjectSummarySerializer, ReportReviewCreateRequestSerializer (+14 more)

### Community 14 - "ProfileClient.tsx"
Cohesion: 0.09
Nodes (39): AdminEditProfilePage(), AdminProfilePage(), EmployeeDashboardPage(), EmployeeEditProfilePage(), EmployeeProfilePage(), EditProfileClient(), handleSave(), FormField() (+31 more)

### Community 15 - "business_today"
Cohesion: 0.09
Nodes (12): business_today(), format_month(), _future_same_month_monday(), _next_weekday(), TestApprovalScopeSelfApprovalAndAdminEndpoints, TestLeaveBalancesReservationOverlapAndCancel, TestLeaveDayCountingAndValidation, TestLeaveProofDocumentsStorageRulesAndPrivacy (+4 more)

### Community 16 - "react"
Cohesion: 0.10
Nodes (33): AdminCalendarPage(), fetchApprovedRequests(), AdminRequestsContent(), AdminRequestsPage(), EmployeeCalendarPage(), fetchMyCalendarRequests(), LeaveHistoryContent(), LeaveHistoryPage() (+25 more)

### Community 17 - "projectService.ts"
Cohesion: 0.09
Nodes (42): EmployeeProjectsPage(), ProjectsContent(), STATUSES, ProjectCard(), ProjectCardProps, Props, ProjectMemberBadgeProps, ProjectStatusBadgeProps (+34 more)

### Community 18 - "users/page.tsx"
Cohesion: 0.08
Nodes (44): EmployeeDirectoryPage(), handleActivate(), handleDeactivate(), EmployeeRow(), fetchAllDepartments(), fetchAllUsers(), StatCard(), AddEmployeeModal() (+36 more)

### Community 19 - "PasswordChangeNotRequired"
Cohesion: 0.05
Nodes (22): PasswordChangeNotRequired, PasswordChangeRequiredException, has_role(), has_permission(), IsAdminRole, HolidayFilter, Meta, LeaveTypeFilter (+14 more)

### Community 20 - "leaveService.ts"
Cohesion: 0.07
Nodes (41): COLLEAGUE, decide(), delay(), findRequest(), load(), ME, mockBalances, mockHolidays (+33 more)

### Community 21 - "performanceService.ts"
Cohesion: 0.08
Nodes (26): Props, Props, Props, mockCycles, mockReviews, mockTemplate, performanceMockApi, performanceService (+18 more)

### Community 22 - "Pocomat HRMS Frontend"
Cohesion: 0.04
Nodes (46): 📚 Additional Resources, Admin Routes, 🔗 API Integration, API Integration, 🔐 Authentication & Authorization, Backend Integration, Build Errors, Build for Production (+38 more)

### Community 23 - "get_client_ip"
Cohesion: 0.08
Nodes (18): get_client_ip(), DepartmentMembershipFilter, Meta, DepartmentArchiveRequestSerializer, DepartmentCreateRequestSerializer, DepartmentMembershipSerializer, Meta, DepartmentSerializer (+10 more)

### Community 24 - "EmptyState"
Cohesion: 0.12
Nodes (33): EmployeeTaskDetailsPage(), TaskDetailsContent(), TaskDetailsWrapper(), EmployeeTasksPage(), TasksContent(), ProjectProgress(), ProjectProgressProps, EmptyState() (+25 more)

### Community 25 - "goalService.ts"
Cohesion: 0.08
Nodes (25): Props, GoalStatusBadge(), Props, statusConfig, useGoalById(), useMyGoals(), goalMockApi, mockGoals (+17 more)

### Community 26 - "getErrorMessage"
Cohesion: 0.06
Nodes (41): AdminDepartmentDetailPage(), handleAddMember(), handleArchive(), handleRemoveMember(), handleToggleManager(), avatarColor(), initials(), runExport() (+33 more)

### Community 27 - "daily-report/DailyReportsClient.tsx"
Cohesion: 0.08
Nodes (28): TeamReportsPage(), DailyReportHeader(), DailyReportHeaderProps, DailyReportsClient(), handleCreate(), handleReview(), handleSubmit(), handleUpdate() (+20 more)

### Community 28 - "api.ts"
Cohesion: 0.11
Nodes (36): ChangePasswordPage(), handleLogout(), handleSubmit(), LoginPage(), handleForgotSubmit(), handleSubmit(), mockLogin(), AppShell() (+28 more)

### Community 29 - "dailyReportService.ts"
Cohesion: 0.08
Nodes (32): Props, Props, at(), day(), getMockReports(), makeReport(), mockAdmin, mockColleague (+24 more)

### Community 30 - "env"
Cohesion: 0.06
Nodes (38): defaults, env, runs-on, services, steps, timeout-minutes, concurrency, cancel-in-progress (+30 more)

### Community 32 - "EmployeeShell.tsx"
Cohesion: 0.10
Nodes (24): AdminDailyReportsPage(), AdminLayout(), EmployeeDailyReportsPage(), EmployeeLayout(), EmployeeLeaveLayoutProps, PLACEHOLDER_USER, HomePage(), Props (+16 more)

### Community 33 - "notifications.py"
Cohesion: 0.08
Nodes (17): NotificationFilter, Meta, NotificationSerializer, Meta, ReadAllResponseSerializer, UnreadCountResponseSerializer, NotificationListView, NotificationMarkReadView (+9 more)

### Community 34 - "send_missing_report_reminders"
Cohesion: 0.07
Nodes (11): business_timezone(), Command, ReportReminderLog, Meta, build_report_reminder_email(), parse_reminder_time(), _recipient_greeting(), ReportReminderSummary (+3 more)

### Community 35 - "test_reports.py"
Cohesion: 0.08
Nodes (8): TestDeactivationAndTokens, TestFirstLoginFlow, TestPasswordResetFlow, TestSelfProfileUpdate, SelectiveFailingLocmemBackend, TestDailyReportsRulesAndLifecycle, TestMissingReportReminders, TestReviewerResolutionAndTeamQueue

### Community 36 - "projectMockApi.ts"
Cohesion: 0.09
Nodes (23): delay(), engDept, filterMembers(), filterProjects(), loadMembers(), loadProjects(), mockAdmin, mockColleague (+15 more)

### Community 37 - "analytics/api/serializers.py"
Cohesion: 0.10
Nodes (21): DailySubmissionRateRowSerializer, DepartmentAnalyticsRowSerializer, DepartmentsAnalyticsResponseSerializer, LeaveAnalyticsResponseSerializer, LeaveByMonthRowSerializer, LeaveByTypeRowSerializer, MissingReportDepartmentSerializer, MissingReportPersonRowSerializer (+13 more)

### Community 38 - "django_apps"
Cohesion: 0.07
Nodes (9): AccountsConfig, AnalyticsConfig, AttendanceConfig, CoreConfig, LeaveRequestConfig, NotificationsConfig, OrganizationConfig, ProjectsConfig (+1 more)

### Community 39 - "projects/api/views.py"
Cohesion: 0.11
Nodes (12): ProjectFilter, Meta, ProjectCreateRequestSerializer, ProjectDepartmentSummarySerializer, ProjectSerializer, Meta, ProjectUpdateRequestSerializer, ProjectUserSummarySerializer (+4 more)

### Community 40 - "AppShell.tsx"
Cohesion: 0.13
Nodes (21): MetricCard(), Props, DetailRow(), EmployeeDetail(), handleResetPassword(), formatDate(), getInitials(), Props (+13 more)

### Community 41 - "LeaveRequestSerializer"
Cohesion: 0.11
Nodes (11): LeaveRequestFilter, Meta, LeaveRequestCancelRequestSerializer, LeaveRequestCreateRequestSerializer, LeaveRequestSerializer, Meta, LeaveRequestCancelView, LeaveRequestDetailView (+3 more)

### Community 42 - "balances.py"
Cohesion: 0.17
Nodes (11): adjust_leave_balance(), annotate_balances_with_pending(), bulk_allocate_balances(), create_leave_balance(), ensure_monthly_balances(), ensure_user_monthly_balances_for_active_types(), get_balance_pending_days(), _get_configured_accrual_start_month() (+3 more)

### Community 44 - "documents.py"
Cohesion: 0.14
Nodes (9): can_access_leave_documents(), delete_leave_document(), detect_document_content_type(), get_leave_document_for_download(), is_proof_upload_window_open(), list_leave_documents(), _read_and_validate_uploaded_file(), sanitize_original_filename() (+1 more)

### Community 45 - "proposalService.ts"
Cohesion: 0.13
Nodes (18): Props, Props, useProposal(), getMockProposals(), mockAdmin, mockColleague, mockEmployeeUser, mockProposals (+10 more)

### Community 46 - "ValidationAppError"
Cohesion: 0.14
Nodes (12): Device, Meta, create_device(), create_device_mapping(), update_device(), update_device_mapping(), _validate_timezone(), ConflictAppError (+4 more)

### Community 47 - "departmentService.ts"
Cohesion: 0.14
Nodes (18): UseAllDepartmentsResult, UseMyDepartmentResult, mockDepartments, mockDepartmentsPage, mockMemberships, mockMembershipsPage, AddMemberPayload, ArchiveDepartmentPayload (+10 more)

### Community 48 - "auth.py"
Cohesion: 0.12
Nodes (6): blacklist_user_refresh_tokens(), change_password(), confirm_password_reset(), issue_token_pair(), login_user(), refresh_tokens()

### Community 49 - "analytics.py"
Cohesion: 0.20
Nodes (16): _display_name(), get_departments_analytics(), get_leave_analytics(), get_missing_reports_analytics(), get_overview_analytics(), get_projects_analytics(), get_reports_analytics(), _scoped_leave_requests() (+8 more)

### Community 50 - "PermissionDeniedAppError"
Cohesion: 0.13
Nodes (11): ApplicationError, AuthenticationAppError, custom_exception_handler(), _extract_error_code(), _extract_message_and_details(), NotFoundAppError, PermissionDeniedAppError, render_project_member_added() (+3 more)

### Community 51 - "test_core.py"
Cohesion: 0.11
Nodes (9): PolicySetting, Meta, get_policy_value(), set_policy_value(), TestAuditLog, TestCoreEndpoints, TestFoundationBasics, TestPolicySetting (+1 more)

### Community 52 - "Phase 5: Backend API Requirements"
Cohesion: 0.08
Nodes (24): 1. Performance Review APIs, 2. Goal Management APIs, 3. Additional Features for Future Phases, 4. Permissions & Access Control, 5. Implementation Priority, Admin Endpoints, Admin Endpoints, Employee Endpoints (+16 more)

### Community 53 - "record_audit"
Cohesion: 0.11
Nodes (5): create_correction(), record_audit(), archive_department(), create_department(), update_department()

### Community 54 - ".patch"
Cohesion: 0.10
Nodes (14): AuditLogFilter, Meta, AuditActorSummarySerializer, AuditLogSerializer, Meta, GeneralSettingsSerializer, LeavePolicySettingsSerializer, NotificationPolicySettingsSerializer (+6 more)

### Community 55 - "lib/auth.ts"
Cohesion: 0.20
Nodes (18): DailyReportsRedirectPage(), EditProfileRedirectPage(), ProfilePage(), MockUserSwitcher(), AUTH_KEY, AuthUser, getCurrentMockUserKey(), getSessionUser() (+10 more)

### Community 56 - "Architecture & Design Decisions (Phase 1)"
Cohesion: 0.09
Nodes (15): ActiveUserJWTAuthentication, 10. Django 6.1 `MAILERS` Configuration, 11. Active Departments Are Globally Readable; Members Are Strictly Scoped, 13. Daily Attendance Recompute Schedule, 14. Company Policy Alignment (Attendance, Leave, and Daily Reports), 16. Leave Proof Documents, Category Deadlines, and Private Storage, 1. Built Inside Existing `HRMS/backend/` Monorepo, 3. Manager Is Derived From Membership, Not a Role (+7 more)

### Community 57 - "get_managed_department_ids"
Cohesion: 0.15
Nodes (7): get_team_attendance_days_queryset(), get_visible_attendance_days_queryset(), get_visible_corrections_queryset(), can_manage_user(), get_managed_department_ids(), get_visible_user_ids(), 2. Clean Service Layer & Cross-App Boundaries

### Community 58 - "create_report"
Cohesion: 0.17
Nodes (9): compute_review_status(), create_report(), _ensure_report_editable(), get_latest_review(), review_report(), submit_report(), update_report(), _validate_project_membership() (+1 more)

### Community 59 - "DepartmentForm.tsx"
Cohesion: 0.13
Nodes (13): CreateDepartmentPage(), EditDepartmentPage(), DepartmentForm(), handleSubmit(), addMemberDefaults, AddMemberFormValues, closeMembershipDefaults, CloseMembershipFormValues (+5 more)

### Community 60 - "attendanceService.ts"
Cohesion: 0.15
Nodes (17): EmployeeDashboardClient(), greeting(), LeaveDonut(), Props, Segment, timeAgo(), LeaveBalanceCardProps, AttendanceCorrection (+9 more)

### Community 61 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 62 - "request.py"
Cohesion: 0.10
Nodes (7): leave_document_upload_to(), LeaveDecisionChoice, LeaveDocument, Meta, LeaveDocumentImmutableError, LeaveReasonCategory, LeaveRequestStatus

### Community 63 - "userService.ts"
Cohesion: 0.16
Nodes (16): Props, Props, Props, useUser(), useUsers(), userService, AdminResetPasswordResponse, CreateUserPayload (+8 more)

### Community 64 - "users.py"
Cohesion: 0.17
Nodes (6): activate_user(), admin_reset_password(), deactivate_user(), _ensure_not_last_active_admin(), update_own_profile(), update_user()

### Community 65 - "leave_request/services/dates.py"
Cohesion: 0.15
Nodes (8): LeaveBalanceFilter, Meta, Command, calculate_working_days(), get_working_dates(), month_start(), parse_month_param(), split_working_days_by_month()

### Community 67 - "postgres"
Cohesion: 0.11
Nodes (18): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, container_name (+10 more)

### Community 68 - "Department"
Cohesion: 0.18
Nodes (12): AdminDepartmentClient(), handleArchive(), AdminDepartmentPage(), Props, DepartmentStatsCards(), Props, AVATAR_COLORS, avatarColor() (+4 more)

### Community 69 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 70 - "compute_expected_and_submitted"
Cohesion: 0.16
Nodes (8): compute_expected_and_submitted(), _display_name(), ExpectedReportsResult, get_expected_report_users_for_date(), get_full_day_leave_dates_by_user(), get_report_expected_roles(), _in_interval(), get_employment_window()

### Community 71 - "UserSerializer"
Cohesion: 0.21
Nodes (9): ActionReasonSerializer, AdminResetPasswordResponseSerializer, MeUpdateRequestSerializer, UserSerializer, Meta, MeView, UserActivateView, UserAdminResetPasswordView (+1 more)

### Community 72 - "UUIDTimestampedModel"
Cohesion: 0.12
Nodes (8): AttendanceDay, Meta, DeviceUserMapping, Meta, UUIDTimestampedModel, Meta, Holiday, Meta

### Community 73 - "projects/services/scope.py"
Cohesion: 0.20
Nodes (6): can_archive_project(), can_create_project(), can_manage_project(), get_visible_projects_queryset(), is_active_project_member(), is_project_lead()

### Community 74 - "create_account"
Cohesion: 0.16
Nodes (6): default_employee_id_generator(), generate_employee_id(), generate_temporary_password(), _slug_part(), suggest_company_email(), create_account()

### Community 75 - "AuditLogImmutableError"
Cohesion: 0.16
Nodes (5): AuditLog, Meta, AuditLogImmutableError, AuditLogManager, AuditLogQuerySet

### Community 76 - "submit_leave_request"
Cohesion: 0.17
Nodes (5): get_proof_required_categories(), is_proof_required(), cancel_leave_request(), decide_leave_request(), submit_leave_request()

### Community 77 - "NotificationsBell.tsx"
Cohesion: 0.24
Nodes (11): formatRelative(), NotificationsBell(), handleItemClick(), resolveNotificationRoute(), Popover(), PopoverContent(), PopoverPortal(), PopoverTrigger() (+3 more)

### Community 78 - "dependencies"
Cohesion: 0.12
Nodes (16): dependencies, @base-ui/react@^1.9.0, class-variance-authority@^0.7.1, cn@^0.5.2, date-fns@^4.4.0, lucide-react@^1.79.0, next@16.4.6, react@19.3.0 (+8 more)

### Community 79 - "FailOpenAnonRateThrottle"
Cohesion: 0.15
Nodes (5): FailOpenAnonRateThrottle, LoginRateThrottle, PasswordResetRateThrottle, TestRateLimiting, 12. Production Throttle Cache: Redis Over `DatabaseCache` (Fail-Open on Outage)

### Community 80 - "accounts/api/serializers.py"
Cohesion: 0.19
Nodes (8): ActiveDepartmentMembershipSummarySerializer, EmployeeProfileSummarySerializer, PasswordResetConfirmSerializer, PasswordResetRequestResponseSerializer, PasswordResetRequestSerializer, PasswordResetConfirmView, PasswordResetRequestView, request_password_reset()

### Community 81 - "ProjectMemberListCreateView"
Cohesion: 0.20
Nodes (7): ProjectMemberFilter, Meta, ProjectMemberCreateRequestSerializer, ProjectMemberSerializer, Meta, ProjectMemberListCreateView, ProjectMemberRemoveView

### Community 82 - "accounts/api/views.py"
Cohesion: 0.22
Nodes (5): ChangePasswordRequestSerializer, RefreshRequestSerializer, TokenPairResponseSerializer, ChangePasswordView, RefreshTokenView

### Community 83 - "leave_request/admin.py"
Cohesion: 0.23
Nodes (7): HolidayAdmin, LeaveBalanceAdmin, LeaveDecisionAdmin, LeaveDocumentAdmin, LeaveRequestAdmin, LeaveRequestAllocationAdmin, LeaveTypeAdmin

### Community 85 - "get_visible_leave_requests_queryset"
Cohesion: 0.21
Nodes (5): can_decide_leave_request(), get_leave_approvers(), get_team_leave_requests_queryset(), get_visible_leave_requests_queryset(), is_admin_or_manager()

### Community 86 - "templates.py"
Cohesion: 0.37
Nodes (10): _display_name(), _excerpt(), _format_date_range(), render_attendance_corrected(), render_leave_cancelled(), render_leave_decided(), render_leave_requested(), render_report_reminder() (+2 more)

### Community 87 - "members/page.tsx"
Cohesion: 0.26
Nodes (11): AVATAR_BG, avatarBg(), DepartmentMembersPage(), load(), initials(), AVATAR_BG, avatarBg(), EmployeeDepartmentDetailPage() (+3 more)

### Community 88 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, shadcn@^4.23.1, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5, @tailwindcss/turbopack@4.3.3, @types/react-dom@^19, typescript@^5, shadcn (+5 more)

### Community 89 - "conftest.py"
Cohesion: 0.21
Nodes (4): api_client(), auth_client(), _clear_cache_between_tests(), _isolated_leave_documents_root()

### Community 90 - "extend_schema"
Cohesion: 0.24
Nodes (5): UserCreateRequestSerializer, UserCreateResponseSerializer, UserUpdateRequestSerializer, UserDetailUpdateView, UserListCreateView

### Community 91 - "RawPunch"
Cohesion: 0.20
Nodes (4): RawPunch, Meta, RawPunchImmutableError, RawPunchQuerySet

### Community 92 - "LeaveRequestAllocation"
Cohesion: 0.18
Nodes (6): LeaveRequestAllocationSerializer, LeaveBalance, Meta, LeaveRequestAllocation, Meta, 15. Monthly Leave Balances, One-Month Carry-Over, and Frozen Request Allocations

### Community 93 - "API Conventions"
Cohesion: 0.17
Nodes (9): API Conventions, Authentication, Base Path & Versioning, Error Envelope, First-Login Enforcement, Identifiers & Timezones, Pagination, Filtering, and Ordering, Rate Limiting & Reverse Proxy Client IP (+1 more)

### Community 94 - "Pocomat HRMS Backend (Phase 1: Foundation)"
Cohesion: 0.17
Nodes (12): API Documentation, Break-Glass Admin Recovery, Development Commands, Documentation, Maintenance (Scheduled-Job Ready), Missing Daily Report Reminders & Email Configuration, Option A: Create an emergency admin account, Option B: Reset an existing admin's password or reactivate them (+4 more)

### Community 95 - "settingsService.ts"
Cohesion: 0.23
Nodes (8): mockSettingsApi, mockSystemSettings, settingsService, GeneralSettings, LeaveSettings, NotificationSettings, ProjectSettings, SystemSettings

### Community 96 - "attendance/admin.py"
Cohesion: 0.25
Nodes (5): AttendanceCorrectionAdmin, AttendanceDayAdmin, DeviceAdmin, DeviceUserMappingAdmin, RawPunchAdmin

### Community 97 - ".handle"
Cohesion: 0.18
Nodes (3): Command, Command, setup_company_leave_types()

### Community 98 - "IsDepartmentManagerOrAdmin"
Cohesion: 0.18
Nodes (3): CanManageUser, CanViewUser, IsDepartmentManagerOrAdmin

### Community 99 - "add_member"
Cohesion: 0.29
Nodes (3): add_member(), close_membership(), update_membership()

### Community 100 - "Department"
Cohesion: 0.20
Nodes (4): Department, Meta, DepartmentMembership, Meta

### Community 102 - "DepartmentListClient.tsx"
Cohesion: 0.31
Nodes (7): DepartmentListClient(), Filter, EmployeeDepartmentsPage(), DepartmentCard(), DEPT_ICON, getIcon(), Props

### Community 103 - "auditService.ts"
Cohesion: 0.36
Nodes (6): mockAuditApi, mockAuditLogs, auditService, AuditLog, AuditLogFilterParams, PaginatedAuditLogs

### Community 104 - "AttendanceCorrection"
Cohesion: 0.25
Nodes (3): AttendanceCorrection, Meta, AttendanceCorrectionImmutableError

### Community 105 - "LeaveType"
Cohesion: 0.22
Nodes (4): LeaveType, Meta, LeaveRequest, Meta

### Community 107 - "ProjectMember"
Cohesion: 0.22
Nodes (4): ProjectMember, Meta, Project, Meta

### Community 108 - "package.json"
Cohesion: 0.22
Nodes (8): clsx@^2.1.1, ignoreScripts, name, packageManager, private, trustedDependencies, version, clsx

### Community 109 - "projectSchema.ts"
Cohesion: 0.22
Nodes (5): addProjectMemberDefaults, AddProjectMemberFormValues, createProjectDefaults, CreateProjectFormValues, UpdateProjectFormValues

### Community 111 - "LeaveDecision"
Cohesion: 0.29
Nodes (3): LeaveDecision, Meta, LeaveDecisionImmutableError

### Community 112 - "DailyReport"
Cohesion: 0.25
Nodes (4): DailyReport, Meta, ReportReview, Meta

### Community 115 - "app/layout.tsx"
Cohesion: 0.29
Nodes (4): geistMono, geistSans, metadata, viewport

### Community 116 - "LogoutView"
Cohesion: 0.40
Nodes (3): LogoutRequestSerializer, LogoutView, logout_user()

### Community 119 - "[memberId]/page.tsx"
Cohesion: 0.47
Nodes (5): AVATAR_BG, avatarBg(), EmployeeDepartmentMemberDetailPage(), load(), initials()

### Community 120 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@16.4.6, eslint, eslint-config-next

### Community 125 - "organization/admin.py"
Cohesion: 0.60
Nodes (3): DepartmentAdmin, DepartmentMembershipAdmin, EmployeeProfileAdmin

### Community 128 - "reports/admin.py"
Cohesion: 0.60
Nodes (3): DailyReportAdmin, ReportReminderLogAdmin, ReportReviewAdmin

### Community 129 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, start

### Community 133 - "LoginView"
Cohesion: 0.83
Nodes (3): LoginRequestSerializer, LoginResponseSerializer, LoginView

## Knowledge Gaps
- **1 isolated node(s):** `hrms-backend`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1151 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **85 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `ErrorState`, `AnalyticsDashboard.tsx`, `Button`, `employee/projects/[id]/page.tsx`, `admin/daily-reports/AdminReportsClient.tsx`, `UserTable.tsx`, `requests/[id]/page.tsx`, `ProfileClient.tsx`, `projectService.ts`, `users/page.tsx`, `performanceService.ts`, `EmptyState`, `goalService.ts`, `getErrorMessage`, `daily-report/DailyReportsClient.tsx`, `api.ts`, `EmployeeShell.tsx`, `AppShell.tsx`, `proposalService.ts`, `departmentService.ts`, `lib/auth.ts`, `DepartmentForm.tsx`, `attendanceService.ts`, `userService.ts`, `Department`, `NotificationsBell.tsx`, `dependencies`, `members/page.tsx`, `DepartmentListClient.tsx`, `package.json`, `[memberId]/page.tsx`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **What connects `hrms-backend` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ErrorState` be split into smaller, more focused modules?**
  _Cohesion score 0.05937353903693315 - nodes in this community are weakly interconnected._
- **Why does `getErrorMessage()` connect `getErrorMessage` to `ErrorState`, `AnalyticsDashboard.tsx`, `Button`, `Department`, `employee/projects/[id]/page.tsx`, `DepartmentListClient.tsx`, `daily-report/DailyReportsClient.tsx`, `UserTable.tsx`, `AppShell.tsx`, `requests/[id]/page.tsx`, `ProfileClient.tsx`, `projectService.ts`, `users/page.tsx`, `members/page.tsx`, `[memberId]/page.tsx`, `DepartmentForm.tsx`, `api.ts`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Should `django_db` be split into smaller, more focused modules?**
  _Cohesion score 0.04841772151898734 - nodes in this community are weakly interconnected._
- **Why does `PasswordChangeNotRequired` connect `PasswordChangeNotRequired` to `notifications.py`, `IsDepartmentManagerOrAdmin`, `analytics/api/serializers.py`, `UserSerializer`, `attendance/api/serializers.py`, `LeaveRequestSerializer`, `projects/api/views.py`, `leave_request/api/serializers.py`, `reports/api/views.py`, `ProjectMemberListCreateView`, `.patch`, `get_client_ip`, `extend_schema`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **Should `AnalyticsDashboard.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06329113924050633 - nodes in this community are weakly interconnected._