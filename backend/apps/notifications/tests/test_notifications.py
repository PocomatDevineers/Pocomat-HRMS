from datetime import timedelta
from decimal import Decimal
from io import StringIO

import pytest
from django.core.management import call_command
from django.db import transaction
from django.test import override_settings
from django.utils import timezone

from accounts.models import UserRole
from core.services import business_today
from leave_request.services import get_leave_year
from notifications.models import Notification, NotificationType
from notifications.services import notify_many
from projects.models import ProjectMemberRole
from projects.services import add_project_member
from reports.models import ReportReviewStatus, ReportStatus
from tests.factories import (
    create_admin,
    create_daily_report,
    create_department,
    create_leave_balance,
    create_leave_type,
    create_membership,
    create_project,
    create_user,
)


def _next_weekday(start, target_weekday: int):
    days_ahead = (target_weekday - start.weekday()) % 7
    if days_ahead == 0:
        days_ahead = 7
    return start + timedelta(days=days_ahead)


@pytest.mark.django_db
class TestNotificationHooks:
    def test_report_submitted_and_reviewed_hooks_multi_dept_multi_manager_and_admin(
        self, auth_client
    ):
        admin_one = create_admin()
        admin_two = create_admin()
        eng = create_department(name="Engineering", code="NENG")
        ops = create_department(name="Operations", code="NOPS")

        # mgr_shared manages BOTH ENG and OPS -> must receive only ONE notification (deduped!)
        mgr_shared = create_user(role=UserRole.EMPLOYEE, first_name="SharedMgr")
        mgr_eng_2 = create_user(role=UserRole.EMPLOYEE, first_name="CoMgr")
        emp = create_user(role=UserRole.EMPLOYEE, first_name="Emp")

        create_membership(user=mgr_shared, department=eng, is_manager=True)
        create_membership(user=mgr_shared, department=ops, is_manager=True)
        create_membership(user=mgr_eng_2, department=eng, is_manager=True)
        create_membership(user=emp, department=eng, is_manager=False)
        create_membership(user=emp, department=ops, is_manager=False)

        today = business_today()
        report = create_daily_report(author=emp, report_date=today, status=ReportStatus.DRAFT)

        # Submit report -> notifies mgr_shared (once) and mgr_eng_2, NOT emp
        sub_resp = auth_client(emp).post(f"/api/v1/reports/{report.id}/submit")
        assert sub_resp.status_code == 200

        submitted_notifs = Notification.objects.filter(
            type=NotificationType.REPORT_SUBMITTED,
            related_object_type="report",
            related_object_id=report.id,
        )
        assert submitted_notifs.count() == 2
        assert set(submitted_notifs.values_list("recipient_id", flat=True)) == {
            mgr_shared.id,
            mgr_eng_2.id,
        }

        # Review report (needs_changes) -> notifies emp with 'needs_changes', NOT reviewer
        rev_resp = auth_client(mgr_shared).post(
            f"/api/v1/reports/{report.id}/review",
            {"status": ReportReviewStatus.NEEDS_CHANGES, "comment": "Add links"},
            format="json",
        )
        assert rev_resp.status_code == 201
        rev_notifs = Notification.objects.filter(
            type=NotificationType.REPORT_REVIEWED,
            related_object_id=report.id,
        )
        assert rev_notifs.count() == 1
        assert rev_notifs.first().recipient_id == emp.id
        assert "needs_changes" in rev_notifs.first().message

        # Admin author submits report -> notifies peer Admin (admin_two), NEVER admin_one
        admin_rep = create_daily_report(
            author=admin_one, report_date=today, status=ReportStatus.DRAFT
        )
        assert (
            auth_client(admin_one).post(f"/api/v1/reports/{admin_rep.id}/submit").status_code == 200
        )
        admin_sub_notifs = Notification.objects.filter(
            type=NotificationType.REPORT_SUBMITTED,
            related_object_id=admin_rep.id,
        )
        assert list(admin_sub_notifs.values_list("recipient_id", flat=True)) == [admin_two.id]

    def test_leave_hooks_requested_decided_cancelled_no_reason_and_auto_approve_silent(
        self, auth_client
    ):
        admin_one = create_admin()
        admin_two = create_admin()
        eng = create_department(name="Engineering", code="LENG")
        ops = create_department(name="Operations", code="LOPS")

        mgr_a = create_user(role=UserRole.EMPLOYEE, first_name="MgrA")
        mgr_b = create_user(role=UserRole.EMPLOYEE, first_name="MgrB")
        emp = create_user(role=UserRole.EMPLOYEE, first_name="Emp")
        no_dept_emp = create_user(role=UserRole.EMPLOYEE, first_name="Solo")

        create_membership(user=mgr_a, department=eng, is_manager=True)
        create_membership(user=mgr_a, department=ops, is_manager=True)
        create_membership(user=mgr_b, department=eng, is_manager=True)
        create_membership(user=emp, department=eng, is_manager=False)
        create_membership(user=emp, department=ops, is_manager=False)

        lt = create_leave_type(name="Annual Leave", code="NAL", is_paid=True, tracks_balance=True)
        today = business_today()
        mon = _next_weekday(today, 0)
        tue = mon + timedelta(days=1)
        year = get_leave_year(mon)
        for u in (admin_one, mgr_a, emp, no_dept_emp):
            create_leave_balance(user=u, leave_type=lt, year=year, allocated_days=Decimal("10.0"))

        # 1. Pending leave request -> notifies active Admins (admin_one, admin_two); NEVER leaks reason text
        secret_reason = "Private medical appointment at City Hospital"
        req_resp = auth_client(emp).post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason": secret_reason,
            },
            format="json",
        )
        assert req_resp.status_code == 201
        req_id = req_resp.json()["id"]

        req_notifs = Notification.objects.filter(
            type=NotificationType.LEAVE_REQUESTED,
            related_object_type="leave_request",
            related_object_id=req_id,
        )
        assert req_notifs.count() == 2
        assert set(req_notifs.values_list("recipient_id", flat=True)) == {
            admin_one.id,
            admin_two.id,
        }
        for n in req_notifs:
            assert secret_reason not in n.message
            assert "Annual Leave" in n.message
            assert mon.isoformat() in n.message

        # 2. Admin decides leave request with long comment -> notifies requester with short excerpt
        long_comment = "Approved! " + (
            "Please ensure handover docs are updated before leaving. " * 5
        )
        dec_resp = auth_client(admin_one).post(
            f"/api/v1/leave-requests/{req_id}/decide",
            {"decision": "approved", "comment": long_comment},
            format="json",
        )
        assert dec_resp.status_code == 201
        dec_notifs = Notification.objects.filter(
            type=NotificationType.LEAVE_DECIDED,
            related_object_id=req_id,
        )
        assert dec_notifs.count() == 1
        dec_notif = dec_notifs.first()
        assert dec_notif.recipient_id == emp.id
        assert "approved" in dec_notif.message
        assert "..." in dec_notif.message
        assert len(dec_notif.message) < len(long_comment)

        # 3. Cancel approved leave request -> notifies active Admins (admin_one, admin_two), no reason leaked
        cancel_resp = auth_client(emp).post(
            f"/api/v1/leave-requests/{req_id}/cancel",
            {"reason": "Secret cancellation note"},
            format="json",
        )
        assert cancel_resp.status_code == 200
        cancel_notifs = Notification.objects.filter(
            type=NotificationType.LEAVE_CANCELLED,
            related_object_id=req_id,
        )
        assert cancel_notifs.count() == 2
        assert set(cancel_notifs.values_list("recipient_id", flat=True)) == {
            admin_one.id,
            admin_two.id,
        }
        for n in cancel_notifs:
            assert "Secret cancellation note" not in n.message

        # 4. Employee with NO department -> also notifies active Admins
        solo_resp = auth_client(no_dept_emp).post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": tue.isoformat(),
                "end_date": tue.isoformat(),
                "reason": "Personal errands and family visit",
            },
            format="json",
        )
        assert solo_resp.status_code == 201
        solo_notifs = Notification.objects.filter(
            type=NotificationType.LEAVE_REQUESTED,
            related_object_id=solo_resp.json()["id"],
        )
        assert set(solo_notifs.values_list("recipient_id", flat=True)) == {
            admin_one.id,
            admin_two.id,
        }

        # 5. Auto-approved leave (self-approval ON) -> creates ZERO approver notifications
        with override_settings(LEAVE_SELF_APPROVAL_FOR_ADMINS_AND_MANAGERS=True):
            auto_resp = auth_client(mgr_a).post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": tue.isoformat(),
                    "end_date": tue.isoformat(),
                    "reason": "Manager scheduled personal leave",
                },
                format="json",
            )
            assert auto_resp.status_code == 201
            assert (
                Notification.objects.filter(related_object_id=auto_resp.json()["id"]).count() == 0
            )

        # 6. Self-approval OFF (default) for Admin -> notifies peer Admin (admin_two), NOT admin_one
        adm_req = auth_client(admin_one).post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": tue.isoformat(),
                "end_date": tue.isoformat(),
                "reason": "Admin scheduled personal leave",
            },
            format="json",
        )
        assert adm_req.status_code == 201
        adm_notifs = Notification.objects.filter(
            type=NotificationType.LEAVE_REQUESTED,
            related_object_id=adm_req.json()["id"],
        )
        assert list(adm_notifs.values_list("recipient_id", flat=True)) == [admin_two.id]

    def test_project_member_added_and_removed_hooks_and_never_notify_actor(self, auth_client):
        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE)
        project = create_project(created_by=admin, name="Apollo")
        admin_client = auth_client(admin)

        # Adding emp notifies emp (not admin)
        add_resp = admin_client.post(
            f"/api/v1/projects/{project.id}/members",
            {"user_id": str(emp.id), "role_in_project": ProjectMemberRole.MEMBER},
            format="json",
        )
        assert add_resp.status_code == 201
        added_notifs = Notification.objects.filter(
            type=NotificationType.PROJECT_MEMBER_ADDED,
            related_object_type="project",
            related_object_id=project.id,
        )
        assert list(added_notifs.values_list("recipient_id", flat=True)) == [emp.id]

        # Adding self (admin adds admin) creates ZERO notifications
        self_add = admin_client.post(
            f"/api/v1/projects/{project.id}/members",
            {"user_id": str(admin.id), "role_in_project": ProjectMemberRole.LEAD},
            format="json",
        )
        assert self_add.status_code == 201
        assert (
            Notification.objects.filter(
                recipient=admin,
                type=NotificationType.PROJECT_MEMBER_ADDED,
                related_object_id=project.id,
            ).count()
            == 0
        )

        # Removing emp notifies emp (not admin)
        rm_resp = admin_client.delete(f"/api/v1/projects/{project.id}/members/{emp.id}")
        assert rm_resp.status_code == 200
        rm_notifs = Notification.objects.filter(
            type=NotificationType.PROJECT_MEMBER_REMOVED,
            related_object_id=project.id,
        )
        assert list(rm_notifs.values_list("recipient_id", flat=True)) == [emp.id]

    def test_notify_many_deduplication_and_transaction_rollback_leaves_no_notification(self):
        admin = create_admin()
        emp = create_user()
        inactive = create_user(is_active=False)
        project = create_project(created_by=admin, name="Rollback Proj")

        # notify_many deduplicates recipients and excludes actor & inactive users
        created = notify_many(
            recipients=[emp, emp, admin, inactive],
            notification_type=NotificationType.PROJECT_MEMBER_ADDED,
            title="Test",
            message="Dedup test",
            actor=admin,
        )
        assert len(created) == 1
        assert created[0].recipient_id == emp.id

        # Rolled-back transaction leaves zero notifications
        before_count = Notification.objects.count()
        with pytest.raises(RuntimeError), transaction.atomic():
            add_project_member(actor=admin, project=project, user=emp)
            assert Notification.objects.count() == before_count + 1
            raise RuntimeError("Force rollback")
        assert Notification.objects.count() == before_count


@pytest.mark.django_db
class TestNotificationAPIAndPruning:
    def test_list_filters_pagination_unread_count_read_and_404_isolation(
        self, auth_client, django_assert_max_num_queries
    ):
        user_a = create_user()
        user_b = create_user()

        n1 = Notification.objects.create(
            recipient=user_a,
            type=NotificationType.REPORT_REVIEWED,
            title="R1",
            message="Report reviewed",
        )
        n2 = Notification.objects.create(
            recipient=user_a,
            type=NotificationType.PROJECT_MEMBER_ADDED,
            title="P1",
            message="Added to project",
        )
        n3 = Notification.objects.create(
            recipient=user_a,
            type=NotificationType.LEAVE_DECIDED,
            title="L1",
            message="Leave approved",
        )
        other_notif = Notification.objects.create(
            recipient=user_b,
            type=NotificationType.LEAVE_DECIDED,
            title="Other",
            message="Belongs to user B",
        )

        client_a = auth_client(user_a)

        # Unread count in bounded queries (auth + count)
        with django_assert_max_num_queries(2):
            uc = client_a.get("/api/v1/notifications/unread-count")
            assert uc.status_code == 200
            assert uc.json() == {"unread_count": 3}

        # List own notifications in bounded queries, paginated & newest-first
        with django_assert_max_num_queries(3):
            lst = client_a.get("/api/v1/notifications?page_size=2")
            assert lst.status_code == 200
        assert lst.json()["count"] == 3
        assert len(lst.json()["results"]) == 2
        assert lst.json()["results"][0]["id"] == str(n3.id)

        # Filter by type
        by_type = client_a.get(f"/api/v1/notifications?type={NotificationType.REPORT_REVIEWED}")
        assert [r["id"] for r in by_type.json()["results"]] == [str(n1.id)]

        # Mark another user's notification read -> 404
        assert client_a.post(f"/api/v1/notifications/{other_notif.id}/read").status_code == 404

        # Mark n1 read -> is_read=True, read_at set, unread count drops to 2
        mark_one = client_a.post(f"/api/v1/notifications/{n1.id}/read")
        assert mark_one.status_code == 200
        assert mark_one.json()["is_read"] is True
        assert mark_one.json()["read_at"] is not None
        assert client_a.get("/api/v1/notifications/unread-count").json()["unread_count"] == 2

        # Filter by is_read=true
        only_read = client_a.get("/api/v1/notifications?is_read=true")
        assert [r["id"] for r in only_read.json()["results"]] == [str(n1.id)]

        # Read-all marks remaining 2 unread for user_a, leaves user_b untouched
        read_all = client_a.post("/api/v1/notifications/read-all")
        assert read_all.status_code == 200
        assert read_all.json() == {"marked_count": 2}
        assert client_a.get("/api/v1/notifications/unread-count").json()["unread_count"] == 0
        assert Notification.objects.get(pk=n2.id).is_read is True
        assert Notification.objects.get(pk=other_notif.id).is_read is False

    def test_prune_notifications_command_dry_run_and_preserves_unread(self):
        user = create_user()
        old_ts = timezone.now() - timedelta(days=120)

        old_read = Notification.objects.create(
            recipient=user,
            type=NotificationType.REPORT_REVIEWED,
            title="Old Read",
            message="Should be pruned",
            is_read=True,
            read_at=old_ts,
        )
        old_unread = Notification.objects.create(
            recipient=user,
            type=NotificationType.REPORT_REVIEWED,
            title="Old Unread",
            message="Must never be pruned",
            is_read=False,
        )
        recent_read = Notification.objects.create(
            recipient=user,
            type=NotificationType.REPORT_REVIEWED,
            title="Recent Read",
            message="Within retention window",
            is_read=True,
            read_at=timezone.now(),
        )
        Notification.objects.filter(pk__in=[old_read.pk, old_unread.pk]).update(created_at=old_ts)

        # Dry run deletes nothing
        out_dry = StringIO()
        call_command("prune_notifications", "--dry-run", stdout=out_dry)
        assert "1 read notification" in out_dry.getvalue()
        assert Notification.objects.filter(pk=old_read.pk).exists()

        # Real run deletes only old_read; keeps old_unread and recent_read
        out_real = StringIO()
        call_command("prune_notifications", stdout=out_real)
        assert "Deleted 1 read notification" in out_real.getvalue()
        assert not Notification.objects.filter(pk=old_read.pk).exists()
        assert Notification.objects.filter(pk=old_unread.pk).exists()
        assert Notification.objects.filter(pk=recent_read.pk).exists()

    def test_openapi_schema_includes_notification_endpoints(self, api_client):
        resp = api_client.get("/api/schema/?format=json")
        assert resp.status_code == 200
        paths = resp.json()["paths"]
        for expected in (
            "/api/v1/notifications",
            "/api/v1/notifications/unread-count",
            "/api/v1/notifications/{id}/read",
            "/api/v1/notifications/read-all",
        ):
            assert expected in paths, f"Missing OpenAPI path: {expected}"
