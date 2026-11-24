from datetime import timedelta

import pytest
from django.db import IntegrityError, transaction
from django.test import override_settings

from accounts.models import UserRole
from core.models import AuditLog
from core.services import business_today
from reports.models import DailyReport, ReportReview, ReportReviewStatus, ReportStatus
from tests.factories import (
    create_admin,
    create_daily_report,
    create_department,
    create_membership,
    create_project,
    create_project_member,
    create_user,
)


@pytest.mark.django_db
class TestDailyReportsRulesAndLifecycle:
    def test_create_unique_constraint_future_date_and_backfill_window(self, auth_client):
        emp = create_user(role=UserRole.EMPLOYEE)
        client = auth_client(emp)
        today = business_today()

        # Future date rejected
        future_resp = client.post(
            "/api/v1/reports",
            {"report_date": (today + timedelta(days=1)).isoformat(), "content": "Tomorrow's work"},
            format="json",
        )
        assert future_resp.status_code == 400
        assert future_resp.json()["error"]["code"] == "future_report_date"

        # Beyond backfill window (default 1 day -> two days ago) rejected
        too_old = client.post(
            "/api/v1/reports",
            {"report_date": (today - timedelta(days=2)).isoformat(), "content": "Too old"},
            format="json",
        )
        assert too_old.status_code == 400
        assert too_old.json()["error"]["code"] == "report_backfill_window_exceeded"

        # Valid create for yesterday (within 1-day backfill window)
        ok_yesterday = client.post(
            "/api/v1/reports",
            {
                "report_date": (today - timedelta(days=1)).isoformat(),
                "content": "Yesterday's report",
            },
            format="json",
        )
        assert ok_yesterday.status_code == 201

        # Valid create for today
        ok = client.post(
            "/api/v1/reports",
            {"report_date": today.isoformat(), "content": "Built reports app"},
            format="json",
        )
        assert ok.status_code == 201
        assert ok.json()["status"] == ReportStatus.DRAFT

        # Duplicate (author, report_date) blocked by API (409) and DB (IntegrityError)
        dup = client.post(
            "/api/v1/reports",
            {"report_date": today.isoformat(), "content": "Duplicate"},
            format="json",
        )
        assert dup.status_code == 409
        assert dup.json()["error"]["code"] == "report_already_exists"

        with pytest.raises(IntegrityError), transaction.atomic():
            DailyReport.objects.create(author=emp, report_date=today, content="DB dup")

    def test_report_project_must_be_active_membership(self, auth_client):
        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE)
        proj = create_project(created_by=admin, name="Active Proj")
        other_proj = create_project(created_by=admin, name="Other Proj")
        create_project_member(project=proj, user=emp)

        client = auth_client(emp)
        today = business_today()

        # Cannot link a project the author is not an active member of
        bad = client.post(
            "/api/v1/reports",
            {
                "report_date": today.isoformat(),
                "content": "Wrong project",
                "project_id": str(other_proj.id),
            },
            format="json",
        )
        assert bad.status_code == 400
        assert bad.json()["error"]["code"] == "not_project_member"

        # Active project member succeeds
        ok = client.post(
            "/api/v1/reports",
            {
                "report_date": today.isoformat(),
                "content": "Valid project",
                "project_id": str(proj.id),
            },
            format="json",
        )
        assert ok.status_code == 201
        assert ok.json()["project"]["id"] == str(proj.id)

    def test_edit_cutoff_and_needs_changes_resubmit_and_approve_lock(self, auth_client):
        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE)
        emp_client = auth_client(emp)
        admin_client = auth_client(admin)
        today = business_today()

        # Report from yesterday (1 day ago) CAN be edited today (through the end of the next day)
        yesterday_report = create_daily_report(
            author=emp,
            report_date=today - timedelta(days=1),
            content="Yesterday draft",
        )
        next_day_edit = emp_client.patch(
            f"/api/v1/reports/{yesterday_report.id}",
            {"content": "Edited on the next day"},
            format="json",
        )
        assert next_day_edit.status_code == 200
        assert next_day_edit.json()["content"] == "Edited on the next day"

        # Report older than REPORT_EDIT_CUTOFF_DAYS (default 1 -> 2 days ago) cannot be edited
        old_report = create_daily_report(
            author=emp,
            report_date=today - timedelta(days=2),
            content="Old draft",
        )
        cutoff_resp = emp_client.patch(
            f"/api/v1/reports/{old_report.id}",
            {"content": "Late edit"},
            format="json",
        )
        assert cutoff_resp.status_code == 400
        assert cutoff_resp.json()["error"]["code"] == "report_edit_cutoff_exceeded"

        # Custom cutoff override works
        with override_settings(REPORT_EDIT_CUTOFF_DAYS=5):
            ok_override = emp_client.patch(
                f"/api/v1/reports/{old_report.id}",
                {"content": "Allowed with wider cutoff"},
                format="json",
            )
            assert ok_override.status_code == 200

        # Today's report: submit -> needs_changes -> edit -> resubmit -> approve -> locked
        report = create_daily_report(author=emp, report_date=today, content="Initial draft")

        # Submit
        sub1 = emp_client.post(f"/api/v1/reports/{report.id}/submit")
        assert sub1.status_code == 200
        assert sub1.json()["status"] == ReportStatus.SUBMITTED
        assert sub1.json()["review_status"] == "pending"
        assert AuditLog.objects.filter(
            action="report.submitted", target_id=str(report.id), actor=emp
        ).exists()

        # Reviewer requests changes
        rev1 = admin_client.post(
            f"/api/v1/reports/{report.id}/review",
            {"status": ReportReviewStatus.NEEDS_CHANGES, "comment": "Add PR link"},
            format="json",
        )
        assert rev1.status_code == 201
        assert AuditLog.objects.filter(
            action="report.reviewed", target_id=str(report.id), actor=admin
        ).exists()

        # Author can still edit after needs_changes and resubmit to reviewer queue
        edit_after_nc = emp_client.patch(
            f"/api/v1/reports/{report.id}",
            {"content": "Added PR link #42"},
            format="json",
        )
        assert edit_after_nc.status_code == 200
        assert edit_after_nc.json()["review_status"] == ReportReviewStatus.NEEDS_CHANGES

        sub2 = emp_client.post(f"/api/v1/reports/{report.id}/submit")
        assert sub2.status_code == 200
        assert sub2.json()["review_status"] == "pending"

        # Approve -> preserves review history (2 reviews) and locks edits
        rev2 = admin_client.post(
            f"/api/v1/reports/{report.id}/review",
            {"status": ReportReviewStatus.APPROVED, "comment": "LGTM"},
            format="json",
        )
        assert rev2.status_code == 201
        assert ReportReview.objects.filter(report=report).count() == 2

        locked_edit = emp_client.patch(
            f"/api/v1/reports/{report.id}",
            {"content": "Post-approval edit"},
            format="json",
        )
        assert locked_edit.status_code == 409
        assert locked_edit.json()["error"]["code"] == "report_already_approved"

        # /me/reports returns author's reports with full review history
        me_reports = emp_client.get("/api/v1/me/reports")
        assert me_reports.status_code == 200
        assert me_reports.json()["count"] == 3
        today_item = next(r for r in me_reports.json()["results"] if r["id"] == str(report.id))
        assert today_item["review_status"] == ReportReviewStatus.APPROVED
        assert len(today_item["reviews"]) == 2


@pytest.mark.django_db
class TestReviewerResolutionAndTeamQueue:
    def test_multi_department_multi_manager_and_role_differences(self, auth_client):
        admin_one = create_admin()
        admin_two = create_admin()

        eng = create_department(name="Engineering", code="ENG")
        ops = create_department(name="Operations", code="OPS")
        prd = create_department(name="Product", code="PRD")

        eng_mgr_a = create_user(role=UserRole.EMPLOYEE, first_name="EngMgrA")
        eng_mgr_b = create_user(role=UserRole.EMPLOYEE, first_name="EngMgrB")
        ops_mgr = create_user(role=UserRole.EMPLOYEE, first_name="OpsMgr")
        prd_mgr = create_user(role=UserRole.EMPLOYEE, first_name="PrdMgr")

        multi_dept_emp = create_user(role=UserRole.EMPLOYEE, first_name="MultiEmp")
        intern = create_user(role=UserRole.INTERN, first_name="EngIntern")
        student = create_user(role=UserRole.STUDENT, first_name="OpsStudent")

        # Multiple managers in ENG; OPS manager; PRD manager
        create_membership(user=eng_mgr_a, department=eng, is_manager=True)
        create_membership(user=eng_mgr_b, department=eng, is_manager=True)
        create_membership(user=ops_mgr, department=ops, is_manager=True)
        create_membership(user=prd_mgr, department=prd, is_manager=True)

        # multi_dept_emp belongs to BOTH ENG and OPS; admin_one belongs to ENG
        create_membership(user=multi_dept_emp, department=eng, is_manager=False)
        create_membership(user=multi_dept_emp, department=ops, is_manager=False)
        create_membership(user=intern, department=eng, is_manager=False)
        create_membership(user=student, department=ops, is_manager=False)
        create_membership(user=admin_one, department=eng, is_manager=False)

        today = business_today()
        emp_rep = create_daily_report(
            author=multi_dept_emp, report_date=today, status=ReportStatus.SUBMITTED
        )
        intern_rep = create_daily_report(
            author=intern, report_date=today, status=ReportStatus.SUBMITTED
        )
        student_rep = create_daily_report(
            author=student, report_date=today, status=ReportStatus.SUBMITTED
        )
        admin_rep = create_daily_report(
            author=admin_one, report_date=today, status=ReportStatus.SUBMITTED
        )

        # 1. Both ENG co-managers and OPS manager can review multi_dept_emp's report
        r_eng_a = auth_client(eng_mgr_a).post(
            f"/api/v1/reports/{emp_rep.id}/review",
            {"status": ReportReviewStatus.NEEDS_CHANGES, "comment": "From ENG mgr A"},
            format="json",
        )
        assert r_eng_a.status_code == 201

        r_ops = auth_client(ops_mgr).post(
            f"/api/v1/reports/{emp_rep.id}/review",
            {"status": ReportReviewStatus.NEEDS_CHANGES, "comment": "From OPS mgr"},
            format="json",
        )
        assert r_ops.status_code == 201

        r_eng_b = auth_client(eng_mgr_b).post(
            f"/api/v1/reports/{emp_rep.id}/review",
            {"status": ReportReviewStatus.APPROVED, "comment": "Approved by ENG mgr B"},
            format="json",
        )
        assert r_eng_b.status_code == 201

        # 2. PRD manager (unrelated dept) cannot see or review ENG/OPS reports
        assert (
            auth_client(prd_mgr)
            .post(
                f"/api/v1/reports/{intern_rep.id}/review",
                {"status": ReportReviewStatus.APPROVED},
                format="json",
            )
            .status_code
            == 404
        )

        # 3. Admin author's report:
        # - Self-review blocked (403)
        self_rev = auth_client(admin_one).post(
            f"/api/v1/reports/{admin_rep.id}/review",
            {"status": ReportReviewStatus.APPROVED},
            format="json",
        )
        assert self_rev.status_code == 403
        assert self_rev.json()["error"]["code"] == "cannot_review_report"

        # - Non-admin ENG manager CANNOT review Admin's report (not visible -> 404)
        assert (
            auth_client(eng_mgr_a)
            .post(
                f"/api/v1/reports/{admin_rep.id}/review",
                {"status": ReportReviewStatus.APPROVED},
                format="json",
            )
            .status_code
            == 404
        )

        # - Another Admin CAN review Admin's report
        peer_admin_rev = auth_client(admin_two).post(
            f"/api/v1/reports/{admin_rep.id}/review",
            {"status": ReportReviewStatus.APPROVED, "comment": "Peer admin approved"},
            format="json",
        )
        assert peer_admin_rev.status_code == 201

        # 4. Non-manager Employee, Intern, Student get 403 on /reports/team
        for non_mgr in (multi_dept_emp, intern, student):
            assert auth_client(non_mgr).get("/api/v1/reports/team").status_code == 403

        # 5. /reports/team scoping & filters:
        # - ENG manager sees multi_dept_emp & intern (NOT student in OPS, NOT admin_one)
        eng_team = auth_client(eng_mgr_a).get("/api/v1/reports/team")
        assert eng_team.status_code == 200
        assert {r["id"] for r in eng_team.json()["results"]} == {
            str(emp_rep.id),
            str(intern_rep.id),
        }

        # - OPS manager sees multi_dept_emp & student
        ops_team = auth_client(ops_mgr).get("/api/v1/reports/team")
        assert ops_team.status_code == 200
        assert {r["id"] for r in ops_team.json()["results"]} == {
            str(emp_rep.id),
            str(student_rep.id),
        }

        # - Filter by person, date, status, review_status on /reports/team
        filtered = auth_client(ops_mgr).get(
            f"/api/v1/reports/team?person={student.id}&date={today.isoformat()}&status=submitted&review_status=pending"
        )
        assert filtered.status_code == 200
        assert [r["id"] for r in filtered.json()["results"]] == [str(student_rep.id)]

        # - Admin sees all reports authored by others on /reports/team
        admin_team = auth_client(admin_two).get("/api/v1/reports/team")
        assert admin_team.status_code == 200
        assert {r["id"] for r in admin_team.json()["results"]} == {
            str(emp_rep.id),
            str(intern_rep.id),
            str(student_rep.id),
            str(admin_rep.id),
        }

    @pytest.mark.parametrize("role", [UserRole.EMPLOYEE, UserRole.INTERN, UserRole.STUDENT])
    def test_non_manager_cannot_read_or_edit_another_users_report(self, auth_client, role):
        author = create_user(role=UserRole.EMPLOYEE)
        other = create_user(role=role)
        report = create_daily_report(
            author=author, report_date=business_today(), status=ReportStatus.SUBMITTED
        )

        other_client = auth_client(other)
        assert other_client.get(f"/api/v1/reports/{report.id}").status_code == 404
        assert (
            other_client.patch(
                f"/api/v1/reports/{report.id}", {"content": "Tampered"}, format="json"
            ).status_code
            == 404
        )
        assert other_client.get("/api/v1/reports").json()["count"] == 0

    def test_openapi_schema_includes_projects_and_reports_endpoints(self, api_client):
        resp = api_client.get("/api/schema/?format=json")
        assert resp.status_code == 200
        paths = resp.json()["paths"]
        expected = [
            "/api/v1/projects",
            "/api/v1/projects/{id}",
            "/api/v1/projects/{id}/members",
            "/api/v1/projects/{id}/members/{user_id}",
            "/api/v1/me/projects",
            "/api/v1/reports",
            "/api/v1/reports/{id}",
            "/api/v1/reports/{id}/submit",
            "/api/v1/reports/{id}/review",
            "/api/v1/reports/team",
            "/api/v1/me/reports",
        ]
        for path in expected:
            assert path in paths, f"Missing OpenAPI path: {path}"
