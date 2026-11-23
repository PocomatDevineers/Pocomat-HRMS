import json
from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from accounts.models import UserRole
from core.services import business_today
from leave_request.models import LeaveRequest, LeaveRequestStatus
from leave_request.services import get_leave_year
from projects.models import ProjectStatus
from reports.models import ReportReviewStatus, ReportStatus
from tests.factories import (
    create_admin,
    create_daily_report,
    create_department,
    create_holiday,
    create_leave_type,
    create_membership,
    create_project,
    create_project_member,
    create_report_review,
    create_user,
)

ALL_ANALYTICS_ENDPOINTS = [
    "/api/v1/analytics/overview",
    "/api/v1/analytics/leave",
    "/api/v1/analytics/reports",
    "/api/v1/analytics/projects",
    "/api/v1/analytics/departments",
    "/api/v1/analytics/reports/missing",
]


@pytest.mark.django_db
class TestAnalyticsAccessAndValidation:
    @pytest.mark.parametrize("role", [UserRole.EMPLOYEE, UserRole.INTERN, UserRole.STUDENT])
    def test_non_admin_non_manager_roles_get_403_on_all_endpoints(self, auth_client, role):
        user = create_user(role=role)
        client = auth_client(user)
        for url in ALL_ANALYTICS_ENDPOINTS:
            resp = client.get(url)
            assert resp.status_code == 403, f"Expected 403 on {url}, got {resp.status_code}"
            assert resp.json()["error"]["code"] == "permission_denied"

    def test_manager_cannot_query_unmanaged_department_gets_403(self, auth_client):
        eng = create_department(name="Engineering", code="AENG")
        ops = create_department(name="Operations", code="AOPS")
        mgr = create_user(role=UserRole.EMPLOYEE)
        create_membership(user=mgr, department=eng, is_manager=True)

        mgr_client = auth_client(mgr)
        for url in ALL_ANALYTICS_ENDPOINTS:
            ok = mgr_client.get(f"{url}?department_id={eng.id}")
            assert ok.status_code == 200
            denied = mgr_client.get(f"{url}?department_id={ops.id}")
            assert denied.status_code == 403
            assert denied.json()["error"]["code"] == "permission_denied"

    def test_date_range_validation_and_max_cap(self, auth_client):
        admin = create_admin()
        client = auth_client(admin)

        # Inverted range -> 400 invalid_date_range
        inv = client.get("/api/v1/analytics/reports?date_from=2026-11-10&date_to=2026-11-05")
        assert inv.status_code == 400
        assert inv.json()["error"]["code"] == "invalid_date_range"

        # Range > 366 days -> 400 date_range_too_large
        too_wide = client.get("/api/v1/analytics/leave?date_from=2025-01-01&date_to=2026-01-02")
        assert too_wide.status_code == 400
        assert too_wide.json()["error"]["code"] == "date_range_too_large"

        # Invalid date format -> 400 validation_error
        bad_fmt = client.get("/api/v1/analytics/departments?date_from=not-a-date")
        assert bad_fmt.status_code == 400
        assert bad_fmt.json()["error"]["code"] == "validation_error"

    def test_empty_data_returns_zeros_without_errors(self, auth_client):
        admin = create_admin()
        client = auth_client(admin)

        ov = client.get("/api/v1/analytics/overview")
        assert ov.status_code == 200
        assert ov.json()["headcount_total"] == 1
        assert ov.json()["active_projects_count"] == 0
        assert ov.json()["pending_leave_requests_count"] == 0
        assert ov.json()["reports_today"]["expected_count"] == 0
        assert ov.json()["reports_today"]["submission_rate"] == 0.0

        lv = client.get("/api/v1/analytics/leave")
        assert lv.status_code == 200
        assert lv.json()["by_leave_type"] == []
        assert lv.json()["by_month"] == []

        rep = client.get("/api/v1/analytics/reports")
        assert rep.status_code == 200
        assert rep.json()["total_expected"] == 0
        assert rep.json()["average_review_turnaround_hours"] is None

        proj = client.get("/api/v1/analytics/projects")
        assert proj.status_code == 200
        assert proj.json()["total_projects"] == 0
        assert proj.json()["no_reports_last_14_days"] == []

        depts = client.get("/api/v1/analytics/departments")
        assert depts.status_code == 200
        assert depts.json()["departments"] == []

        missing = client.get("/api/v1/analytics/reports/missing")
        assert missing.status_code == 200
        assert missing.json()["results"] == []


@pytest.mark.django_db
class TestAnalyticsExpectedReportsAndAggregates:
    def test_expected_reports_edge_cases_and_no_sensitive_text(self, auth_client):
        """Hand-computed expected report days over a fixed 7-day past window:
        Mon..Sun where Saturday is weekly off and Wednesday is a Holiday.
        Working days in [Mon..Sun] = Mon, Tue, Thu, Fri, Sun (5 working days).
        """
        admin = create_admin()
        eng = create_department(name="Engineering", code="EENG")
        ops = create_department(name="Operations", code="EOPS")

        today = business_today()
        # Find the most recent Monday strictly at least 7 days in the past so Mon..Sun are all <= today
        anchor = today - timedelta(days=10)
        monday = anchor - timedelta(days=anchor.weekday())
        tuesday = monday + timedelta(days=1)
        wednesday = monday + timedelta(days=2)  # Holiday
        thursday = monday + timedelta(days=3)
        sunday = monday + timedelta(days=6)
        future_day = today + timedelta(days=5)

        create_holiday(holiday_date=wednesday, name="Midweek Holiday")
        lt_annual = create_leave_type(name="Annual", code="EAL")

        # 1. Full-time employee employed all week:
        #    - Full-day approved leave on Tuesday (excluded)
        #    - Half-day approved leave on Thursday (STILL expected!)
        #    -> Expected days = {Mon, Thu, Fri, Sun} = 4
        #    -> Submits Mon, Thu (2 submitted, 2 missing)
        emp_full = create_user(
            role=UserRole.EMPLOYEE,
            first_name="Full",
            last_name="Emp",
            join_date=monday - timedelta(days=30),
        )
        create_membership(user=emp_full, department=eng, start_date=monday - timedelta(days=30))
        LeaveRequest.objects.create(
            requester=emp_full,
            leave_type=lt_annual,
            start_date=tuesday,
            end_date=tuesday,
            is_half_day=False,
            reason="SECRET_LEAVE_REASON_TEXT",
            status=LeaveRequestStatus.APPROVED,
            days_count=Decimal("1.0"),
            leave_year=get_leave_year(tuesday),
        )
        LeaveRequest.objects.create(
            requester=emp_full,
            leave_type=lt_annual,
            start_date=thursday,
            end_date=thursday,
            is_half_day=True,
            reason="SECRET_HALF_DAY_REASON",
            status=LeaveRequestStatus.APPROVED,
            days_count=Decimal("0.5"),
            leave_year=get_leave_year(thursday),
        )
        r_mon = create_daily_report(
            author=emp_full,
            report_date=monday,
            content="SECRET_REPORT_CONTENT_MON",
            status=ReportStatus.SUBMITTED,
            submitted_at=datetime(2026, 11, 10, 10, 0, tzinfo=UTC),
        )
        create_report_review(
            report=r_mon,
            reviewer=admin,
            status=ReportReviewStatus.APPROVED,
            comment="SECRET_REVIEW_COMMENT",
            reviewed_at=datetime(2026, 11, 10, 12, 30, tzinfo=UTC),  # 2.5h turnaround
        )
        create_daily_report(
            author=emp_full,
            report_date=thursday,
            content="SECRET_REPORT_CONTENT_THU",
            status=ReportStatus.SUBMITTED,
            submitted_at=timezone.now(),
        )

        # 2. Intern joined mid-range on Thursday -> Expected = {Thu, Fri, Sun} = 3; submits 0 -> 3 missing
        intern_mid = create_user(
            role=UserRole.INTERN,
            first_name="Mid",
            last_name="Intern",
            join_date=thursday,
        )
        create_membership(user=intern_mid, department=eng, start_date=thursday)

        # 3. Offboarded student (is_active=False, profile.end_date=Tuesday)
        #    Employment window ended Tuesday -> historical Mon, Tue ARE expected (2), Thu/Fri/Sun NOT expected!
        #    Submits Mon (1 submitted, 1 missing)
        student_left = create_user(
            role=UserRole.STUDENT,
            first_name="Left",
            last_name="Student",
            is_active=False,
            join_date=monday - timedelta(days=20),
        )
        student_left.profile.end_date = tuesday
        student_left.profile.save(update_fields=["end_date"])
        create_membership(
            user=student_left,
            department=ops,
            start_date=monday - timedelta(days=20),
            end_date=tuesday,
        )
        create_daily_report(
            author=student_left,
            report_date=monday,
            content="SECRET_STUDENT_REPORT",
            status=ReportStatus.SUBMITTED,
            submitted_at=timezone.now(),
        )

        # 4. Admin is NOT expected to submit reports (excluded by ANALYTICS_REPORT_EXPECTED_ROLES)
        create_membership(user=admin, department=eng, start_date=monday - timedelta(days=30))

        # Query [monday .. future_day] — future days must NOT be counted as expected!
        admin_client = auth_client(admin)
        rep_resp = admin_client.get(
            f"/api/v1/analytics/reports?date_from={monday.isoformat()}&date_to={sunday.isoformat()}"
        )
        assert rep_resp.status_code == 200
        rep_data = rep_resp.json()
        # Total expected = 4 (emp_full) + 3 (intern_mid) + 2 (student_left) = 9
        # Total submitted = 2 (emp_full) + 0 (intern_mid) + 1 (student_left) = 3
        assert rep_data["total_expected"] == 9
        assert rep_data["total_submitted"] == 3
        assert rep_data["overall_submission_rate"] == round(3 / 9, 4)
        # 2 reports waiting for review (emp_full's Thu + student_left's Mon)
        assert rep_data["waiting_for_review_count"] == 2
        # 1 reviewed report with 2.5h turnaround
        assert rep_data["average_review_turnaround_hours"] == 2.5

        # Missing reports endpoint: verify exact per-person counts & NO sensitive text
        miss_resp = admin_client.get(
            f"/api/v1/analytics/reports/missing?date_from={monday.isoformat()}&date_to={sunday.isoformat()}"
        )
        assert miss_resp.status_code == 200
        by_uid = {row["user_id"]: row for row in miss_resp.json()["results"]}
        assert by_uid[str(emp_full.id)]["expected_days"] == 4
        assert by_uid[str(emp_full.id)]["submitted_days"] == 2
        assert by_uid[str(emp_full.id)]["missing_days"] == 2
        assert by_uid[str(intern_mid.id)]["expected_days"] == 3
        assert by_uid[str(intern_mid.id)]["missing_days"] == 3
        assert by_uid[str(student_left.id)]["expected_days"] == 2
        assert by_uid[str(student_left.id)]["missing_days"] == 1
        assert str(admin.id) not in by_uid

        # Future-only range yields 0 expected days
        fut_resp = admin_client.get(
            f"/api/v1/analytics/reports?date_from={future_day.isoformat()}&date_to={(future_day + timedelta(days=3)).isoformat()}"
        )
        assert fut_resp.status_code == 200
        assert fut_resp.json()["total_expected"] == 0

        # Verify NO sensitive text leaks across ANY analytics endpoint
        for url in ALL_ANALYTICS_ENDPOINTS:
            body_text = json.dumps(
                admin_client.get(
                    f"{url}?date_from={monday.isoformat()}&date_to={sunday.isoformat()}"
                ).json()
            )
            for secret in (
                "SECRET_LEAVE_REASON_TEXT",
                "SECRET_HALF_DAY_REASON",
                "SECRET_REPORT_CONTENT_MON",
                "SECRET_REVIEW_COMMENT",
                "SECRET_STUDENT_REPORT",
            ):
                assert secret not in body_text, f"Sensitive text {secret} leaked in {url}"

    def test_all_endpoints_aggregates_manager_scoping_and_bounded_query_counts(
        self, auth_client, django_assert_max_num_queries
    ):
        admin = create_admin()
        eng = create_department(name="Engineering", code="QENG")
        ops = create_department(name="Operations", code="QOPS")

        eng_mgr = create_user(role=UserRole.EMPLOYEE, first_name="EngMgr")
        eng_emp = create_user(role=UserRole.EMPLOYEE, first_name="EngEmp")
        eng_intern = create_user(role=UserRole.INTERN, first_name="EngIntern")
        ops_emp = create_user(role=UserRole.EMPLOYEE, first_name="OpsEmp")

        create_membership(user=eng_mgr, department=eng, is_manager=True)
        create_membership(user=eng_emp, department=eng)
        create_membership(user=eng_intern, department=eng)
        create_membership(user=ops_emp, department=ops)

        p_active_recent = create_project(
            created_by=admin, name="Active Recent", status=ProjectStatus.ACTIVE, department=eng
        )
        p_active_stale = create_project(
            created_by=admin, name="Active Stale", status=ProjectStatus.ACTIVE, department=eng
        )
        p_ops = create_project(
            created_by=admin, name="Ops Project", status=ProjectStatus.ON_HOLD, department=ops
        )
        create_project_member(project=p_active_recent, user=eng_emp)
        create_project_member(project=p_active_recent, user=eng_intern)
        create_project_member(project=p_active_stale, user=eng_emp)
        create_project_member(project=p_ops, user=ops_emp)

        today = business_today()
        create_daily_report(
            author=eng_emp,
            report_date=today,
            project=p_active_recent,
            status=ReportStatus.SUBMITTED,
        )

        lt_al = create_leave_type(name="Annual", code="QAL")
        LeaveRequest.objects.create(
            requester=eng_intern,
            leave_type=lt_al,
            start_date=today,
            end_date=today,
            status=LeaveRequestStatus.APPROVED,
            days_count=Decimal("1.0"),
            leave_year=get_leave_year(today),
        )
        LeaveRequest.objects.create(
            requester=ops_emp,
            leave_type=lt_al,
            start_date=today + timedelta(days=2),
            end_date=today + timedelta(days=3),
            status=LeaveRequestStatus.PENDING,
            days_count=Decimal("2.0"),
            leave_year=get_leave_year(today),
        )

        # Manager sees only ENG projects (2), ENG headcount (3), ENG pending leave (0)
        mgr_client = auth_client(eng_mgr)
        ov_mgr = mgr_client.get("/api/v1/analytics/overview").json()
        assert ov_mgr["headcount_total"] == 3
        assert ov_mgr["active_projects_count"] == 2
        assert ov_mgr["pending_leave_requests_count"] == 0
        assert ov_mgr["on_leave_today_count"] == 1

        proj_mgr = mgr_client.get("/api/v1/analytics/projects").json()
        assert proj_mgr["total_projects"] == 2
        assert [p["name"] for p in proj_mgr["no_reports_last_14_days"]] == ["Active Stale"]

        depts_mgr = mgr_client.get("/api/v1/analytics/departments").json()
        assert [d["code"] for d in depts_mgr["departments"]] == ["QENG"]
        assert depts_mgr["departments"][0]["headcount"] == 3

        # Admin sees both departments and bounded query counts on all 6 endpoints
        admin_client = auth_client(admin)
        with django_assert_max_num_queries(12):
            assert admin_client.get("/api/v1/analytics/overview").status_code == 200
        with django_assert_max_num_queries(10):
            lv = admin_client.get("/api/v1/analytics/leave")
            assert lv.status_code == 200
            assert lv.json()["pending_requests_count"] == 1
        with django_assert_max_num_queries(12):
            assert admin_client.get("/api/v1/analytics/reports").status_code == 200
        with django_assert_max_num_queries(6):
            pr = admin_client.get("/api/v1/analytics/projects")
            assert pr.status_code == 200
            assert pr.json()["total_projects"] == 3
        with django_assert_max_num_queries(12):
            dp = admin_client.get("/api/v1/analytics/departments")
            assert dp.status_code == 200
            assert len(dp.json()["departments"]) == 2
        with django_assert_max_num_queries(10):
            assert admin_client.get("/api/v1/analytics/reports/missing").status_code == 200

    def test_openapi_schema_includes_all_analytics_endpoints(self, api_client):
        resp = api_client.get("/api/schema/?format=json")
        assert resp.status_code == 200
        paths = resp.json()["paths"]
        for url in ALL_ANALYTICS_ENDPOINTS:
            assert url in paths, f"Missing OpenAPI path: {url}"
