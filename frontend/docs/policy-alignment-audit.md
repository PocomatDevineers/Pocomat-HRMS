# Policy Alignment Audit

This document audits the HRMS frontend (`HRMS/frontend`) against the company policy across **General**, **Attendance**, **Leave**, and **Daily Reports**, and records **Backend Mismatches** that require a backend decision.

---

## General

| Rule | Current frontend behavior | Matches? | Fix needed |
|---|---|---|---|
| Working hours: 10:00 AM to 3:00 PM. Same for all roles. | `app/employee/dashboard/EmployeeDashboardClient.tsx` hardcodes `"Reference: 5h 00m"` and renders a fake `"Clock In"` (browser current time + hardcoded `"On Time"`) and fake `"Clock Out"` (`"--:--"` + `"Pending"`), ignoring `todayAttendance`. Attendance pages do not display working hours from a central config. | No | Centralize working hours (`10:00 AM – 3:00 PM`, `300` min) in `lib/policy.ts`; display real `todayAttendance` punches and policy reference on the employee dashboard and attendance headers. |
| Working days: Monday to Friday (Saturday and Sunday are weekly off). | `components/leave/LeaveRequestForm.tsx` hardcodes `(Sat & Sun off)` in inline helper text. `lib/dates.ts` (`getCurrentLeaveYear`) assumes an Apr 1 – Mar 31 leave year instead of calendar/business year. | Partial | Centralize working days (`Monday to Friday`) and weekly off days (`Saturday & Sunday`) in `lib/policy.ts` and read `getCurrentLeaveYear()` in `Asia/Kathmandu`. |
| 5 worked hours counts as a full day. No half-day attendance status for now. If a day has under 5 worked hours, show NO status label, just the total worked time. | `app/admin/attendance/page.tsx` and `app/employee/attendance/page.tsx` include `half_day: "Half Day"` in `STATUS_BADGE`, status filters, and correction override options; both pages and `EmployeeDashboardClient.tsx` always show a status label (even when `worked_minutes < 300`); `employee/attendance` counts `< 5h` days in `presentCount`; `admin/exports/page.tsx` exports raw `day.status`. | No | Remove `half_day` from display badges, filters, and override options; suppress status label whenever a punched day has `< 300` worked minutes (or `half_day`) so only worked time is shown; count only full days in `presentCount`; omit status in CSV export for `< 5h` rows. |
| Absent is the normal absent. | `STATUS_BADGE.absent` displays `"Absent"` cleanly on attendance pages and dashboard. | Yes | None (keep consistent via `lib/attendanceRules.ts`). |

---

## Attendance

| Rule | Current frontend behavior | Matches? | Fix needed |
|---|---|---|---|
| Punches can be approved and edited only by Admin. | Non-admins (including managers) cannot see Recompute, New Correction, row `Correct`, or Devices & Mappings tabs (`isAdmin` check). However, the Correction dialog only submits `status_override` with no inputs for `corrected_first_in` / `corrected_last_out`, and `"Keep computed status"` sends `status_override: null` with no times (guaranteed 400 error). | No | Add `First In` and `Last Out` time inputs (converted to `Asia/Kathmandu` ISO datetimes) to the Admin Correction dialog so Admins can edit punch times as well as status overrides; clear modal state when opening `"New Correction"`. |
| Attendance corrections can be made only by Admin, and only within 3 days. Outside that window, hide the edit action and show the backend's message if it's attempted. | Row `"Correct"` button is shown on `app/admin/attendance/page.tsx` for **all** dates regardless of age (even `> 3` days old or future dates). Dialog has no inline error banner (only toast) and does not explain the 3-day window. | No | Hide row `"Correct"` button outside the 3-day window (`Asia/Kathmandu`) using `lib/attendanceRules.ts`; show window hint and an inline destructive alert in the Correction dialog displaying `getErrorMessage(err)` verbatim if out-of-window submission is attempted. |

---

## Leave

| Rule | Current frontend behavior | Matches? | Fix needed |
|---|---|---|---|
| Types: Casual, Personal, Period. Each employee gets 1 day per month for each type. | Active leave pages fetch leave types and monthly balances from `/leave-types` and `/me/leave-balances`. `mocks/leaveMockApi.ts` still contains legacy types (`Annual`, `Sick`, `Personal`). | Partial (live UI Yes; mocks No) | Keep reading live API types/balances; centralize fallback policy constants in `lib/policy.ts`. |
| Casual: if unused in a month, it carries to the next month (so max 2 = 1 carried + 1 new). Show carried days separately from the current month's. | `components/leave/LeaveBalanceCard.tsx` only shows a muted `"Includes +N carried over"` line and lumps current month + carried into `Allocated` without showing `monthlyAllowance` separately. `LeaveBalanceGrid.tsx` uses browser local month instead of `Asia/Kathmandu`. | No | Update `LeaveBalanceCard.tsx` to display **This month** (`monthlyAllowance`) and **Carried over** (`carriedInDays`) separately, with carry-over rules; use `getBusinessMonthIso()` in `LeaveBalanceGrid.tsx`. |
| Personal and Period: renew to 1 every month, whether used or not. No carry-over. | `LeaveBalanceCard.tsx` does not indicate monthly renewal with no carry-over for non-carry-over leave types. | Partial | Display `"Renews monthly · no carry-over"` note on non-carry-over balance cards alongside current month's allowance. |
| Interns and students get the same leave as employees. | `app/login/page.tsx`, `lib/navigation.ts`, and `components/layout/EmployeeShell.tsx` route `employee`, `intern`, and `student` identically to `/employee/leave/*`. | Yes | None. |
| Half-day leave requests are allowed. | `LeaveRequestForm.tsx` supports `isHalfDay`, but toggling it does not auto-sync/lock `endDate` to `startDate`. `EmployeeDashboardClient.tsx` rounds balances with `Math.round(...)`, destroying `0.5` day precision. | Partial | Auto-sync and lock `endDate` to `startDate` when `isHalfDay` is checked; format leave balances without rounding `0.5` away on the employee dashboard. |
| Reason is mandatory and must be valid: Sick needs medical bill/doctor's reference; Far trips need hotel bill dated the same day as the leave request. Form must pick reason category (`sick`/`travel`/`other`), require proof upload when category needs it, and enforce minimum reason length. | `LeaveRequestForm.tsx` picks category and validates min length (hardcoded `10`), **but does not require proof upload** when category is `sick` or `travel`. Helper text doesn't specify medical bill/doctor's reference or same-day hotel bill. `LeaveDocumentsSection.tsx` doesn't enforce travel same-day upload window. `app/employee/leave/history/[id]/page.tsx` renders an always-open `LeaveDetailsDialog` covering `LeaveDocumentsSection`. `insufficient_leave_balance` errors are silently swallowed because `lib/api.ts` turns `details.months` objects into `"[object Object]"`. | No | Require `files.length > 0` on `LeaveRequestForm.tsx` when `reasonCategory` is in `POLICY.leave.proofRequiredCategories`; update category-specific proof copy; enforce travel upload window in `LeaveDocumentsSection.tsx`; remove blocking modal in `employee/leave/history/[id]/page.tsx` so documents are accessible inline; fix `lib/api.ts` error parsing and form error fallback so all backend errors render verbatim. |
| Only Admin can approve or reject leave. Admins and managers cannot self-approve. Don't show an approve button to anyone else. | `lib/leaveRules.ts` (`canDecideHint`) and `ReviewPanel.tsx` restrict Approve/Reject to `currentUser.role === "admin"` and non-self requests. However, `ReviewPanel.tsx` uses non-reactive `getCurrentUser()`, enforces an invented `MIN_REJECT_LENGTH = 3`, and `app/admin/leave/requests/[id]/page.tsx` omits `reasonCategory` and monthly `allocations`. | Partial | Use reactive `useCurrentUser()` in `ReviewPanel.tsx`, remove invented `MIN_REJECT_LENGTH`, display `reasonCategory` and monthly allocations on admin detail page, and keep manager leave copy accurate. |
| Approved leave can be reverted within 24 hours. Show the revert action only inside that window. | `lib/leaveRules.ts` (`canCancelHint`) does NOT check the 24-hour approval window and blocks Admins from reverting employee requests. `ReviewPanel.tsx` has **no Revert Approval button**. `LeaveTimeline.tsx` always attributes cancellation to the requester. | No | Add 24-hour revert window helpers (`canRevertApprovedHint`, `getRevertDeadline`) in `lib/leaveRules.ts` using `POLICY.leave.revertWindowHours`; add Admin Revert Approval UI with confirmation dialog in `ReviewPanel.tsx`; show Revert button on employee detail page only inside the window; update `LeaveTimeline.tsx`. |
| Notice period (1 month) is a note only. Build nothing for it. | Leave application/approval flows build nothing for notice period. (`/admin/settings` has an unused `advanceNoticeRequired` field tied to `/api/v1/settings`). | Yes | Build nothing for notice period in leave flows. |

---

## Daily Reports

| Rule | Current frontend behavior | Matches? | Fix needed |
|---|---|---|---|
| Deadline: before midnight (12 AM) for that day. | `DailyReportsClient.tsx` and `DailyReportForm.tsx` do not mention the midnight submission deadline. | Partial | Display submission deadline (`POLICY.dailyReport.deadlineLabel`) in the employee header/form helper text. |
| Editable on the same day and the day after only. After that, locked: hide the edit action and show it as read-only. | `DailyReportTable.tsx` and `DailyReportDetailDialog.tsx` allow editing only when `status === "draft"` and do **not** hide Edit/Submit after the 1-day edit window; they block editing `submitted` reports within the window and block resubmitting `needs_changes` reports; no locked/read-only badge is shown. | No | Add `lib/dailyReportRules.ts` using `POLICY.dailyReport.editCutoffDays` (`1`) and `Asia/Kathmandu` business date; allow editing `draft` and `submitted` (non-approved) reports only on same day and day after; allow resubmitting `needs_changes` within window; hide Edit/Submit and show `Read-only` badge/banner after window or approval. |
| If someone hasn't submitted, an email reminder is sent. The reminder is only a reminder, nothing is blocked or penalized. The frontend only needs to show the reminder as a notification, not send email. | Frontend does not send email and blocks nothing. **However**, `NotificationsBell.tsx` checks PascalCase `related_object_type` (`"DailyReport"`, `"LeaveRequest"`, `"AttendanceDay"`) while backend sends snake_case (`"report"`, `"daily_report"`, `"leave_request"`, `"attendance_day"`), breaking all notification click-throughs including `report_reminder`. `loadList()` overwrites `unreadCount` with the 15-item slice length. Employee Daily Reports page doesn't highlight active `report_reminder` notifications. | No | Fix `resolveNotificationRoute` in `NotificationsBell.tsx` for all backend snake_case types (`"daily_report"` / `"report"` / `"leave_request"` / `"attendance_day"` / `"project"`), fix `unreadCount` refresh via `getUnreadCount()`, differentiate `report_reminder` visually in the bell popover, and show dismissible unread `report_reminder` notifications on `/employee/daily-reports`. |

---

## Backend Mismatches (Needs Decision)

1. **No non-admin policy endpoint & disconnected `/api/v1/settings`**:
   - `GET /api/v1/settings` (`core/api/views.py`) enforces `IsAdminRole` (`403 Forbidden` for employees, interns, students, and managers) and omits working hours (`10:00–15:00`), full-day minutes (`300`), attendance correction window (`3` days), leave revert window (`24` hours), min reason length (`10`), proof categories, travel proof window (`0` days), and daily report edit/backfill cutoffs (`1` day).
   - `PATCH /api/v1/settings` writes to `PolicySetting(key="system_settings")`, which **no** domain service (`attendance`, `leave_request`, `reports`) reads — services read Django `settings.*` / env vars directly.
2. **Attendance `< 5` worked hours returns `status: "present"` instead of no status**:
   - `apps/attendance/services/recompute.py` sets `status = "present"` (or `"late"`) for any punched day with `worked_minutes < 300`, and `AttendanceDay.status` is `NOT NULL` with a DB `CheckConstraint`. The frontend hides the status badge for `< 5h` days, but `?status=present` API filters and backend aggregations still treat `< 5h` days as `"present"`.
3. **`half_day` attendance status still exists in backend**:
   - `AttendanceStatus.HALF_DAY` remains in `attendance/models/day.py`, DB check constraints, `?status=half_day` filter, `status_override` serializer choices, and unused setting `ATTENDANCE_HALF_DAY_MINUTES = 150`.
4. **Attendance `ATTENDANCE_TRACKED_ROLES` excludes `admin` & no `ATTENDANCE_WORK_END_TIME` setting**:
   - `base.py` defaults `ATTENDANCE_TRACKED_ROLES = ["employee", "intern", "student"]`, so admins do not get auto-generated `absent`/`weekly_off` rows despite working hours being "same for all roles".
5. **Attendance correction 404/403 ordering leak**:
   - `AttendanceCorrectionListCreateView.post` (`attendance/api/views.py`) fetches `target_user` (`404`) before `create_correction()` checks Admin role (`403`).
6. **Leave revert requires strictly future `start_date`, reuses `/cancel` (`status -> cancelled`), and doesn't notify requester on Admin revert**:
   - `leave_request/services/requests.py` (`cancel_leave_request`) enforces both the 24-hour window AND `start_date > business_today()`, so same-day or backdated leave approved moments earlier cannot be reverted (`409 leave_request_cannot_cancel`).
   - Reverting sets `status = "cancelled"` via `/cancel`, exposes no `can_revert` / `revert_deadline_at` fields, and when an Admin reverts an employee's approved leave, `notify_many` only notifies approvers rather than the requester.
7. **Leave proof upload is two-step & document content/date is not validated**:
   - `POST /leave-requests` accepts `sick`/`travel` requests with 0 documents and blocks approval (`409 leave_document_required`) until uploaded; `travel` enforces same-day upload (`LEAVE_TRAVEL_PROOF_WINDOW_DAYS = 0`), not hotel-bill date inspection.
8. **Leave pending carry-over edge case**:
   - `leave_request/services/balances.py` reduces next month's `carried_in_days` by prior month `pending_days` when the next month row is created, and does not recompute it if the pending request is later rejected/cancelled.
9. **Daily reports missing `is_editable` & inconsistent notification `related_object_type`**:
   - `DailyReportSerializer` does not expose `is_editable` / `edit_deadline_at`, requiring the frontend to compute lock status from `POLICY.dailyReport.editCutoffDays` and `Asia/Kathmandu`.
   - `reports/services/reports.py` emits `related_object_type="report"` whereas `reports/services/reminders.py` emits `related_object_type="daily_report"`.
