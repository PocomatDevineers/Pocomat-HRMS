from collections import defaultdict
from dataclasses import dataclass
from datetime import date, timedelta
from uuid import UUID

from django.conf import settings
from django.db.models import Q

from accounts.models import User
from analytics.services.scope import AnalyticsScope
from core.services import business_today
from leave_request.models import LeaveRequest, LeaveRequestStatus
from leave_request.services import get_working_dates
from organization.models import DepartmentMembership
from organization.services import get_employment_window
from reports.models import DailyReport, ReportStatus


@dataclass
class ExpectedReportsResult:
    daily_series: list[dict]
    per_user: list[dict]
    per_department: dict[UUID, dict]
    total_expected: int
    total_submitted: int


def _display_name(user: User) -> str:
    profile = getattr(user, "profile", None)
    if profile is not None:
        full = f"{profile.first_name} {profile.last_name}".strip()
        if full:
            return full
    return user.email


def _in_interval(day: date, start: date, end: date | None) -> bool:
    if day < start:
        return False
    return end is None or day <= end


def get_report_expected_roles() -> list[str]:
    """Return configured roles expected to submit daily reports."""
    return list(
        getattr(settings, "ANALYTICS_REPORT_EXPECTED_ROLES", ["employee", "intern", "student"])
    )


def get_full_day_leave_dates_by_user(
    *,
    user_ids: list[UUID],
    date_from: date,
    date_to: date,
    working_set: set[date],
) -> dict[UUID, set[date]]:
    """Return mapping `user_id -> set[working_date]` covered by approved full-day leave in 1 query.

    Half-day approved leave (`is_half_day=True`) does NOT exempt a user from submitting a daily report.
    """
    user_leave_dates: dict[UUID, set[date]] = defaultdict(set)
    if not user_ids or not working_set:
        return user_leave_dates

    full_day_leaves = LeaveRequest.objects.filter(
        requester_id__in=user_ids,
        status=LeaveRequestStatus.APPROVED,
        is_half_day=False,
        start_date__lte=date_to,
        end_date__gte=date_from,
    ).values_list("requester_id", "start_date", "end_date")

    one_day = timedelta(days=1)
    for req_id, l_start, l_end in full_day_leaves:
        cur = max(l_start, date_from)
        stop = min(l_end, date_to)
        while cur <= stop:
            if cur in working_set:
                user_leave_dates[req_id].add(cur)
            cur += one_day
    return user_leave_dates


def get_expected_report_users_for_date(
    report_date: date,
    *,
    active_only: bool = True,
) -> tuple[bool, list[User]]:
    """Return `(is_working_day, expected_users)` for a single `report_date` in O(1) queries.

    Shares the exact expected-report rules with analytics:
    - Working day via `get_working_dates` (excludes `LEAVE_WEEKLY_OFF_DAYS` and `Holiday`).
    - Role in `settings.ANALYTICS_REPORT_EXPECTED_ROLES`.
    - Active user when `active_only=True`.
    - Within `get_employment_window(user)` (`join_date <= report_date <= end_date`).
    - Not on approved full-day leave (`is_half_day=False`); half-day leave users remain expected.
    """
    working_dates = get_working_dates(report_date, report_date)
    if not working_dates:
        return False, []

    expected_roles = get_report_expected_roles()
    users_qs = User.objects.filter(role__in=expected_roles).select_related("profile")
    if active_only:
        users_qs = users_qs.filter(is_active=True)
    candidate_users = list(users_qs.order_by("employee_id"))
    if not candidate_users:
        return True, []

    employed_users = [
        user for user in candidate_users if _in_interval(report_date, *get_employment_window(user))
    ]
    if not employed_users:
        return True, []

    leave_dates_by_user = get_full_day_leave_dates_by_user(
        user_ids=[u.id for u in employed_users],
        date_from=report_date,
        date_to=report_date,
        working_set={report_date},
    )
    expected_users = [u for u in employed_users if report_date not in leave_dates_by_user[u.id]]
    return True, expected_users


def compute_expected_and_submitted(
    *,
    scope: AnalyticsScope,
    date_from: date,
    date_to: date,
) -> ExpectedReportsResult:
    """Compute expected and submitted report counts using O(1) database queries.

    Rules:
    - Working days come from `leave_request.services.get_working_dates` (single Holiday query).
    - Future days (`> business_today()`) are never expected.
    - Roles expected come from `settings.ANALYTICS_REPORT_EXPECTED_ROLES`.
    - Employment window uses `EmployeeProfile.join_date`/`end_date` (fallback: `user.created_at` date).
    - Full-day approved leave excludes that day; half-day approved leave still counts as expected.
    - DepartmentMembership `start_date`/`end_date` determines department attribution and manager scoping.
    """
    today = business_today()
    effective_end = min(date_to, today)

    if date_from > effective_end:
        return ExpectedReportsResult(
            daily_series=[],
            per_user=[],
            per_department={
                d_id: {"expected_days": 0, "submitted_days": 0} for d_id in scope.department_ids
            },
            total_expected=0,
            total_submitted=0,
        )

    working_dates = get_working_dates(date_from, effective_end)
    if not working_dates:
        return ExpectedReportsResult(
            daily_series=[],
            per_user=[],
            per_department={
                d_id: {"expected_days": 0, "submitted_days": 0} for d_id in scope.department_ids
            },
            total_expected=0,
            total_submitted=0,
        )

    expected_roles = get_report_expected_roles()

    # 1. Fetch candidate users in scope (1 query)
    membership_overlap_q = Q(
        department_memberships__department_id__in=scope.department_ids,
        department_memberships__start_date__lte=effective_end,
    ) & (
        Q(department_memberships__end_date__isnull=True)
        | Q(department_memberships__end_date__gte=date_from)
    )

    users_qs = User.objects.filter(role__in=expected_roles).select_related("profile")
    if not scope.is_org_wide:
        users_qs = users_qs.filter(membership_overlap_q).distinct()
    users = list(users_qs.order_by("employee_id"))

    if not users:
        daily_series = [
            {
                "date": d,
                "expected_count": 0,
                "submitted_count": 0,
                "submission_rate": 0.0,
            }
            for d in working_dates
        ]
        return ExpectedReportsResult(
            daily_series=daily_series,
            per_user=[],
            per_department={
                d_id: {"expected_days": 0, "submitted_days": 0} for d_id in scope.department_ids
            },
            total_expected=0,
            total_submitted=0,
        )

    user_ids = [u.id for u in users]

    # 2. Fetch overlapping department memberships for these users (1 query)
    memberships_qs = (
        DepartmentMembership.objects.filter(
            user_id__in=user_ids,
            department__is_active=True,
            start_date__lte=effective_end,
        )
        .filter(Q(end_date__isnull=True) | Q(end_date__gte=date_from))
        .select_related("department")
    )
    if not scope.is_org_wide:
        memberships_qs = memberships_qs.filter(department_id__in=scope.department_ids)

    user_memberships: dict[UUID, list[DepartmentMembership]] = defaultdict(list)
    for m in memberships_qs:
        user_memberships[m.user_id].append(m)

    # 3. Fetch full-day approved leave ranges in [date_from, effective_end] (1 query)
    working_set = set(working_dates)
    user_leave_dates = get_full_day_leave_dates_by_user(
        user_ids=user_ids,
        date_from=date_from,
        date_to=effective_end,
        working_set=working_set,
    )

    # 4. Fetch submitted report dates in [date_from, effective_end] (1 query)
    submitted_rows = DailyReport.objects.filter(
        author_id__in=user_ids,
        status=ReportStatus.SUBMITTED,
        report_date__gte=date_from,
        report_date__lte=effective_end,
    ).values_list("author_id", "report_date")

    user_submitted_dates: dict[UUID, set[date]] = defaultdict(set)
    for author_id, rep_date in submitted_rows:
        user_submitted_dates[author_id].add(rep_date)

    # 5. Bounded set arithmetic per user & per department
    day_expected: dict[date, int] = defaultdict(int)
    day_submitted: dict[date, int] = defaultdict(int)
    dept_totals: dict[UUID, dict[str, int]] = {
        d_id: {"expected_days": 0, "submitted_days": 0} for d_id in scope.department_ids
    }
    per_user: list[dict] = []
    total_expected = 0
    total_submitted = 0

    for user in users:
        emp_start, emp_end = get_employment_window(user)
        leave_dates = user_leave_dates[user.id]
        submitted_dates = user_submitted_dates[user.id]
        mems = user_memberships[user.id]

        employed_working_dates = {
            d for d in working_dates if _in_interval(d, emp_start, emp_end) and d not in leave_dates
        }

        if scope.is_org_wide:
            expected_dates = employed_working_dates
        else:
            expected_dates = {
                d
                for d in employed_working_dates
                if any(_in_interval(d, m.start_date, m.end_date) for m in mems)
            }

        # Per-department attribution
        for m in mems:
            if m.department_id not in dept_totals:
                continue
            dept_expected_dates = {
                d for d in employed_working_dates if _in_interval(d, m.start_date, m.end_date)
            }
            dept_submitted_dates = dept_expected_dates & submitted_dates
            dept_totals[m.department_id]["expected_days"] += len(dept_expected_dates)
            dept_totals[m.department_id]["submitted_days"] += len(dept_submitted_dates)

        if not expected_dates:
            continue

        submitted_on_expected = expected_dates & submitted_dates
        for d in expected_dates:
            day_expected[d] += 1
            if d in submitted_on_expected:
                day_submitted[d] += 1

        exp_count = len(expected_dates)
        sub_count = len(submitted_on_expected)
        total_expected += exp_count
        total_submitted += sub_count

        # Unique departments list for user
        seen_depts: dict[UUID, dict] = {}
        for m in mems:
            if m.department_id not in seen_depts:
                seen_depts[m.department_id] = {
                    "id": m.department.id,
                    "name": m.department.name,
                    "code": m.department.code,
                }

        per_user.append(
            {
                "user_id": user.id,
                "name": _display_name(user),
                "role": user.role,
                "departments": list(seen_depts.values()),
                "expected_days": exp_count,
                "submitted_days": sub_count,
                "missing_days": exp_count - sub_count,
            }
        )

    daily_series = []
    for d in working_dates:
        exp = day_expected[d]
        sub = day_submitted[d]
        rate = round(sub / exp, 4) if exp > 0 else 0.0
        daily_series.append(
            {
                "date": d,
                "expected_count": exp,
                "submitted_count": sub,
                "submission_rate": rate,
            }
        )

    return ExpectedReportsResult(
        daily_series=daily_series,
        per_user=per_user,
        per_department=dept_totals,
        total_expected=total_expected,
        total_submitted=total_submitted,
    )
