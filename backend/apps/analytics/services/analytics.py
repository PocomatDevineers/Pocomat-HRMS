from datetime import date, timedelta
from decimal import Decimal
from uuid import UUID

from django.db.models import (
    Avg,
    Count,
    DurationField,
    Exists,
    ExpressionWrapper,
    F,
    Min,
    OuterRef,
    Q,
    Subquery,
    Sum,
)
from django.db.models.functions import TruncMonth

from accounts.models import User, UserRole
from analytics.services.expected_reports import compute_expected_and_submitted
from analytics.services.scope import AnalyticsScope, parse_date_range, resolve_analytics_scope
from core.services import business_today
from leave_request.models import LeaveRequest, LeaveRequestStatus
from organization.models import DepartmentMembership
from projects.models import Project, ProjectStatus
from reports.models import DailyReport, ReportReview, ReportStatus


def _display_name(user: User) -> str:
    profile = getattr(user, "profile", None)
    if profile is not None:
        full = f"{profile.first_name} {profile.last_name}".strip()
        if full:
            return full
    return user.email


def _scoped_leave_requests(scope: AnalyticsScope):
    qs = LeaveRequest.objects.all()
    if scope.is_org_wide:
        return qs
    return qs.filter(
        requester__department_memberships__department_id__in=scope.department_ids,
        requester__department_memberships__end_date__isnull=True,
    ).distinct()


def _scoped_projects(scope: AnalyticsScope):
    qs = Project.objects.all()
    if scope.is_org_wide:
        return qs
    return qs.filter(department_id__in=scope.department_ids)


def _scoped_reports(scope: AnalyticsScope):
    qs = DailyReport.objects.all()
    if scope.is_org_wide:
        return qs
    return qs.filter(
        author__department_memberships__department_id__in=scope.department_ids,
        author__department_memberships__end_date__isnull=True,
    ).distinct()


def _serialize_on_leave_rows(queryset) -> list[dict]:
    rows = queryset.select_related("requester", "requester__profile", "leave_type").order_by(
        "start_date", "requester__employee_id"
    )
    return [
        {
            "user_id": r.requester_id,
            "name": _display_name(r.requester),
            "leave_type_code": r.leave_type.code,
            "leave_type_name": r.leave_type.name,
            "start_date": r.start_date,
            "end_date": r.end_date,
            "is_half_day": r.is_half_day,
        }
        for r in rows
    ]


def get_overview_analytics(
    *,
    actor: User,
    department_id: str | UUID | None = None,
) -> dict:
    scope = resolve_analytics_scope(actor, department_id=department_id)
    today = business_today()

    # 1. Active headcount by role
    role_counts = {role: 0 for role in UserRole.values}
    for row in (
        User.objects.filter(id__in=scope.active_users_queryset().values("id"))
        .order_by()
        .values("role")
        .annotate(count=Count("id"))
    ):
        role_counts[row["role"]] = row["count"]
    total_active = sum(role_counts.values())

    # 2. Active projects count
    active_projects_count = _scoped_projects(scope).filter(status=ProjectStatus.ACTIVE).count()

    # 3. Pending leave requests count
    pending_leave_count = (
        _scoped_leave_requests(scope).filter(status=LeaveRequestStatus.PENDING).count()
    )

    # 4. Reports submitted today vs expected today
    today_reports = compute_expected_and_submitted(scope=scope, date_from=today, date_to=today)

    # 5. People on leave today (approved)
    on_leave_today_qs = _scoped_leave_requests(scope).filter(
        status=LeaveRequestStatus.APPROVED,
        start_date__lte=today,
        end_date__gte=today,
    )
    people_on_leave_today = _serialize_on_leave_rows(on_leave_today_qs)

    return {
        "as_of_date": today,
        "headcount_total": total_active,
        "headcount_by_role": role_counts,
        "active_projects_count": active_projects_count,
        "pending_leave_requests_count": pending_leave_count,
        "reports_today": {
            "submitted_count": today_reports.total_submitted,
            "expected_count": today_reports.total_expected,
            "submission_rate": (
                round(today_reports.total_submitted / today_reports.total_expected, 4)
                if today_reports.total_expected > 0
                else 0.0
            ),
        },
        "on_leave_today_count": len(people_on_leave_today),
        "people_on_leave_today": people_on_leave_today,
    }


def get_leave_analytics(
    *,
    actor: User,
    department_id: str | UUID | None = None,
    date_from: str | date | None = None,
    date_to: str | date | None = None,
) -> dict:
    scope = resolve_analytics_scope(actor, department_id=department_id)
    resolved_from, resolved_to = parse_date_range(date_from=date_from, date_to=date_to)
    today = business_today()
    next_7_end = today + timedelta(days=7)

    scoped_lr = _scoped_leave_requests(scope)
    approved_in_range = scoped_lr.filter(
        status=LeaveRequestStatus.APPROVED,
        start_date__gte=resolved_from,
        start_date__lte=resolved_to,
    )

    # Approved leave grouped by leave type
    by_type_rows = (
        approved_in_range.order_by()
        .values("leave_type_id", "leave_type__code", "leave_type__name")
        .annotate(total_days=Sum("days_count"), request_count=Count("id"))
        .order_by("leave_type__name")
    )
    by_leave_type = [
        {
            "leave_type_id": row["leave_type_id"],
            "code": row["leave_type__code"],
            "name": row["leave_type__name"],
            "total_days": f"{(row['total_days'] or Decimal('0.0')):.1f}",
            "request_count": row["request_count"],
        }
        for row in by_type_rows
    ]

    # Approved leave grouped by month
    by_month_rows = (
        approved_in_range.order_by()
        .annotate(month=TruncMonth("start_date"))
        .values("month")
        .annotate(total_days=Sum("days_count"), request_count=Count("id"))
        .order_by("month")
    )
    by_month = [
        {
            "month": row["month"].strftime("%Y-%m"),
            "total_days": f"{(row['total_days'] or Decimal('0.0')):.1f}",
            "request_count": row["request_count"],
        }
        for row in by_month_rows
    ]

    pending_count = scoped_lr.filter(status=LeaveRequestStatus.PENDING).count()

    on_leave_today = _serialize_on_leave_rows(
        scoped_lr.filter(
            status=LeaveRequestStatus.APPROVED,
            start_date__lte=today,
            end_date__gte=today,
        )
    )
    on_leave_next_7_days = _serialize_on_leave_rows(
        scoped_lr.filter(
            status=LeaveRequestStatus.APPROVED,
            start_date__lte=next_7_end,
            end_date__gte=today + timedelta(days=1),
        )
    )

    return {
        "date_from": resolved_from,
        "date_to": resolved_to,
        "by_leave_type": by_leave_type,
        "by_month": by_month,
        "pending_requests_count": pending_count,
        "on_leave_today": on_leave_today,
        "on_leave_next_7_days": on_leave_next_7_days,
    }


def get_reports_analytics(
    *,
    actor: User,
    department_id: str | UUID | None = None,
    date_from: str | date | None = None,
    date_to: str | date | None = None,
) -> dict:
    scope = resolve_analytics_scope(actor, department_id=department_id)
    resolved_from, resolved_to = parse_date_range(date_from=date_from, date_to=date_to)

    expected_result = compute_expected_and_submitted(
        scope=scope,
        date_from=resolved_from,
        date_to=resolved_to,
    )

    scoped_reports = _scoped_reports(scope).filter(
        status=ReportStatus.SUBMITTED,
        report_date__gte=resolved_from,
        report_date__lte=resolved_to,
    )

    # Reports waiting for review (no review OR submitted_at > latest reviewed_at)
    latest_review_at_sq = (
        ReportReview.objects.filter(report_id=OuterRef("pk"))
        .order_by("-reviewed_at", "-created_at")
        .values("reviewed_at")[:1]
    )
    waiting_for_review_count = (
        scoped_reports.annotate(_latest_reviewed_at=Subquery(latest_review_at_sq))
        .filter(Q(_latest_reviewed_at__isnull=True) | Q(submitted_at__gt=F("_latest_reviewed_at")))
        .count()
    )

    # Average review turnaround (hours from report.submitted_at to first review)
    first_review_at_sq = (
        ReportReview.objects.filter(
            report_id=OuterRef("pk"),
            reviewed_at__gte=OuterRef("submitted_at"),
        )
        .values("report_id")
        .annotate(first_at=Min("reviewed_at"))
        .values("first_at")[:1]
    )
    turnaround_agg = (
        scoped_reports.filter(submitted_at__isnull=False)
        .annotate(_first_reviewed_at=Subquery(first_review_at_sq))
        .filter(_first_reviewed_at__isnull=False)
        .annotate(
            _turnaround=ExpressionWrapper(
                F("_first_reviewed_at") - F("submitted_at"),
                output_field=DurationField(),
            )
        )
        .aggregate(avg_turnaround=Avg("_turnaround"))
    )
    avg_td = turnaround_agg["avg_turnaround"]
    avg_turnaround_hours = round(avg_td.total_seconds() / 3600.0, 2) if avg_td is not None else None

    overall_rate = (
        round(expected_result.total_submitted / expected_result.total_expected, 4)
        if expected_result.total_expected > 0
        else 0.0
    )

    return {
        "date_from": resolved_from,
        "date_to": resolved_to,
        "total_expected": expected_result.total_expected,
        "total_submitted": expected_result.total_submitted,
        "overall_submission_rate": overall_rate,
        "daily_submission_rates": expected_result.daily_series,
        "waiting_for_review_count": waiting_for_review_count,
        "average_review_turnaround_hours": avg_turnaround_hours,
    }


def get_projects_analytics(
    *,
    actor: User,
    department_id: str | UUID | None = None,
) -> dict:
    scope = resolve_analytics_scope(actor, department_id=department_id)
    today = business_today()
    stale_cutoff = today - timedelta(days=14)

    scoped_projects = _scoped_projects(scope)

    # 1. Count by status
    by_status = {st: 0 for st in ProjectStatus.values}
    for row in scoped_projects.order_by().values("status").annotate(count=Count("id")):
        by_status[row["status"]] = row["count"]

    # 2. Active member count + recent-report Exists flag in ONE query
    recent_reports_sq = DailyReport.objects.filter(
        project_id=OuterRef("pk"),
        status=ReportStatus.SUBMITTED,
        report_date__gte=stale_cutoff,
    )
    project_rows = list(
        scoped_projects.select_related("department")
        .annotate(
            active_member_count=Count(
                "members",
                filter=Q(members__left_at__isnull=True),
                distinct=True,
            ),
            has_recent_report=Exists(recent_reports_sq),
        )
        .order_by("name")
    )

    projects_list = []
    inactive_projects_14d = []
    for p in project_rows:
        item = {
            "project_id": p.id,
            "name": p.name,
            "status": p.status,
            "department_id": p.department_id,
            "department_code": p.department.code if p.department else None,
            "active_member_count": p.active_member_count,
        }
        projects_list.append(item)
        if not p.has_recent_report:
            inactive_projects_14d.append(item)

    return {
        "as_of_date": today,
        "total_projects": len(project_rows),
        "by_status": by_status,
        "projects": projects_list,
        "no_reports_last_14_days": inactive_projects_14d,
    }


def get_departments_analytics(
    *,
    actor: User,
    department_id: str | UUID | None = None,
    date_from: str | date | None = None,
    date_to: str | date | None = None,
) -> dict:
    scope = resolve_analytics_scope(actor, department_id=department_id)
    resolved_from, resolved_to = parse_date_range(date_from=date_from, date_to=date_to)

    if not scope.department_ids:
        return {
            "date_from": resolved_from,
            "date_to": resolved_to,
            "departments": [],
        }

    # 1. Active headcount per department (1 query)
    headcount_map = {
        row["department_id"]: row["count"]
        for row in DepartmentMembership.objects.filter(
            department_id__in=scope.department_ids,
            end_date__isnull=True,
            user__is_active=True,
        )
        .order_by()
        .values("department_id")
        .annotate(count=Count("user_id", distinct=True))
    }

    # 2. Approved leave days taken per department in range (1 query)
    leave_days_map = {
        row["requester__department_memberships__department_id"]: row["total_days"] or Decimal("0.0")
        for row in LeaveRequest.objects.filter(
            status=LeaveRequestStatus.APPROVED,
            start_date__gte=resolved_from,
            start_date__lte=resolved_to,
            requester__department_memberships__department_id__in=scope.department_ids,
            requester__department_memberships__end_date__isnull=True,
        )
        .order_by()
        .values("requester__department_memberships__department_id")
        .annotate(total_days=Sum("days_count"))
    }

    # 3. Pending leave requests per department (1 query)
    pending_leave_map = {
        row["requester__department_memberships__department_id"]: row["count"]
        for row in LeaveRequest.objects.filter(
            status=LeaveRequestStatus.PENDING,
            requester__department_memberships__department_id__in=scope.department_ids,
            requester__department_memberships__end_date__isnull=True,
        )
        .order_by()
        .values("requester__department_memberships__department_id")
        .annotate(count=Count("id", distinct=True))
    }

    # 4. Report submission rate per department (bounded O(1) queries)
    expected_result = compute_expected_and_submitted(
        scope=scope,
        date_from=resolved_from,
        date_to=resolved_to,
    )

    rows = []
    for dept in scope.departments:
        rep_stats = expected_result.per_department.get(
            dept.id, {"expected_days": 0, "submitted_days": 0}
        )
        exp = rep_stats["expected_days"]
        sub = rep_stats["submitted_days"]
        rate = round(sub / exp, 4) if exp > 0 else 0.0
        rows.append(
            {
                "department_id": dept.id,
                "name": dept.name,
                "code": dept.code,
                "headcount": headcount_map.get(dept.id, 0),
                "leave_days_taken": f"{leave_days_map.get(dept.id, Decimal('0.0')):.1f}",
                "report_submission_rate": rate,
                "expected_reports": exp,
                "submitted_reports": sub,
                "pending_leave_requests": pending_leave_map.get(dept.id, 0),
            }
        )

    return {
        "date_from": resolved_from,
        "date_to": resolved_to,
        "departments": rows,
    }


def get_missing_reports_analytics(
    *,
    actor: User,
    department_id: str | UUID | None = None,
    date_from: str | date | None = None,
    date_to: str | date | None = None,
) -> dict:
    scope = resolve_analytics_scope(actor, department_id=department_id)
    resolved_from, resolved_to = parse_date_range(date_from=date_from, date_to=date_to)

    expected_result = compute_expected_and_submitted(
        scope=scope,
        date_from=resolved_from,
        date_to=resolved_to,
    )

    missing_rows = [row for row in expected_result.per_user if row["missing_days"] > 0]
    missing_rows.sort(key=lambda r: (-r["missing_days"], r["name"]))

    return {
        "date_from": resolved_from,
        "date_to": resolved_to,
        "results": missing_rows,
    }
