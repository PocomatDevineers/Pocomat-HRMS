from datetime import date, datetime, time, timedelta
from decimal import Decimal
from io import StringIO

import pytest
from django.core import mail
from django.core.mail.backends.locmem import EmailBackend as LocmemEmailBackend
from django.core.management import CommandError, call_command
from django.db import IntegrityError, transaction
from django.test import override_settings
from django.utils import timezone

from accounts.models import UserRole
from core.models import AuditLog
from core.services import business_timezone, business_today
from leave_request.models import LeaveRequest, LeaveRequestStatus
from notifications.models import Notification, NotificationType
from reports.models import (
    DailyReport,
    ReportReminderLog,
    ReportReview,
    ReportReviewStatus,
    ReportStatus,
)
from reports.services import send_missing_report_reminders
from tests.factories import (
    create_admin,
    create_daily_report,
    create_department,
    create_holiday,
    create_leave_type,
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

    def test_report_is_editable_and_edit_deadline_at_and_notification_type(
        self, auth_client, monkeypatch
    ):
        dept = create_department(name="ReportPolicyDept", code="REPPOL")
        mgr = create_user(role=UserRole.EMPLOYEE)
        emp = create_user(role=UserRole.EMPLOYEE)
        create_membership(user=mgr, department=dept, is_manager=True)
        create_membership(user=emp, department=dept, is_manager=False)

        report_day = date(2026, 11, 10)
        current_day = report_day
        for mod_path in (
            "core.services.dates.business_today",
            "reports.services.reports.business_today",
        ):
            monkeypatch.setattr(mod_path, lambda: current_day)

        emp_client = auth_client(emp)
        mgr_client = auth_client(mgr)

        create_resp = emp_client.post(
            "/api/v1/reports",
            {
                "report_date": report_day.isoformat(),
                "content": "Initial draft work",
                "status": ReportStatus.DRAFT,
            },
            format="json",
        )
        assert create_resp.status_code == 201
        created = create_resp.json()
        report_id = created["id"]

        expected_deadline = datetime(
            2026, 11, 11, 23, 59, 59, tzinfo=business_timezone()
        )
        assert created["is_editable"] is True
        assert datetime.fromisoformat(created["edit_deadline_at"]) == expected_deadline

        # Next day (report_day + 1): still editable
        current_day = report_day + timedelta(days=1)
        next_day_get = emp_client.get(f"/api/v1/reports/{report_id}").json()
        assert next_day_get["is_editable"] is True
        assert datetime.fromisoformat(next_day_get["edit_deadline_at"]) == expected_deadline
        next_day_patch = emp_client.patch(
            f"/api/v1/reports/{report_id}",
            {"content": "Updated next day"},
            format="json",
        )
        assert next_day_patch.status_code == 200
        assert next_day_patch.json()["is_editable"] is True

        # Day after (report_day + 2): NOT editable
        current_day = report_day + timedelta(days=2)
        expired_get = emp_client.get(f"/api/v1/reports/{report_id}").json()
        assert expired_get["is_editable"] is False
        assert datetime.fromisoformat(expired_get["edit_deadline_at"]) == expected_deadline
        expired_patch = emp_client.patch(
            f"/api/v1/reports/{report_id}",
            {"content": "Too late"},
            format="json",
        )
        assert expired_patch.status_code == 400
        assert expired_patch.json()["error"]["code"] == "report_edit_cutoff_exceeded"

        # Back to same day: submit & approve -> approved report is NOT editable;
        # notifications use related_object_type == "daily_report"
        current_day = report_day
        sub_resp = emp_client.post(f"/api/v1/reports/{report_id}/submit")
        assert sub_resp.status_code == 200
        sub_notifs = Notification.objects.filter(
            type=NotificationType.REPORT_SUBMITTED,
            related_object_id=report_id,
        )
        assert sub_notifs.count() == 1
        assert sub_notifs.first().related_object_type == "daily_report"

        rev_resp = mgr_client.post(
            f"/api/v1/reports/{report_id}/review",
            {"status": ReportReviewStatus.APPROVED, "comment": "Looks good"},
            format="json",
        )
        assert rev_resp.status_code == 201
        rev_notifs = Notification.objects.filter(
            type=NotificationType.REPORT_REVIEWED,
            related_object_id=report_id,
        )
        assert rev_notifs.count() == 1
        assert rev_notifs.first().related_object_type == "daily_report"

        approved_get = emp_client.get(f"/api/v1/reports/{report_id}").json()
        assert approved_get["is_editable"] is False


class SelectiveFailingLocmemBackend(LocmemEmailBackend):
    """Locmem email backend that raises an error for configured recipient addresses."""

    fail_for_recipients: set[str] = set()
    injected_secret: str = ""

    def send_messages(self, email_messages):
        for message in email_messages:
            if any(addr in self.fail_for_recipients for addr in message.recipients()):
                raise RuntimeError(
                    f"SMTP 451 temporary recipient failure (auth={self.injected_secret})"
                )
        return super().send_messages(email_messages)


@pytest.mark.django_db
class TestMissingReportReminders:
    def test_eligibility_rules_draft_vs_submitted_weekends_holidays_leave_employment_and_idempotency(
        self,
    ):
        """Hand-computed eligibility & idempotency checks on controlled dates:
        - Expected without report (employee, intern, half-day leave student) -> 1 email + 1 notification.
        - Draft-only report -> reminded; email/notification contain NO report content, leave info, or other people.
        - Submitted report -> nothing sent (`skipped`).
        - Approved full-day leave -> nothing sent.
        - Before `join_date` or after `end_date` -> nothing sent.
        - Non-expected role (`admin`) or inactive user (`is_active=False`) -> nothing sent.
        - Nothing sent on Saturday, Sunday, or a `Holiday`.
        - Second run sends nothing (`already_sent`).
        - `FRONTEND_BASE_URL` omitted when empty, included when configured.
        """
        # Controlled dates in November 2026:
        # 2026-11-23 = Monday, 2026-11-24 = Tuesday (Holiday),
        # 2026-11-28 = Saturday, 2026-11-29 = Sunday
        mon = date(2026, 11, 23)
        tue_holiday = date(2026, 11, 24)
        sat = date(2026, 11, 28)
        sun = date(2026, 11, 29)
        now_mon_20_15 = datetime.combine(mon, time(20, 15), tzinfo=business_timezone())

        create_holiday(holiday_date=tue_holiday, name="Company Founders Day")
        lt = create_leave_type(name="Casual", code="REM_CAS")

        # Expected & should be reminded (4 users total):
        emp_missing = create_user(
            role=UserRole.EMPLOYEE,
            first_name="Asha",
            email="asha.missing@pocomat.com",
            join_date=date(2026, 1, 1),
        )
        intern_draft = create_user(
            role=UserRole.INTERN,
            first_name="Bikash",
            email="bikash.draft@pocomat.com",
            join_date=date(2026, 11, 1),
        )
        student_half_leave = create_user(
            role=UserRole.STUDENT,
            first_name="Chitra",
            email="chitra.half@pocomat.com",
            join_date=date(2026, 11, 23),  # joins on exact report_date -> included
        )

        # Draft report does NOT count as submitted; secret content must NEVER appear in email/notification
        secret_draft_text = "CONFIDENTIAL_UNSUBMITTED_DRAFT_NOTES_9911"
        create_daily_report(
            author=intern_draft,
            report_date=mon,
            content=secret_draft_text,
            status=ReportStatus.DRAFT,
        )

        # Approved HALF-day leave on `mon` -> still expected & reminded!
        LeaveRequest.objects.create(
            requester=student_half_leave,
            leave_type=lt,
            start_date=mon,
            end_date=mon,
            is_half_day=True,
            reason="Morning clinic visit",
            status=LeaveRequestStatus.APPROVED,
            days_count=Decimal("0.5"),
        )

        # Excluded / skipped users (must receive ZERO emails and ZERO notifications):
        emp_submitted = create_user(
            role=UserRole.EMPLOYEE,
            first_name="Deepak",
            email="deepak.submitted@pocomat.com",
            join_date=date(2026, 1, 1),
        )
        create_daily_report(
            author=emp_submitted,
            report_date=mon,
            content="Completed API endpoints",
            status=ReportStatus.SUBMITTED,
        )

        emp_full_leave = create_user(
            role=UserRole.EMPLOYEE,
            first_name="Esha",
            email="esha.fullleave@pocomat.com",
            join_date=date(2026, 1, 1),
        )
        LeaveRequest.objects.create(
            requester=emp_full_leave,
            leave_type=lt,
            start_date=mon,
            end_date=mon,
            is_half_day=False,
            reason="Full day vacation",
            status=LeaveRequestStatus.APPROVED,
            days_count=Decimal("1.0"),
        )

        emp_future_join = create_user(
            role=UserRole.EMPLOYEE,
            email="future.join@pocomat.com",
            join_date=date(2026, 11, 24),  # starts day AFTER `mon`
        )
        emp_ended = create_user(
            role=UserRole.EMPLOYEE,
            email="past.ended@pocomat.com",
            join_date=date(2026, 1, 1),
        )
        emp_ended.profile.end_date = date(2026, 11, 22)  # ended day BEFORE `mon`
        emp_ended.profile.save(update_fields=["end_date", "updated_at"])
        admin_user = create_admin(
            email="admin.noexpect@pocomat.com",
            join_date=date(2026, 1, 1),
        )
        inactive_emp = create_user(
            role=UserRole.EMPLOYEE,
            email="inactive.emp@pocomat.com",
            is_active=False,
            join_date=date(2026, 1, 1),
        )
        _ = (emp_future_join, emp_ended, admin_user, inactive_emp)

        # 1. Weekend (Saturday & Sunday) and Holiday (Tuesday) send NOTHING
        mail.outbox.clear()
        for non_working in (sat, sun, tue_holiday):
            res_nw = send_missing_report_reminders(
                report_date=non_working,
                now=now_mon_20_15,
                dry_run=False,
            )
            assert res_nw.is_working_day is False
            assert res_nw.sent == 0
        assert len(mail.outbox) == 0
        assert Notification.objects.filter(type=NotificationType.REPORT_REMINDER).count() == 0
        assert ReportReminderLog.objects.count() == 0

        # 2. First run on Monday (`FRONTEND_BASE_URL=""` default empty -> link omitted)
        with override_settings(FRONTEND_BASE_URL=""):
            res1 = send_missing_report_reminders(
                report_date=mon,
                now=now_mon_20_15,
                dry_run=False,
            )

        assert res1.is_working_day is True
        assert res1.sent == 3
        assert res1.already_sent == 0
        assert res1.failed == 0
        assert res1.skipped == 1  # emp_submitted

        expected_recipients = {
            emp_missing.email,
            intern_draft.email,
            student_half_leave.email,
        }
        assert {m.to[0] for m in mail.outbox} == expected_recipients
        assert len(mail.outbox) == 3

        for message in mail.outbox:
            assert message.subject == "Daily report reminder for 2026-11-23"
            assert "2026-11-23" in message.body
            assert "before midnight today" in message.body
            assert "until the end of tomorrow" in message.body
            assert "http" not in message.body  # FRONTEND_BASE_URL empty -> link omitted
            assert len(message.alternatives) == 1
            html_content, mime = message.alternatives[0]
            assert mime == "text/html"
            assert "2026-11-23" in html_content
            assert "<a " not in html_content
            # Never leaks draft/submitted content, leave reasons, or other users' names/emails
            for combined in (message.subject, message.body, html_content):
                assert secret_draft_text not in combined
                assert "Completed API endpoints" not in combined
                assert "Morning clinic visit" not in combined
                assert "Full day vacation" not in combined
                assert "Deepak" not in combined
                assert "Esha" not in combined

        notifs = list(Notification.objects.filter(type=NotificationType.REPORT_REMINDER))
        assert len(notifs) == 3
        assert {n.recipient_id for n in notifs} == {
            emp_missing.id,
            intern_draft.id,
            student_half_leave.id,
        }
        for n in notifs:
            assert "2026-11-23" in n.message
            assert secret_draft_text not in n.message

        # 3. Second run on Monday sends NOTHING (email_sent_at is final)
        res2 = send_missing_report_reminders(
            report_date=mon,
            now=now_mon_20_15 + timedelta(minutes=30),
            dry_run=False,
        )
        assert res2.sent == 0
        assert res2.already_sent == 3
        assert res2.failed == 0
        assert res2.skipped == 1
        assert len(mail.outbox) == 3
        assert Notification.objects.filter(type=NotificationType.REPORT_REMINDER).count() == 3

        # 4. Verify FRONTEND_BASE_URL link inclusion on another working day (Wednesday 2026-11-25)
        wed = date(2026, 11, 25)
        mail.outbox.clear()
        with override_settings(FRONTEND_BASE_URL="https://hrms.pocomat.com/"):
            res_wed = send_missing_report_reminders(
                report_date=wed,
                now=datetime.combine(wed, time(20, 5), tzinfo=business_timezone()),
                dry_run=False,
            )
        assert res_wed.sent >= 3
        assert all("https://hrms.pocomat.com" in m.body for m in mail.outbox)
        assert all(
            '<a href="https://hrms.pocomat.com">' in m.alternatives[0][0] for m in mail.outbox
        )

    def test_partial_email_failure_records_sanitized_error_continues_and_retries_cleanly(self):
        """Simulates an email backend raising for one user's address:
        - Does not block or roll back other users' emails or notifications.
        - Records `email_error` (with SMTP password redacted) and leaves `email_sent_at=None`.
        - Retries ONLY the failed user on the next run, sets `email_sent_at`, clears `email_error`,
          and does not create a duplicate `report_reminder` notification.
        """
        wed = date(2026, 11, 25)
        now_t1 = datetime.combine(wed, time(20, 0), tzinfo=business_timezone())
        now_t2 = datetime.combine(wed, time(20, 20), tzinfo=business_timezone())

        u1 = create_user(
            role=UserRole.EMPLOYEE, email="ok1@pocomat.com", join_date=date(2026, 1, 1)
        )
        u_fail = create_user(
            role=UserRole.EMPLOYEE, email="flaky@pocomat.com", join_date=date(2026, 1, 1)
        )
        u2 = create_user(role=UserRole.INTERN, email="ok2@pocomat.com", join_date=date(2026, 1, 1))

        mail.outbox.clear()
        smtp_secret = "SuperSecretSmtpPass!99"
        SelectiveFailingLocmemBackend.fail_for_recipients = {u_fail.email}
        SelectiveFailingLocmemBackend.injected_secret = smtp_secret

        failing_mailers = {
            "default": {
                "BACKEND": f"{SelectiveFailingLocmemBackend.__module__}.SelectiveFailingLocmemBackend",
            }
        }
        try:
            with override_settings(MAILERS=failing_mailers, SECRET_KEY=smtp_secret):
                out_cmd = StringIO()
                # Also verify management command exits cleanly (code 0) when an email fails
                call_command(
                    "send_report_reminders",
                    "--date",
                    wed.isoformat(),
                    "--force",
                    stdout=out_cmd,
                )
        finally:
            SelectiveFailingLocmemBackend.fail_for_recipients = set()
            SelectiveFailingLocmemBackend.injected_secret = ""

        assert "sent=2, already_sent=0, failed=1, skipped=0" in out_cmd.getvalue()
        assert {m.to[0] for m in mail.outbox} == {u1.email, u2.email}

        # All 3 users got their in-app notification; u1 & u2 have email_sent_at, u_fail has sanitized email_error
        assert Notification.objects.filter(type=NotificationType.REPORT_REMINDER).count() == 3
        log_u1 = ReportReminderLog.objects.get(user=u1, report_date=wed)
        log_u2 = ReportReminderLog.objects.get(user=u2, report_date=wed)
        log_fail = ReportReminderLog.objects.get(user=u_fail, report_date=wed)

        assert log_u1.email_sent_at is not None and log_u1.email_error is None
        assert log_u2.email_sent_at is not None and log_u2.email_error is None
        assert log_fail.email_sent_at is None
        assert log_fail.notification_created is True
        assert log_fail.email_error is not None
        assert "RuntimeError" in log_fail.email_error
        assert smtp_secret not in log_fail.email_error
        assert "[REDACTED]" in log_fail.email_error

        # Next run with healthy locmem backend retries ONLY u_fail, clears email_error, and adds 0 notifications
        retry_res = send_missing_report_reminders(report_date=wed, now=now_t2, dry_run=False)
        assert retry_res.sent == 1
        assert retry_res.already_sent == 2
        assert retry_res.failed == 0
        assert len(mail.outbox) == 3
        assert {m.to[0] for m in mail.outbox} == {u1.email, u2.email, u_fail.email}
        assert Notification.objects.filter(type=NotificationType.REPORT_REMINDER).count() == 3

        log_fail.refresh_from_db()
        assert log_fail.email_sent_at == now_t2
        assert log_fail.email_error is None
        _ = now_t1

    def test_command_time_gate_force_disabled_dry_run_and_bounded_query_count(
        self, monkeypatch, django_assert_max_num_queries
    ):
        """Verifies:
        - Before `REPORT_REMINDER_TIME` (20:00 Asia/Kathmandu), `send_report_reminders` sends nothing
          without `--force` and explains why.
        - `REPORT_REMINDER_ENABLED=False` sends nothing (even with `--force`) and explains why.
        - `--dry-run` lists who would be reminded without writing any DB rows or sending emails.
        - Invalid `--date` raises `CommandError`.
        - Query count of `send_missing_report_reminders` is strictly bounded (`<= 10` queries)
          regardless of whether there are 2 users or 20 users.
        """
        thu = date(2026, 11, 26)
        before_cutoff = datetime.combine(thu, time(19, 45), tzinfo=business_timezone())
        after_cutoff = datetime.combine(thu, time(20, 5), tzinfo=business_timezone())

        users = [
            create_user(
                role=UserRole.EMPLOYEE,
                email=f"emp{i:02d}@pocomat.com",
                join_date=date(2026, 1, 1),
            )
            for i in range(20)
        ]
        mail.outbox.clear()

        with pytest.raises(CommandError):
            call_command("send_report_reminders", "--date", "not-a-date", stdout=StringIO())

        # 1. Before REPORT_REMINDER_TIME (19:45 < 20:00) without --force -> sends nothing
        monkeypatch.setattr(timezone, "now", lambda: before_cutoff)
        out_early = StringIO()
        call_command("send_report_reminders", stdout=out_early)
        assert "before REPORT_REMINDER_TIME (20:00)" in out_early.getvalue()
        assert len(mail.outbox) == 0
        assert ReportReminderLog.objects.count() == 0
        assert Notification.objects.count() == 0

        # 2. REPORT_REMINDER_ENABLED=False -> sends nothing even with --force
        with override_settings(REPORT_REMINDER_ENABLED=False):
            out_disabled = StringIO()
            call_command("send_report_reminders", "--force", stdout=out_disabled)
            assert "REPORT_REMINDER_ENABLED is false" in out_disabled.getvalue()
            assert len(mail.outbox) == 0
            assert ReportReminderLog.objects.count() == 0

        # 3. --dry-run (with --force at 19:45) -> lists users, writes & sends nothing, <= 5 queries
        out_dry = StringIO()
        with django_assert_max_num_queries(5):
            call_command("send_report_reminders", "--dry-run", "--force", stdout=out_dry)
        dry_text = out_dry.getvalue()
        assert "[DRY RUN] Would remind 20 user(s)" in dry_text
        assert users[0].email in dry_text
        assert len(mail.outbox) == 0
        assert ReportReminderLog.objects.count() == 0
        assert Notification.objects.count() == 0

        # 4. At 20:05 (>= REPORT_REMINDER_TIME) without --force -> sends all 20 in <= 10 SQL queries!
        monkeypatch.setattr(timezone, "now", lambda: after_cutoff)
        out_real = StringIO()
        with django_assert_max_num_queries(10):
            call_command("send_report_reminders", stdout=out_real)

        assert "sent=20, already_sent=0, failed=0, skipped=0" in out_real.getvalue()
        assert len(mail.outbox) == 20
        assert (
            ReportReminderLog.objects.filter(report_date=thu, email_sent_at__isnull=False).count()
            == 20
        )
        assert Notification.objects.filter(type=NotificationType.REPORT_REMINDER).count() == 20

        # Second run for all 20 users uses <= 5 SQL queries and sends 0
        with django_assert_max_num_queries(5):
            call_command("send_report_reminders", stdout=StringIO())
        assert len(mail.outbox) == 20
