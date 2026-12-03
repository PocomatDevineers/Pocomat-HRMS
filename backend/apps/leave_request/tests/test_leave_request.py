import hashlib
import re
from calendar import monthrange
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from io import StringIO
from pathlib import Path

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import CommandError, call_command
from django.test import override_settings
from django.utils import timezone

from accounts.models import UserRole
from core.models import AuditLog
from core.services import business_timezone, business_today
from leave_request.models import (
    LeaveBalance,
    LeaveDecision,
    LeaveDecisionImmutableError,
    LeaveDocument,
    LeaveDocumentImmutableError,
    LeaveReasonCategory,
    LeaveRequest,
    LeaveRequestAllocation,
    LeaveRequestStatus,
    LeaveType,
)
from leave_request.services import add_months, ensure_monthly_balances, format_month, month_start
from notifications.models import Notification, NotificationType
from tests.factories import (
    create_admin,
    create_department,
    create_holiday,
    create_leave_balance,
    create_leave_type,
    create_membership,
    create_user,
)


def _next_weekday(start: date, target_weekday: int) -> date:
    """Return the first date strictly after `start` matching `target_weekday` (0=Mon..6=Sun)."""
    days_ahead = (target_weekday - start.weekday()) % 7
    if days_ahead == 0:
        days_ahead = 7
    return start + timedelta(days=days_ahead)


def _future_same_month_monday(today: date) -> date:
    """Return a future Monday such that Monday..Friday all fall within the same calendar month."""
    mon = _next_weekday(today, 0)
    if (mon + timedelta(days=4)).month != mon.month:
        mon = _next_weekday(mon + timedelta(days=4), 0)
    return mon


@pytest.mark.django_db
class TestLeaveDayCountingAndValidation:
    def test_working_day_counting_with_weekends_holidays_half_days_and_zero_days(self, auth_client):
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(
            name="Casual",
            code="AL",
            is_paid=True,
            tracks_balance=True,
            monthly_allowance=Decimal("5.0"),
        )
        today = business_today()

        # Pick a future Friday..Wednesday span (Fri, Sat[off], Sun[off], Mon, Tue[holiday], Wed)
        friday = _next_weekday(today, 4)
        saturday = friday + timedelta(days=1)
        sunday = friday + timedelta(days=2)
        monday = friday + timedelta(days=3)
        tuesday = friday + timedelta(days=4)
        wednesday = friday + timedelta(days=5)

        # Mark Tuesday as a Holiday -> Fri..Tue has 2 working days (Fri & Mon; Sat/Sun=weekly off, Tue=holiday)
        create_holiday(holiday_date=tuesday, name="Test Holiday")

        client = auth_client(emp)

        # Zero working days (Saturday..Sunday weekend) -> rejected
        zero_resp = client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": saturday.isoformat(),
                "end_date": sunday.isoformat(),
                "reason_category": "other",
                "reason": "Weekend off test request",
            },
            format="json",
        )
        assert zero_resp.status_code == 400
        assert zero_resp.json()["error"]["code"] == "zero_working_days"

        # Half-day with start != end -> rejected
        bad_half = client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": friday.isoformat(),
                "end_date": monday.isoformat(),
                "is_half_day": True,
                "reason_category": "other",
                "reason": "Invalid multi-day half-day request",
            },
            format="json",
        )
        assert bad_half.status_code == 400
        assert bad_half.json()["error"]["code"] == "invalid_half_day"

        # Multi-day span excludes Saturday & Sunday (weekly off) and Tuesday (holiday) -> 2.0 days
        ok_multi = client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": friday.isoformat(),
                "end_date": tuesday.isoformat(),
                "reason_category": "other",
                "reason": "Family event and travel",
            },
            format="json",
        )
        assert ok_multi.status_code == 201
        assert ok_multi.json()["days_count"] == "2.0"
        assert sum(Decimal(a["days"]) for a in ok_multi.json()["allocations"]) == Decimal("2.0")

        # Valid half-day on Wednesday -> 0.5 days and 0.5 allocation
        ok_half = client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": wednesday.isoformat(),
                "end_date": wednesday.isoformat(),
                "is_half_day": True,
                "reason_category": "other",
                "reason": "Half-day dental checkup",
            },
            format="json",
        )
        assert ok_half.status_code == 201
        assert ok_half.json()["days_count"] == "0.5"
        assert ok_half.json()["allocations"] == [{"month": format_month(wednesday), "days": "0.5"}]

    def test_backdate_limit_and_leave_year_boundary_crossing(self, auth_client):
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(
            name="Casual",
            code="UL",
            is_paid=True,
            tracks_balance=True,
            monthly_allowance=Decimal("5.0"),
        )
        client = auth_client(emp)
        today = business_today()

        # Beyond LEAVE_MAX_BACKDATE_DAYS (default 7) -> rejected
        old_day = today - timedelta(days=8)
        backdate_resp = client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": old_day.isoformat(),
                "end_date": old_day.isoformat(),
                "reason_category": "other",
                "reason": "Backdated beyond max window",
            },
            format="json",
        )
        assert backdate_resp.status_code == 400
        assert backdate_resp.json()["error"]["code"] == "leave_backdate_limit_exceeded"

        # Crossing calendar year boundary (Dec 30 -> Jan 4) is now allowed and splits allocations by month
        next_dec = date(today.year, 12, 30)
        if next_dec < today:
            next_dec = date(today.year + 1, 12, 30)
        jan_end = date(next_dec.year + 1, 1, 4)
        cross_resp = client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": next_dec.isoformat(),
                "end_date": jan_end.isoformat(),
                "reason_category": "other",
                "reason": "Cross year boundary request allowed",
            },
            format="json",
        )
        assert cross_resp.status_code == 201
        alloc_months = [a["month"] for a in cross_resp.json()["allocations"]]
        assert alloc_months == [f"{next_dec.year:04d}-12", f"{next_dec.year + 1:04d}-01"]

    def test_leave_year_start_month_7_shifts_year_and_blocks_boundary_crossing(self, auth_client):
        """Replaces the old fiscal year boundary test with monthly boundary & no-borrowing rules."""
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(
            name="Personal",
            code="FAL",
            is_paid=True,
            tracks_balance=True,
            monthly_allowance=Decimal("1.0"),
            carries_over=False,
        )
        client = auth_client(emp)
        today = business_today()
        target_year = today.year + 1

        june_month = date(target_year, 6, 1)
        july_month = date(target_year, 7, 1)

        # Ensure June has 0.0 allocated and July has 5.0 allocated -> no borrowing from July into June!
        create_leave_balance(
            user=emp,
            leave_type=lt,
            period_start=june_month,
            allocated_days=Decimal("0.0"),
        )
        create_leave_balance(
            user=emp,
            leave_type=lt,
            period_start=july_month,
            allocated_days=Decimal("5.0"),
        )

        # Request spanning June 29 -> July 2 fails because June has 0.0 remaining (even though July has 5.0)
        cross_short = client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": date(target_year, 6, 29).isoformat(),
                "end_date": date(target_year, 7, 2).isoformat(),
                "reason_category": "other",
                "reason": "Crossing June into July when June is empty",
            },
            format="json",
        )
        assert cross_short.status_code == 400
        assert cross_short.json()["error"]["code"] == "insufficient_leave_balance"
        assert LeaveRequestAllocation.objects.filter(leave_balance__user=emp).count() == 0

        # Request purely in July succeeds because July has 5.0
        july_day = _next_weekday(date(target_year, 7, 10), 0)
        july_req = client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": july_day.isoformat(),
                "end_date": july_day.isoformat(),
                "reason_category": "other",
                "reason": "July request in target month",
            },
            format="json",
        )
        assert july_req.status_code == 201
        assert july_req.json()["allocations"] == [
            {"month": format_month(july_month), "days": "1.0"}
        ]

    def test_custom_weekly_off_days_and_backdate_override(self, auth_client):
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(name="Unpaid", code="CL", is_paid=False, tracks_balance=False)
        client = auth_client(emp)
        today = business_today()

        # Weekly off Sat + Sun ([5, 6]): Fri..Mon counts 2 working days (Fri, Mon)
        friday = _next_weekday(today, 4)
        monday = friday + timedelta(days=3)

        with override_settings(LEAVE_WEEKLY_OFF_DAYS=[5, 6]):
            resp = client.post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": friday.isoformat(),
                    "end_date": monday.isoformat(),
                    "reason_category": "other",
                    "reason": "Weekend span working day count",
                },
                format="json",
            )
            assert resp.status_code == 201
            assert resp.json()["days_count"] == "2.0"

        # Custom LEAVE_MAX_BACKDATE_DAYS=3: 4 days ago rejected, 1 working day ago allowed
        with override_settings(LEAVE_MAX_BACKDATE_DAYS=3):
            too_far = today - timedelta(days=4)
            bad = client.post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": too_far.isoformat(),
                    "end_date": too_far.isoformat(),
                    "reason_category": "other",
                    "reason": "Too far backdated leave",
                },
                format="json",
            )
            assert bad.status_code == 400
            assert bad.json()["error"]["code"] == "leave_backdate_limit_exceeded"

            # Find a working day within the last 3 days (skip Sat=5, Sun=6)
            recent = today - timedelta(days=1)
            while recent.weekday() in (5, 6):
                recent -= timedelta(days=1)
            ok = client.post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": recent.isoformat(),
                    "end_date": recent.isoformat(),
                    "reason_category": "other",
                    "reason": "Recent backdated leave within window",
                },
                format="json",
            )
            assert ok.status_code == 201


@pytest.mark.django_db
class TestLeaveBalancesReservationOverlapAndCancel:
    def test_balance_reservation_approval_rejection_cancel_and_overlap(
        self, auth_client, django_assert_max_num_queries
    ):
        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(
            name="Casual",
            code="AL",
            is_paid=True,
            tracks_balance=True,
            monthly_allowance=Decimal("1.0"),
            carries_over=False,
        )
        lt_untracked = create_leave_type(
            name="Unpaid", code="UL", is_paid=False, tracks_balance=False
        )

        today = business_today()
        mon1 = _future_same_month_monday(today)
        tue1 = mon1 + timedelta(days=1)
        wed1 = mon1 + timedelta(days=2)
        thu1 = mon1 + timedelta(days=3)
        target_period = mon1.replace(day=1)
        target_month_str = format_month(target_period)

        emp_client = auth_client(emp)
        admin_client = auth_client(admin)

        # 1. Zero balance row when tracks_balance=True -> rejected with month breakdown
        bal_obj = create_leave_balance(
            user=emp,
            leave_type=lt,
            period_start=target_period,
            allocated_days=Decimal("0.0"),
        )
        no_bal = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon1.isoformat(),
                "end_date": mon1.isoformat(),
                "reason_category": "other",
                "reason": "Request without sufficient balance",
            },
            format="json",
        )
        assert no_bal.status_code == 400
        assert no_bal.json()["error"]["code"] == "insufficient_leave_balance"
        assert no_bal.json()["error"]["details"]["months"] == [
            {"month": target_month_str, "requested": "1.0", "remaining": "0.0"}
        ]

        # 2. Untracked leave type (tracks_balance=False) succeeds with empty allocations
        untracked = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt_untracked.id),
                "start_date": thu1.isoformat(),
                "end_date": thu1.isoformat(),
                "reason_category": "other",
                "reason": "Untracked unpaid leave day",
            },
            format="json",
        )
        assert untracked.status_code == 201
        assert untracked.json()["allocations"] == []
        emp_client.post(f"/api/v1/leave-requests/{untracked.json()['id']}/cancel")

        # 3. Set allocated_days to 2.0 for target month
        bal_obj.allocated_days = Decimal("2.0")
        bal_obj.save(update_fields=["allocated_days", "updated_at"])

        # Submit 1.0 day (mon1) -> pending allocation reserves 1.0 day, remaining = 1.0
        r1 = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon1.isoformat(),
                "end_date": mon1.isoformat(),
                "reason_category": "other",
                "reason": "Planned casual leave day 1",
            },
            format="json",
        )
        assert r1.status_code == 201
        r1_id = r1.json()["id"]
        assert r1.json()["allocations"] == [{"month": target_month_str, "days": "1.0"}]
        assert AuditLog.objects.filter(action="leave_request.submitted", target_id=r1_id).exists()

        # Overlapping request on mon1 -> 409 leave_request_overlap
        overlap = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon1.isoformat(),
                "end_date": tue1.isoformat(),
                "reason_category": "other",
                "reason": "Overlapping leave request",
            },
            format="json",
        )
        assert overlap.status_code == 409
        assert overlap.json()["error"]["code"] == "leave_request_overlap"

        # Second pending request for 2.0 days (tue1..wed1) exceeds remaining 1.0 -> blocked!
        overdraw = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": tue1.isoformat(),
                "end_date": wed1.isoformat(),
                "reason_category": "other",
                "reason": "Overdraw leave balance test",
            },
            format="json",
        )
        assert overdraw.status_code == 400
        assert overdraw.json()["error"]["code"] == "insufficient_leave_balance"
        assert overdraw.json()["error"]["details"]["months"] == [
            {"month": target_month_str, "requested": "2.0", "remaining": "1.0"}
        ]

        # /me/leave-balances?month=YYYY-MM shows pending=1.0, remaining=1.0 in bounded queries
        with django_assert_max_num_queries(4):
            bal_resp = emp_client.get(f"/api/v1/me/leave-balances?month={target_month_str}")
            assert bal_resp.status_code == 200
        bal_row = bal_resp.json()["results"][0]
        assert bal_row["month"] == target_month_str
        assert bal_row["monthly_allowance"] == "1.0"
        assert bal_row["carried_in"] == "0.0"
        assert bal_row["allocated"] == "2.0"
        assert bal_row["pending"] == "1.0"
        assert bal_row["pending_days"] == "1.0"
        assert bal_row["used"] == "0.0"
        assert bal_row["used_days"] == "0.0"
        assert bal_row["remaining"] == "1.0"
        assert bal_row["remaining_days"] == "1.0"

        # 4. Admin approves r1 -> used_days becomes 1.0, pending=0.0, remaining=1.0
        dec1 = admin_client.post(
            f"/api/v1/leave-requests/{r1_id}/decide",
            {"decision": "approved", "comment": "Approved"},
            format="json",
        )
        assert dec1.status_code == 201
        assert AuditLog.objects.filter(action="leave_request.decided", target_id=r1_id).exists()

        # Deciding twice -> 409 leave_request_already_decided
        dec_twice = admin_client.post(
            f"/api/v1/leave-requests/{r1_id}/decide",
            {"decision": "rejected"},
            format="json",
        )
        assert dec_twice.status_code == 409
        assert dec_twice.json()["error"]["code"] == "leave_request_already_decided"

        # LeaveDecision is immutable
        decision_obj = LeaveDecision.objects.get(pk=dec1.json()["id"])
        with pytest.raises(LeaveDecisionImmutableError):
            decision_obj.comment = "tampered"
            decision_obj.save()
        with pytest.raises(LeaveDecisionImmutableError):
            decision_obj.delete()

        # 5. Cancelling future approved request within 24h restores used_days back to 0.0
        cancel_resp = emp_client.post(
            f"/api/v1/leave-requests/{r1_id}/cancel",
            {"reason": "Plans changed"},
            format="json",
        )
        assert cancel_resp.status_code == 200
        assert cancel_resp.json()["status"] == LeaveRequestStatus.CANCELLED
        assert AuditLog.objects.filter(action="leave_request.cancelled", target_id=r1_id).exists()

        bal_after_cancel = LeaveBalance.objects.get(
            user=emp, leave_type=lt, period_start=target_period
        )
        assert bal_after_cancel.used_days == Decimal("0.0")

        # Cancelled request does NOT block re-requesting the same date; rejection releases reservation
        r2 = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon1.isoformat(),
                "end_date": mon1.isoformat(),
                "reason_category": "other",
                "reason": "Re-requesting cancelled date",
            },
            format="json",
        )
        assert r2.status_code == 201
        r2_id = r2.json()["id"]
        rej = admin_client.post(
            f"/api/v1/leave-requests/{r2_id}/decide",
            {"decision": "rejected", "comment": "Sprint deadline"},
            format="json",
        )
        assert rej.status_code == 201
        assert LeaveRequest.objects.get(pk=r2_id).status == LeaveRequestStatus.REJECTED

        # Past approved request cannot be cancelled
        past_day = today - timedelta(days=1)
        past_approved = LeaveRequest.objects.create(
            requester=emp,
            leave_type=lt,
            start_date=past_day,
            end_date=past_day,
            is_half_day=False,
            status=LeaveRequestStatus.APPROVED,
            days_count=Decimal("1.0"),
        )
        cant_cancel = emp_client.post(f"/api/v1/leave-requests/{past_approved.id}/cancel")
        assert cant_cancel.status_code == 409
        assert cant_cancel.json()["error"]["code"] == "leave_request_cannot_cancel"

    def test_overlap_rules_approved_blocks_but_rejected_and_cancelled_do_not(self, auth_client):
        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(name="Unpaid", code="ULX", is_paid=False, tracks_balance=False)
        today = business_today()
        mon = _next_weekday(today, 0)
        tue = mon + timedelta(days=1)

        emp_client = auth_client(emp)
        admin_client = auth_client(admin)

        # Create and cancel -> same dates allowed again
        r_cancel = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason_category": "other",
                "reason": "Initial request to be cancelled",
            },
            format="json",
        )
        assert r_cancel.status_code == 201
        assert (
            emp_client.post(f"/api/v1/leave-requests/{r_cancel.json()['id']}/cancel").status_code
            == 200
        )

        # Create and reject -> same dates allowed again
        r_reject = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason_category": "other",
                "reason": "Request to be rejected by admin",
            },
            format="json",
        )
        assert r_reject.status_code == 201
        assert (
            admin_client.post(
                f"/api/v1/leave-requests/{r_reject.json()['id']}/decide",
                {"decision": "rejected"},
                format="json",
            ).status_code
            == 201
        )

        # Create and approve -> overlapping range now blocked with 409
        r_approve = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason_category": "other",
                "reason": "Request to be approved by admin",
            },
            format="json",
        )
        assert r_approve.status_code == 201
        assert (
            admin_client.post(
                f"/api/v1/leave-requests/{r_approve.json()['id']}/decide",
                {"decision": "approved"},
                format="json",
            ).status_code
            == 201
        )

        overlap_approved = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": tue.isoformat(),
                "reason_category": "other",
                "reason": "Overlapping with approved request",
            },
            format="json",
        )
        assert overlap_approved.status_code == 409
        assert overlap_approved.json()["error"]["code"] == "leave_request_overlap"

    def test_cancel_rules_and_deciding_cancelled_request_conflict(self, auth_client):
        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(
            name="Casual",
            code="ALC",
            is_paid=True,
            tracks_balance=True,
            monthly_allowance=Decimal("5.0"),
        )
        today = business_today()
        future_mon = _next_weekday(today, 0)
        target_period = future_mon.replace(day=1)
        target_month_str = format_month(target_period)
        create_leave_balance(
            user=emp,
            leave_type=lt,
            period_start=target_period,
            allocated_days=Decimal("5.0"),
        )

        emp_client = auth_client(emp)
        admin_client = auth_client(admin)

        # Pending cancel succeeds and releases pending reservation
        r_pend = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": future_mon.isoformat(),
                "end_date": future_mon.isoformat(),
                "reason_category": "other",
                "reason": "Pending request for cancel test",
            },
            format="json",
        )
        assert r_pend.status_code == 201
        r_pend_id = r_pend.json()["id"]

        # Admin cannot cancel someone else's pending request
        assert admin_client.post(f"/api/v1/leave-requests/{r_pend_id}/cancel").status_code == 403

        # Requester cancels pending request
        assert emp_client.post(f"/api/v1/leave-requests/{r_pend_id}/cancel").status_code == 200
        bal = emp_client.get(f"/api/v1/me/leave-balances?month={target_month_str}").json()[
            "results"
        ][0]
        assert bal["pending_days"] == "0.0"
        assert bal["remaining_days"] == "5.0"

        # Deciding a cancelled (non-pending) request returns 409
        dec_cancelled = admin_client.post(
            f"/api/v1/leave-requests/{r_pend_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert dec_cancelled.status_code == 409
        assert dec_cancelled.json()["error"]["code"] == "leave_request_already_decided"

        # Approved request in the past cannot be cancelled
        past_day = today - timedelta(days=2)
        past_approved = LeaveRequest.objects.create(
            requester=emp,
            leave_type=lt,
            start_date=past_day,
            end_date=past_day,
            is_half_day=False,
            status=LeaveRequestStatus.APPROVED,
            days_count=Decimal("1.0"),
        )
        assert (
            emp_client.post(f"/api/v1/leave-requests/{past_approved.id}/cancel").status_code == 409
        )


@pytest.mark.django_db
class TestApprovalScopeSelfApprovalAndAdminEndpoints:
    def test_self_approval_on_and_off_and_multi_dept_multi_manager_scope(self, auth_client):
        admin_one = create_admin()
        admin_two = create_admin()

        eng = create_department(name="Engineering", code="ENG")
        ops = create_department(name="Operations", code="OPS")
        prd = create_department(name="Product", code="PRD")

        eng_mgr_a = create_user(role=UserRole.EMPLOYEE, first_name="EngMgrA")
        eng_mgr_b = create_user(role=UserRole.EMPLOYEE, first_name="EngMgrB")
        ops_mgr = create_user(role=UserRole.EMPLOYEE, first_name="OpsMgr")
        prd_mgr = create_user(role=UserRole.EMPLOYEE, first_name="PrdMgr")

        multi_emp = create_user(role=UserRole.EMPLOYEE, first_name="MultiEmp")
        intern = create_user(role=UserRole.INTERN, first_name="EngIntern")
        student = create_user(role=UserRole.STUDENT, first_name="OpsStudent")

        create_membership(user=eng_mgr_a, department=eng, is_manager=True)
        create_membership(user=eng_mgr_b, department=eng, is_manager=True)
        create_membership(user=ops_mgr, department=ops, is_manager=True)
        create_membership(user=prd_mgr, department=prd, is_manager=True)

        create_membership(user=multi_emp, department=eng, is_manager=False)
        create_membership(user=multi_emp, department=ops, is_manager=False)
        create_membership(user=intern, department=eng, is_manager=False)
        create_membership(user=student, department=ops, is_manager=False)

        lt = create_leave_type(
            name="Casual",
            code="AL",
            is_paid=True,
            tracks_balance=True,
            monthly_allowance=Decimal("1.0"),
            carries_over=True,
            carry_over_max_days=Decimal("1.0"),
        )
        today = business_today()
        mon = _future_same_month_monday(today)
        tue = mon + timedelta(days=1)
        target_month_str = format_month(mon)

        # Allocate monthly balances via bulk endpoint for Employee role
        admin_client = auth_client(admin_one)
        bulk_emp = admin_client.post(
            "/api/v1/leave-balances/allocate",
            {
                "month": target_month_str,
                "leave_type_id": str(lt.id),
                "role": UserRole.EMPLOYEE,
            },
            format="json",
        )
        assert bulk_emp.status_code == 201
        assert bulk_emp.json()["created_count"] == 5
        assert AuditLog.objects.filter(action="leave_balance.bulk_allocated").exists()

        # Re-running bulk allocate skips existing rows
        bulk_again = admin_client.post(
            "/api/v1/leave-balances/allocate",
            {
                "month": target_month_str,
                "leave_type_id": str(lt.id),
                "role": UserRole.EMPLOYEE,
            },
            format="json",
        )
        assert bulk_again.status_code == 201
        assert bulk_again.json()["created_count"] == 0
        assert bulk_again.json()["skipped_count"] == 5

        # 1. Self-approval ON (when enabled via override): Admin & Manager requests auto-approve
        with override_settings(LEAVE_SELF_APPROVAL_FOR_ADMINS_AND_MANAGERS=True):
            mgr_auto = auth_client(eng_mgr_a).post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": mon.isoformat(),
                    "end_date": mon.isoformat(),
                    "reason_category": "other",
                    "reason": "Manager auto-approved personal day",
                },
                format="json",
            )
            assert mgr_auto.status_code == 201
            assert mgr_auto.json()["status"] == LeaveRequestStatus.APPROVED
            assert AuditLog.objects.filter(
                action="leave_request.auto_approved", target_id=mgr_auto.json()["id"]
            ).exists()

        # 2. Self-approval OFF (default False): stays pending, cannot self-decide, peer Admin must decide
        admin_req = auth_client(admin_one).post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason_category": "other",
                "reason": "Admin personal leave requiring peer approval",
            },
            format="json",
        )
        assert admin_req.status_code == 201
        assert admin_req.json()["status"] == LeaveRequestStatus.PENDING
        admin_req_id = admin_req.json()["id"]

        # Self-decision blocked
        self_dec = auth_client(admin_one).post(
            f"/api/v1/leave-requests/{admin_req_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert self_dec.status_code == 403

        # Another Admin approves
        peer_dec = auth_client(admin_two).post(
            f"/api/v1/leave-requests/{admin_req_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert peer_dec.status_code == 201

        # 3. Multi-department employee request: ENG co-manager & OPS manager can read on /team, but CANNOT decide (403); Admin decides (201)
        emp_req = auth_client(multi_emp).post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason_category": "other",
                "reason": "Employee annual leave for family trip",
            },
            format="json",
        )
        assert emp_req.status_code == 201
        emp_req_id = emp_req.json()["id"]

        # Unrelated PRD manager and unrelated student get 404 on detail
        assert auth_client(prd_mgr).get(f"/api/v1/leave-requests/{emp_req_id}").status_code == 404
        assert auth_client(student).get(f"/api/v1/leave-requests/{emp_req_id}").status_code == 404

        # Non-managers get 403 on /leave-requests/team
        for non_mgr in (multi_emp, intern, student):
            assert auth_client(non_mgr).get("/api/v1/leave-requests/team").status_code == 403

        # Both ENG co-manager and OPS manager see multi_emp's request on /leave-requests/team
        assert emp_req_id in [
            r["id"]
            for r in auth_client(eng_mgr_b).get("/api/v1/leave-requests/team").json()["results"]
        ]
        assert emp_req_id in [
            r["id"]
            for r in auth_client(ops_mgr).get("/api/v1/leave-requests/team").json()["results"]
        ]

        # Department manager cannot decide leave requests -> 403; Admin approves -> 201
        ops_dec = auth_client(ops_mgr).post(
            f"/api/v1/leave-requests/{emp_req_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert ops_dec.status_code == 403
        assert ops_dec.json()["error"]["code"] == "cannot_decide_leave_request"

        admin_dec = auth_client(admin_one).post(
            f"/api/v1/leave-requests/{emp_req_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert admin_dec.status_code == 201

        # 4. Intern and Student accrue lazily on submit and use the same rules (manager 403, Admin 201)
        intern_req = auth_client(intern).post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": tue.isoformat(),
                "end_date": tue.isoformat(),
                "reason_category": "other",
                "reason": "Intern university exam day",
            },
            format="json",
        )
        assert intern_req.status_code == 201
        assert (
            auth_client(eng_mgr_b)
            .post(
                f"/api/v1/leave-requests/{intern_req.json()['id']}/decide",
                {"decision": "approved"},
                format="json",
            )
            .status_code
            == 403
        )
        assert (
            auth_client(admin_one)
            .post(
                f"/api/v1/leave-requests/{intern_req.json()['id']}/decide",
                {"decision": "approved"},
                format="json",
            )
            .status_code
            == 201
        )

        # 5. Admin-only write checks on leave-types, leave-balances, holidays
        emp_client = auth_client(multi_emp)
        assert emp_client.get("/api/v1/leave-types").status_code == 200
        assert (
            emp_client.post(
                "/api/v1/leave-types", {"name": "X", "code": "X"}, format="json"
            ).status_code
            == 403
        )
        assert emp_client.get("/api/v1/leave-balances").status_code == 403
        assert emp_client.get("/api/v1/holidays").status_code == 200
        assert (
            emp_client.post(
                "/api/v1/holidays", {"date": "2026-12-25", "name": "X"}, format="json"
            ).status_code
            == 403
        )

        # Admin holiday create + delete + leave-type soft-deactivate
        hol = admin_client.post(
            "/api/v1/holidays", {"date": "2026-12-25", "name": "Christmas"}, format="json"
        )
        assert hol.status_code == 201
        assert admin_client.delete(f"/api/v1/holidays/{hol.json()['id']}").status_code == 204
        deact_lt = admin_client.patch(
            f"/api/v1/leave-types/{lt.id}", {"is_active": False}, format="json"
        )
        assert deact_lt.status_code == 200
        assert deact_lt.json()["is_active"] is False

    def test_self_approval_on_and_off_for_admin_and_manager_and_decide_permissions(
        self, auth_client
    ):
        admin_one = create_admin()
        admin_two = create_admin()
        eng = create_department(name="Engineering", code="ENG2")
        ops = create_department(name="Operations", code="OPS2")

        eng_mgr = create_user(role=UserRole.EMPLOYEE, first_name="EngMgr")
        ops_mgr = create_user(role=UserRole.EMPLOYEE, first_name="OpsMgr")
        emp = create_user(role=UserRole.EMPLOYEE, first_name="Emp")
        intern = create_user(role=UserRole.INTERN, first_name="Intern")
        student = create_user(role=UserRole.STUDENT, first_name="Student")

        create_membership(user=eng_mgr, department=eng, is_manager=True)
        create_membership(user=ops_mgr, department=ops, is_manager=True)
        create_membership(user=emp, department=eng, is_manager=False)
        create_membership(user=intern, department=eng, is_manager=False)
        create_membership(user=student, department=ops, is_manager=False)

        lt = create_leave_type(name="Casual", code="AL2", is_paid=True, tracks_balance=True)
        today = business_today()
        mon = _future_same_month_monday(today)
        tue = mon + timedelta(days=1)
        target_period = mon.replace(day=1)

        # Self-approval ON (when enabled via override): Admin auto-approves on submit and deducts balance
        with override_settings(LEAVE_SELF_APPROVAL_FOR_ADMINS_AND_MANAGERS=True):
            admin_auto = auth_client(admin_one).post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": mon.isoformat(),
                    "end_date": mon.isoformat(),
                    "reason_category": "other",
                    "reason": "Admin auto-approved leave day",
                },
                format="json",
            )
            assert admin_auto.status_code == 201
            assert admin_auto.json()["status"] == LeaveRequestStatus.APPROVED
            assert LeaveBalance.objects.get(
                user=admin_one, leave_type=lt, period_start=target_period
            ).used_days == Decimal("1.0")

        # Self-approval OFF (default): department manager stays pending, cannot self-decide, Admin decides
        mgr_req = auth_client(eng_mgr).post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason_category": "other",
                "reason": "Manager leave request requiring admin approval",
            },
            format="json",
        )
        assert mgr_req.status_code == 201
        assert mgr_req.json()["status"] == LeaveRequestStatus.PENDING
        mgr_req_id = mgr_req.json()["id"]

        # Manager cannot self-decide
        assert (
            auth_client(eng_mgr)
            .post(
                f"/api/v1/leave-requests/{mgr_req_id}/decide",
                {"decision": "approved"},
                format="json",
            )
            .status_code
            == 403
        )
        # Admin approves manager's request
        assert (
            auth_client(admin_two)
            .post(
                f"/api/v1/leave-requests/{mgr_req_id}/decide",
                {"decision": "approved"},
                format="json",
            )
            .status_code
            == 201
        )

        # Employee, Intern, Student, and Department Manager cannot decide own or others' requests
        emp_req = auth_client(emp).post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": tue.isoformat(),
                "end_date": tue.isoformat(),
                "reason_category": "other",
                "reason": "Employee leave request for Tuesday",
            },
            format="json",
        )
        assert emp_req.status_code == 201
        emp_req_id = emp_req.json()["id"]

        # Own decide -> 403
        assert (
            auth_client(emp)
            .post(
                f"/api/v1/leave-requests/{emp_req_id}/decide",
                {"decision": "approved"},
                format="json",
            )
            .status_code
            == 403
        )
        # Intern & Student (outside scope) -> 404
        for other_role_user in (intern, student):
            assert (
                auth_client(other_role_user)
                .post(
                    f"/api/v1/leave-requests/{emp_req_id}/decide",
                    {"decision": "approved"},
                    format="json",
                )
                .status_code
                == 404
            )
        # OPS manager (does not manage ENG) -> 404
        assert (
            auth_client(ops_mgr)
            .post(
                f"/api/v1/leave-requests/{emp_req_id}/decide",
                {"decision": "approved"},
                format="json",
            )
            .status_code
            == 404
        )
        # ENG manager (manages ENG) can read team requests (200) but cannot decide -> 403
        team_resp = auth_client(eng_mgr).get("/api/v1/leave-requests/team")
        assert team_resp.status_code == 200
        assert emp_req_id in [r["id"] for r in team_resp.json()["results"]]
        assert (
            auth_client(eng_mgr)
            .post(
                f"/api/v1/leave-requests/{emp_req_id}/decide",
                {"decision": "approved"},
                format="json",
            )
            .status_code
            == 403
        )
        # Admin approves -> 201
        assert (
            auth_client(admin_one)
            .post(
                f"/api/v1/leave-requests/{emp_req_id}/decide",
                {"decision": "approved"},
                format="json",
            )
            .status_code
            == 201
        )

    def test_revert_window_23h_vs_24h_balance_restore_and_reason_min_length(self, auth_client):
        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(
            name="Casual",
            code="ALREV",
            is_paid=True,
            tracks_balance=True,
            monthly_allowance=Decimal("2.0"),
        )
        today = business_today()
        mon = _future_same_month_monday(today)
        tue = mon + timedelta(days=1)
        wed = mon + timedelta(days=2)
        target_period = mon.replace(day=1)

        emp_client = auth_client(emp)
        admin_client = auth_client(admin)

        # 1. Leave reason too short (< 10 chars) or blank rejected with 400 validation_error
        for bad_reason in ("", "   ", "Too short"):
            short_resp = emp_client.post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": mon.isoformat(),
                    "end_date": mon.isoformat(),
                    "reason_category": "other",
                    "reason": bad_reason,
                },
                format="json",
            )
            assert short_resp.status_code == 400
            assert short_resp.json()["error"]["code"] == "validation_error"
            assert "reason" in short_resp.json()["error"]["details"]

        # 2. Revert allowed at 23 hours after approval -> restores balance to 0.0
        r_23h = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason_category": "other",
                "reason": "Medical appointment at hospital",
            },
            format="json",
        )
        assert r_23h.status_code == 201
        r_23h_id = r_23h.json()["id"]

        dec_23h = admin_client.post(
            f"/api/v1/leave-requests/{r_23h_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert dec_23h.status_code == 201
        assert LeaveBalance.objects.get(
            user=emp, leave_type=lt, period_start=target_period
        ).used_days == Decimal("1.0")

        # Backdate decided_at to 23 hours ago (within 24h revert window)
        LeaveDecision.objects.filter(pk=dec_23h.json()["id"]).update(
            decided_at=timezone.now() - timedelta(hours=23)
        )
        revert_ok = admin_client.post(
            f"/api/v1/leave-requests/{r_23h_id}/cancel",
            {"reason": "Reverted within 24h window"},
            format="json",
        )
        assert revert_ok.status_code == 200
        assert revert_ok.json()["status"] == LeaveRequestStatus.CANCELLED
        assert LeaveBalance.objects.get(
            user=emp, leave_type=lt, period_start=target_period
        ).used_days == Decimal("0.0")

        # 3. Revert rejected after 24 hours with 409 leave_revert_window_closed
        r_25h = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": tue.isoformat(),
                "end_date": tue.isoformat(),
                "reason_category": "other",
                "reason": "Family wedding out of town",
            },
            format="json",
        )
        assert r_25h.status_code == 201
        r_25h_id = r_25h.json()["id"]

        dec_25h = admin_client.post(
            f"/api/v1/leave-requests/{r_25h_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert dec_25h.status_code == 201
        LeaveDecision.objects.filter(pk=dec_25h.json()["id"]).update(
            decided_at=timezone.now() - timedelta(hours=24, minutes=5)
        )

        revert_late = emp_client.post(
            f"/api/v1/leave-requests/{r_25h_id}/cancel",
            {"reason": "Too late to revert"},
            format="json",
        )
        assert revert_late.status_code == 409
        assert revert_late.json()["error"]["code"] == "leave_revert_window_closed"
        assert LeaveBalance.objects.get(
            user=emp, leave_type=lt, period_start=target_period
        ).used_days == Decimal("1.0")

        # 4. Auto-approved request uses created_at for 24h revert window
        lt_auto = create_leave_type(
            name="Auto Leave",
            code="AUTO",
            is_paid=False,
            tracks_balance=False,
            requires_approval=False,
        )
        r_auto = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt_auto.id),
                "start_date": wed.isoformat(),
                "end_date": wed.isoformat(),
                "reason_category": "other",
                "reason": "Auto-approved personal errand",
            },
            format="json",
        )
        assert r_auto.status_code == 201
        r_auto_id = r_auto.json()["id"]
        LeaveRequest.objects.filter(pk=r_auto_id).update(
            created_at=timezone.now() - timedelta(hours=25)
        )
        revert_auto_late = emp_client.post(f"/api/v1/leave-requests/{r_auto_id}/cancel")
        assert revert_auto_late.status_code == 409
        assert revert_auto_late.json()["error"]["code"] == "leave_revert_window_closed"

    def test_bulk_allocate_by_department_and_role_combined_with_audit(self, auth_client):
        admin = create_admin()
        eng = create_department(name="Engineering", code="ENGB")
        ops = create_department(name="Operations", code="OPSB")
        eng_intern = create_user(role=UserRole.INTERN)
        eng_emp = create_user(role=UserRole.EMPLOYEE)
        ops_intern = create_user(role=UserRole.INTERN)

        create_membership(user=eng_intern, department=eng)
        create_membership(user=eng_emp, department=eng)
        create_membership(user=ops_intern, department=ops)

        lt = create_leave_type(name="Period", code="STD", is_paid=True, tracks_balance=True)
        target_period = month_start()
        target_month_str = format_month(target_period)

        admin_client = auth_client(admin)
        resp = admin_client.post(
            "/api/v1/leave-balances/allocate",
            {
                "month": target_month_str,
                "leave_type_id": str(lt.id),
                "role": UserRole.INTERN,
                "department_id": str(eng.id),
                "reason": "ENG intern monthly allocation",
            },
            format="json",
        )
        assert resp.status_code == 201
        assert resp.json()["created_count"] == 1
        assert resp.json()["skipped_count"] == 0
        assert LeaveBalance.objects.filter(
            user=eng_intern, leave_type=lt, period_start=target_period
        ).exists()
        assert not LeaveBalance.objects.filter(
            user=eng_emp, leave_type=lt, period_start=target_period
        ).exists()
        assert not LeaveBalance.objects.filter(
            user=ops_intern, leave_type=lt, period_start=target_period
        ).exists()

        audit = AuditLog.objects.filter(
            action="leave_balance.bulk_allocated", target_id=str(lt.id)
        ).first()
        assert audit is not None
        assert audit.after["department_id_filter"] == str(eng.id)
        assert audit.after["role_filter"] == UserRole.INTERN
        assert audit.after["month"] == target_month_str

    def test_openapi_schema_includes_leave_endpoints(self, api_client):
        resp = api_client.get("/api/schema/?format=json")
        assert resp.status_code == 200
        paths = resp.json()["paths"]
        expected = [
            "/api/v1/leave-requests",
            "/api/v1/leave-requests/{id}",
            "/api/v1/leave-requests/{id}/cancel",
            "/api/v1/leave-requests/{id}/decide",
            "/api/v1/leave-requests/{id}/documents",
            "/api/v1/leave-requests/{id}/documents/{document_id}",
            "/api/v1/leave-requests/{id}/documents/{document_id}/download",
            "/api/v1/leave-requests/team",
            "/api/v1/me/leave-balances",
            "/api/v1/leave-types",
            "/api/v1/leave-types/{id}",
            "/api/v1/leave-balances",
            "/api/v1/leave-balances/{id}",
            "/api/v1/leave-balances/allocate",
            "/api/v1/holidays",
            "/api/v1/holidays/{id}",
        ]
        for path in expected:
            assert path in paths, f"Missing OpenAPI path: {path}"


@pytest.mark.django_db
class TestMonthlyAccrualCarryOverAndAllocations:
    def test_monthly_accrual_casual_carry_over_cap_and_non_carry_over_types(self, auth_client):
        """Hand-computed monthly accrual across M1..M4 for Casual, Personal, and Period:
        - Every role (admin, employee, intern, student) gets 1.0 day of each type per month.
        - Casual carries over up to 1.0 unused day for ONE extra month (max allocated = 2.0, never 3.0).
        - Personal and Period renew to 1.0 each month with 0.0 carry-over.
        - Users who join mid-range get no rows before their employment start month.
        """
        m1 = date(2026, 7, 1)
        m2 = date(2026, 8, 1)
        m3 = date(2026, 9, 1)
        m4 = date(2026, 10, 1)

        casual = create_leave_type(
            name="Casual",
            code="CASUAL",
            monthly_allowance=Decimal("1.0"),
            carries_over=True,
            carry_over_max_days=Decimal("1.0"),
        )
        personal = create_leave_type(
            name="Personal",
            code="PERSONAL",
            monthly_allowance=Decimal("1.0"),
            carries_over=False,
            carry_over_max_days=Decimal("0.0"),
        )
        period_lt = create_leave_type(
            name="Period",
            code="PERIOD",
            monthly_allowance=Decimal("1.0"),
            carries_over=False,
            carry_over_max_days=Decimal("0.0"),
        )

        admin = create_admin(join_date=date(2026, 7, 10))
        emp = create_user(role=UserRole.EMPLOYEE, join_date=date(2026, 7, 1))
        intern = create_user(role=UserRole.INTERN, join_date=date(2026, 7, 5))
        student = create_user(role=UserRole.STUDENT, join_date=date(2026, 7, 12))
        mid_joiner = create_user(role=UserRole.EMPLOYEE, join_date=date(2026, 8, 19))

        admin_client = auth_client(admin)

        # 1. Accrue M1 via POST /api/v1/leave-balances/allocate:
        #    4 users employed in M1 * 3 leave types = 12 rows created (mid_joiner skipped for M1)
        alloc_m1 = admin_client.post(
            "/api/v1/leave-balances/allocate",
            {"month": "2026-07"},
            format="json",
        )
        assert alloc_m1.status_code == 201
        assert alloc_m1.json()["created_count"] == 12
        assert alloc_m1.json()["skipped_count"] == 0

        # Idempotent re-run for M1 creates 0 and skips 12
        alloc_m1_again = admin_client.post(
            "/api/v1/leave-balances/allocate",
            {"month": "2026-07"},
            format="json",
        )
        assert alloc_m1_again.status_code == 201
        assert alloc_m1_again.json()["created_count"] == 0
        assert alloc_m1_again.json()["skipped_count"] == 12

        # Mid-range joiner has zero rows in M1
        assert not LeaveBalance.objects.filter(user=mid_joiner, period_start=m1).exists()

        # All 4 roles (admin, employee, intern, student) got 1.0 of Casual, Personal, Period in M1
        for u in (admin, emp, intern, student):
            for lt in (casual, personal, period_lt):
                b = LeaveBalance.objects.get(user=u, leave_type=lt, period_start=m1)
                assert b.carried_in_days == Decimal("0.0")
                assert b.allocated_days == Decimal("1.0")
                assert b.used_days == Decimal("0.0")

        # 2. Unused Casual in M1 -> M2 gets carried_in=1.0, allocated=2.0; Personal & Period get allocated=1.0
        for lt in (casual, personal, period_lt):
            ensure_monthly_balances(emp, lt, m2)
            ensure_monthly_balances(mid_joiner, lt, m2)

        assert not LeaveBalance.objects.filter(user=mid_joiner, period_start=m1).exists()
        mid_m2_casual = LeaveBalance.objects.get(
            user=mid_joiner, leave_type=casual, period_start=m2
        )
        assert mid_m2_casual.carried_in_days == Decimal("0.0")
        assert mid_m2_casual.allocated_days == Decimal("1.0")

        emp_m2_casual = LeaveBalance.objects.get(user=emp, leave_type=casual, period_start=m2)
        assert emp_m2_casual.carried_in_days == Decimal("1.0")
        assert emp_m2_casual.allocated_days == Decimal("2.0")

        for non_carry_lt in (personal, period_lt):
            b_m2 = LeaveBalance.objects.get(user=emp, leave_type=non_carry_lt, period_start=m2)
            assert b_m2.carried_in_days == Decimal("0.0")
            assert b_m2.allocated_days == Decimal("1.0")

        # 3. Still unused in M2 -> M3 Casual is allocated 2.0 (carried_in 1.0), NOT 3.0!
        ensure_monthly_balances(emp, casual, m3)
        emp_m3_casual = LeaveBalance.objects.get(user=emp, leave_type=casual, period_start=m3)
        assert emp_m3_casual.carried_in_days == Decimal("1.0")
        assert emp_m3_casual.allocated_days == Decimal("2.0")

        # 4. If 1.0 day was used in M3 (allocated=2.0, used=1.0 -> remaining=1.0), M4 still carries 1.0 (allocated=2.0)
        emp_m3_casual.used_days = Decimal("1.0")
        emp_m3_casual.save(update_fields=["used_days", "updated_at"])
        ensure_monthly_balances(emp, casual, m4)
        emp_m4_casual = LeaveBalance.objects.get(user=emp, leave_type=casual, period_start=m4)
        assert emp_m4_casual.carried_in_days == Decimal("1.0")
        assert emp_m4_casual.allocated_days == Decimal("2.0")

    def test_lazy_accrual_matches_command_and_holiday_drift_immunity(self, auth_client):
        """Verifies:
        1. Lazy `ensure_monthly_balances` on `submit_leave_request` (with no cron run) produces
           the exact same carry-over as `accrue_leave_balances --month YYYY-MM`.
        2. `accrue_leave_balances` supports `--dry-run` and is idempotent.
        3. Approve, reject, cancel, and revert consume/release the frozen `LeaveRequestAllocation`
           rows even if a `Holiday` is added after submission.
        """
        admin = create_admin()
        today = business_today()
        # Pick a future month M2 where M1 is the previous month, and users joined in M1
        first_next_month = add_months(month_start(today), 1)
        m1 = first_next_month
        m2 = add_months(m1, 1)

        casual = create_leave_type(
            name="Casual",
            code="CASLAZY",
            monthly_allowance=Decimal("1.0"),
            carries_over=True,
            carry_over_max_days=Decimal("1.0"),
        )

        emp_lazy = create_user(role=UserRole.EMPLOYEE, join_date=m1)
        emp_cmd = create_user(role=UserRole.EMPLOYEE, join_date=m1)

        # Run management command with --dry-run first (persists nothing)
        out_dry = StringIO()
        call_command(
            "accrue_leave_balances",
            "--month",
            format_month(m2),
            "--dry-run",
            stdout=out_dry,
        )
        assert "[DRY RUN]" in out_dry.getvalue()
        assert not LeaveBalance.objects.filter(user=emp_cmd).exists()

        # Run management command for emp_cmd only by temporarily deactivating emp_lazy
        emp_lazy.is_active = False
        emp_lazy.save(update_fields=["is_active"])
        out_real = StringIO()
        call_command("accrue_leave_balances", "--month", format_month(m2), stdout=out_real)
        assert f"Accrued leave balances for {format_month(m2)}" in out_real.getvalue()
        emp_lazy.is_active = True
        emp_lazy.save(update_fields=["is_active"])

        with pytest.raises(CommandError):
            call_command("accrue_leave_balances", "--month", "invalid-month", stdout=StringIO())

        # Now emp_lazy has NO rows in DB yet; submit a 2-day request in M2 -> lazy accrual runs!
        mon_m2 = _next_weekday(m2, 0)
        tue_m2 = mon_m2 + timedelta(days=1)

        lazy_client = auth_client(emp_lazy)
        admin_client = auth_client(admin)

        sub_resp = lazy_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(casual.id),
                "start_date": mon_m2.isoformat(),
                "end_date": tue_m2.isoformat(),
                "reason_category": "other",
                "reason": "Two-day casual leave using carried-in day",
            },
            format="json",
        )
        assert sub_resp.status_code == 201
        req_id = sub_resp.json()["id"]

        lazy_m2_bal = LeaveBalance.objects.get(user=emp_lazy, leave_type=casual, period_start=m2)
        cmd_m2_bal = LeaveBalance.objects.get(user=emp_cmd, leave_type=casual, period_start=m2)
        assert lazy_m2_bal.carried_in_days == cmd_m2_bal.carried_in_days == Decimal("1.0")
        assert lazy_m2_bal.allocated_days == cmd_m2_bal.allocated_days == Decimal("2.0")

        # Add a Holiday on tue_m2 AFTER submission -> must NOT cause drift on approve or revert!
        create_holiday(holiday_date=tue_m2, name="Late Announced Holiday")

        # Approve -> consumes the frozen 2.0 allocation days (not 1.0)
        dec = admin_client.post(
            f"/api/v1/leave-requests/{req_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert dec.status_code == 201
        lazy_m2_bal.refresh_from_db()
        assert lazy_m2_bal.used_days == Decimal("2.0")

        # Revert -> restores the exact frozen 2.0 allocation days back to 0.0
        rev = lazy_client.post(
            f"/api/v1/leave-requests/{req_id}/cancel",
            {"reason": "Reverting after holiday announcement"},
            format="json",
        )
        assert rev.status_code == 200
        lazy_m2_bal.refresh_from_db()
        assert lazy_m2_bal.used_days == Decimal("0.0")

    def test_cross_month_split_atomic_shortfall_rejection_adjustments_and_permissions(
        self, auth_client
    ):
        """Hand-computed calendar split across a month boundary, atomic rejection when one month
        is short, balance adjustment reason & audit requirements, and role permissions."""
        admin = create_admin()
        eng = create_department(name="Engineering", code="ENGC")
        mgr = create_user(role=UserRole.EMPLOYEE, first_name="Mgr")
        create_membership(user=mgr, department=eng, is_manager=True)

        # Find the next future month whose last weekday allows a cross-month Fri..Tue or Thu..Tue span
        today = business_today()
        m1 = add_months(month_start(today), 2)
        m2 = add_months(m1, 1)
        m1_last_day = date(m1.year, m1.month, monthrange(m1.year, m1.month)[1])

        # Collect 2 working days at the end of m1 and 2 working days at the start of m2
        m1_working = []
        cur = m1_last_day
        while len(m1_working) < 2:
            if cur.weekday() not in (5, 6):
                m1_working.append(cur)
            cur -= timedelta(days=1)
        m1_working.sort()

        m2_working = []
        cur = m2
        while len(m2_working) < 2:
            if cur.weekday() not in (5, 6):
                m2_working.append(cur)
            cur += timedelta(days=1)

        span_start = m1_working[0]  # 2 working days in m1
        span_end = m2_working[
            -1
        ]  # 2 working days in m2 (total 4.0 working days: 2.0 in m1, 2.0 in m2)

        casual = create_leave_type(
            name="Casual",
            code="CASBOUND",
            monthly_allowance=Decimal("1.0"),
            carries_over=True,
            carry_over_max_days=Decimal("1.0"),
        )
        emp = create_user(role=UserRole.EMPLOYEE, join_date=m1)
        intern = create_user(role=UserRole.INTERN, join_date=m1)
        student = create_user(role=UserRole.STUDENT, join_date=m1)

        # Pre-create M1 with allocated=2.0 and M2 with allocated=1.0 (so M1 has 2.0, M2 is short: 1.0 < 2.0)
        b_m1 = create_leave_balance(
            user=emp,
            leave_type=casual,
            period_start=m1,
            allocated_days=Decimal("2.0"),
        )
        b_m2 = create_leave_balance(
            user=emp,
            leave_type=casual,
            period_start=m2,
            allocated_days=Decimal("1.0"),
        )

        emp_client = auth_client(emp)
        admin_client = auth_client(admin)

        # 1. Request spanning M1 (needs 2.0, has 2.0) and M2 (needs 2.0, has 1.0) -> rejected atomically!
        short_resp = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(casual.id),
                "start_date": span_start.isoformat(),
                "end_date": span_end.isoformat(),
                "reason_category": "other",
                "reason": "Cross-month trip short in second month",
            },
            format="json",
        )
        assert short_resp.status_code == 400
        assert short_resp.json()["error"]["code"] == "insufficient_leave_balance"
        assert short_resp.json()["error"]["details"]["months"] == [
            {"month": format_month(m1), "requested": "2.0", "remaining": "2.0"},
            {"month": format_month(m2), "requested": "2.0", "remaining": "1.0"},
        ]
        # Nothing reserved in M1 or M2
        assert LeaveRequestAllocation.objects.filter(leave_balance__user=emp).count() == 0

        # 2. Admin adjusts M2 allocated_days to 2.0:
        #    - Missing reason rejected with 400 validation_error
        no_reason_patch = admin_client.patch(
            f"/api/v1/leave-balances/{b_m2.id}",
            {"allocated_days": "2.0", "reason": "   "},
            format="json",
        )
        assert no_reason_patch.status_code == 400
        assert no_reason_patch.json()["error"]["code"] == "validation_error"

        #    - Valid reason succeeds and writes leave_balance.adjusted audit log
        ok_patch = admin_client.patch(
            f"/api/v1/leave-balances/{b_m2.id}",
            {"allocated_days": "2.0", "reason": "Approved extra carry-over day"},
            format="json",
        )
        assert ok_patch.status_code == 200
        assert ok_patch.json()["allocated"] == "2.0"
        assert AuditLog.objects.filter(
            action="leave_balance.adjusted",
            target_id=str(b_m2.id),
            reason="Approved extra carry-over day",
        ).exists()

        # 3. Now cross-month request succeeds and splits 2.0 days into M1 and 2.0 days into M2
        ok_cross = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(casual.id),
                "start_date": span_start.isoformat(),
                "end_date": span_end.isoformat(),
                "reason_category": "other",
                "reason": "Cross-month trip with sufficient balance",
            },
            format="json",
        )
        assert ok_cross.status_code == 201
        assert ok_cross.json()["days_count"] == "4.0"
        assert ok_cross.json()["allocations"] == [
            {"month": format_month(m1), "days": "2.0"},
            {"month": format_month(m2), "days": "2.0"},
        ]

        # 4. Admin GET /api/v1/leave-balances supports month, user_id, leave_type_id filters
        filtered_bals = admin_client.get(
            f"/api/v1/leave-balances?month={format_month(m1)}&user_id={emp.id}&leave_type_id={casual.id}"
        )
        assert filtered_bals.status_code == 200
        assert [r["id"] for r in filtered_bals.json()["results"]] == [str(b_m1.id)]
        assert filtered_bals.json()["results"][0]["pending"] == "2.0"
        assert filtered_bals.json()["results"][0]["remaining"] == "0.0"

        # 5. Permissions across manager, employee, intern, student on admin-only balance & type write endpoints
        for non_admin in (mgr, emp, intern, student):
            c = auth_client(non_admin)
            assert c.get(f"/api/v1/me/leave-balances?month={format_month(m1)}").status_code == 200
            assert c.get("/api/v1/leave-balances").status_code == 403
            assert (
                c.post(
                    "/api/v1/leave-balances",
                    {
                        "user_id": str(emp.id),
                        "leave_type_id": str(casual.id),
                        "month": format_month(m1),
                        "allocated_days": "1.0",
                    },
                    format="json",
                ).status_code
                == 403
            )
            assert (
                c.patch(
                    f"/api/v1/leave-balances/{b_m1.id}",
                    {"allocated_days": "3.0", "reason": "Unauthorized"},
                    format="json",
                ).status_code
                == 403
            )
            assert (
                c.post(
                    "/api/v1/leave-balances/allocate",
                    {"month": format_month(m1)},
                    format="json",
                ).status_code
                == 403
            )
            assert (
                c.patch(
                    f"/api/v1/leave-types/{casual.id}",
                    {"monthly_allowance": "2.0"},
                    format="json",
                ).status_code
                == 403
            )

        # Admin can create and update leave types with monthly_allowance, carries_over, carry_over_max_days
        lt_create = admin_client.post(
            "/api/v1/leave-types",
            {
                "name": "Special Study",
                "code": "STUDY",
                "monthly_allowance": "1.5",
                "carries_over": True,
                "carry_over_max_days": "0.5",
            },
            format="json",
        )
        assert lt_create.status_code == 201
        assert lt_create.json()["monthly_allowance"] == "1.5"
        assert lt_create.json()["carries_over"] is True
        assert lt_create.json()["carry_over_max_days"] == "0.5"
        assert LeaveType.objects.get(code="STUDY").monthly_allowance == Decimal("1.5")

    def test_leave_accrual_start_month_setting_and_empty_default(self):
        """Hand-computed verification of LEAVE_ACCRUAL_START_MONTH:
        - When set to month M (2026-09), a user employed long before (2025-01-15) gets a row for M
          only (allocated 1.0, carried_in 0.0), month M+1 (2026-10) carries 1.0 (allocated 2.0),
          and no rows before M ever exist.
        - When empty (default ""), accrual starts from the user's employment start month.
        """
        m_prev = date(2026, 8, 1)
        m_start = date(2026, 9, 1)
        m_next = date(2026, 10, 1)

        casual = create_leave_type(
            name="Casual",
            code="CAS",
            monthly_allowance=Decimal("1.0"),
            carries_over=True,
            carry_over_max_days=Decimal("1.0"),
        )
        veteran = create_user(role=UserRole.EMPLOYEE, join_date=date(2025, 1, 15))

        with override_settings(LEAVE_ACCRUAL_START_MONTH="2026-09"):
            # Requesting accrual before M creates nothing
            call_command("accrue_leave_balances", "--month", "2026-08", stdout=StringIO())
            assert not LeaveBalance.objects.filter(user=veteran).exists()

            # Accruing at month M creates a row for M only (carried_in=0.0, allocated=1.0)
            call_command("accrue_leave_balances", "--month", "2026-09", stdout=StringIO())
            assert not LeaveBalance.objects.filter(user=veteran, period_start__lt=m_start).exists()
            bal_m = LeaveBalance.objects.get(user=veteran, leave_type=casual, period_start=m_start)
            assert bal_m.carried_in_days == Decimal("0.0")
            assert bal_m.allocated_days == Decimal("1.0")
            assert bal_m.used_days == Decimal("0.0")

            # Accruing at month M+1 carries 1.0 from M -> allocated=2.0, still no rows before M
            ensure_monthly_balances(veteran, casual, m_next)
            assert not LeaveBalance.objects.filter(user=veteran, period_start__lt=m_start).exists()
            assert (
                LeaveBalance.objects.filter(user=veteran, leave_type=casual).count() == 2
            )  # M and M+1 only
            bal_m_next = LeaveBalance.objects.get(
                user=veteran, leave_type=casual, period_start=m_next
            )
            assert bal_m_next.carried_in_days == Decimal("1.0")
            assert bal_m_next.allocated_days == Decimal("2.0")

        # With LEAVE_ACCRUAL_START_MONTH empty (default), accrual starts at employment start month
        emp_default = create_user(role=UserRole.EMPLOYEE, join_date=m_prev)
        with override_settings(LEAVE_ACCRUAL_START_MONTH=""):
            ensure_monthly_balances(emp_default, casual, m_start)
            assert LeaveBalance.objects.filter(
                user=emp_default, leave_type=casual, period_start=m_prev
            ).exists()
            bal_default_m = LeaveBalance.objects.get(
                user=emp_default, leave_type=casual, period_start=m_start
            )
            assert bal_default_m.carried_in_days == Decimal("1.0")
            assert bal_default_m.allocated_days == Decimal("2.0")

    def test_setup_leave_types_command_idempotency_restore_and_other_types_untouched(self):
        """Verifies setup_leave_types creates/updates CAS, PER, PRD idempotently, restores
        modified allowances, supports --dry-run, and leaves other leave types untouched."""
        custom_lt = create_leave_type(
            name="Custom Sabbatical",
            code="SAB",
            is_paid=False,
            tracks_balance=False,
            requires_approval=True,
            monthly_allowance=Decimal("3.5"),
            carries_over=False,
            is_active=True,
        )

        # --dry-run does not persist CAS, PER, PRD
        out_dry = StringIO()
        call_command("setup_leave_types", "--dry-run", stdout=out_dry)
        assert "[DRY RUN]" in out_dry.getvalue()
        assert "created=3" in out_dry.getvalue()
        assert list(LeaveType.objects.values_list("code", flat=True)) == ["SAB"]

        # First real run creates CAS, PER, PRD (3 company types + 1 custom type)
        out_first = StringIO()
        call_command("setup_leave_types", stdout=out_first)
        assert "created=3, updated=0, unchanged=0" in out_first.getvalue()
        assert LeaveType.objects.filter(code__in=["CAS", "PER", "PRD"]).count() == 3
        assert LeaveType.objects.count() == 4

        cas = LeaveType.objects.get(code="CAS")
        per = LeaveType.objects.get(code="PER")
        prd = LeaveType.objects.get(code="PRD")
        assert cas.name == "Casual"
        assert cas.monthly_allowance == Decimal("1.0")
        assert cas.carries_over is True
        assert cas.carry_over_max_days == Decimal("1.0")
        assert cas.tracks_balance is True and cas.is_paid is True and cas.is_active is True

        for lt, expected_name in ((per, "Personal"), (prd, "Period")):
            assert lt.name == expected_name
            assert lt.monthly_allowance == Decimal("1.0")
            assert lt.carries_over is False
            assert lt.carry_over_max_days == Decimal("0.0")
            assert lt.tracks_balance is True and lt.is_paid is True and lt.is_active is True

        # Second run is a no-op (created=0, updated=0, unchanged=3)
        out_second = StringIO()
        call_command("setup_leave_types", stdout=out_second)
        assert "created=0, updated=0, unchanged=3" in out_second.getvalue()
        assert LeaveType.objects.filter(code__in=["CAS", "PER", "PRD"]).count() == 3

        # Mutate CAS allowance & flags in DB -> next run restores CAS while leaving SAB untouched
        LeaveType.objects.filter(code="CAS").update(
            monthly_allowance=Decimal("5.0"),
            carries_over=False,
            is_active=False,
        )
        out_restore = StringIO()
        call_command("setup_leave_types", stdout=out_restore)
        assert "created=0, updated=1, unchanged=2" in out_restore.getvalue()

        cas.refresh_from_db()
        assert cas.monthly_allowance == Decimal("1.0")
        assert cas.carries_over is True
        assert cas.is_active is True

        custom_lt.refresh_from_db()
        assert custom_lt.name == "Custom Sabbatical"
        assert custom_lt.monthly_allowance == Decimal("3.5")
        assert custom_lt.tracks_balance is False
        assert custom_lt.is_active is True


@pytest.mark.django_db
class TestLeaveProofDocumentsStorageRulesAndPrivacy:
    def test_reason_category_required_and_proof_required_on_approval_only(self, auth_client):
        """Verifies:
        - `reason_category` is required on create (`sick`, `travel`, `other`).
        - `sick` and `travel` require proof (`proof_required=True`); admin approval without a
          document fails with `409 leave_document_required`, while admin rejection succeeds (`201`).
        - `other` has `proof_required=False` and can be approved without any document (`201`).
        """
        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(
            name="Casual",
            code="CASPROOF",
            monthly_allowance=Decimal("5.0"),
            tracks_balance=True,
        )
        today = business_today()
        mon = _future_same_month_monday(today)
        tue = mon + timedelta(days=1)
        wed = mon + timedelta(days=2)

        emp_client = auth_client(emp)
        admin_client = auth_client(admin)

        # 1. Missing or invalid reason_category -> 400 validation_error
        missing_cat = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason": "Missing reason category field",
            },
            format="json",
        )
        assert missing_cat.status_code == 400
        assert missing_cat.json()["error"]["code"] == "validation_error"
        assert "reason_category" in missing_cat.json()["error"]["details"]

        bad_cat = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason_category": "invalid_cat",
                "reason": "Invalid reason category value",
            },
            format="json",
        )
        assert bad_cat.status_code == 400
        assert bad_cat.json()["error"]["code"] == "validation_error"
        assert "reason_category" in bad_cat.json()["error"]["details"]

        # 2. Category `other` -> proof_required=False, has_proof=False, documents_count=0; approves without proof
        other_resp = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason_category": LeaveReasonCategory.OTHER,
                "reason": "Personal bank paperwork errand",
            },
            format="json",
        )
        assert other_resp.status_code == 201
        other_data = other_resp.json()
        assert other_data["reason_category"] == "other"
        assert other_data["proof_required"] is False
        assert other_data["has_proof"] is False
        assert other_data["documents_count"] == 0

        dec_other = admin_client.post(
            f"/api/v1/leave-requests/{other_data['id']}/decide",
            {"decision": "approved", "comment": "No proof needed for other"},
            format="json",
        )
        assert dec_other.status_code == 201

        # 3. Category `sick` without document -> proof_required=True, approval blocked (409 leave_document_required), rejection allowed (201)
        sick_resp = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": tue.isoformat(),
                "end_date": tue.isoformat(),
                "reason_category": LeaveReasonCategory.SICK,
                "reason": "High fever and medical rest",
            },
            format="json",
        )
        assert sick_resp.status_code == 201
        sick_id = sick_resp.json()["id"]
        assert sick_resp.json()["reason_category"] == "sick"
        assert sick_resp.json()["proof_required"] is True
        assert sick_resp.json()["has_proof"] is False
        assert sick_resp.json()["documents_count"] == 0

        approve_no_doc = admin_client.post(
            f"/api/v1/leave-requests/{sick_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert approve_no_doc.status_code == 409
        assert approve_no_doc.json()["error"]["code"] == "leave_document_required"

        reject_no_doc = admin_client.post(
            f"/api/v1/leave-requests/{sick_id}/decide",
            {"decision": "rejected", "comment": "Rejected without proof"},
            format="json",
        )
        assert reject_no_doc.status_code == 201

        # 4. Category `travel` without document -> proof_required=True, approval blocked (409 leave_document_required)
        travel_resp = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": wed.isoformat(),
                "end_date": wed.isoformat(),
                "reason_category": LeaveReasonCategory.TRAVEL,
                "reason": "Traveling to Pokhara with family",
            },
            format="json",
        )
        assert travel_resp.status_code == 201
        travel_id = travel_resp.json()["id"]
        assert travel_resp.json()["proof_required"] is True
        assert travel_resp.json()["has_proof"] is False

        approve_travel_no_doc = admin_client.post(
            f"/api/v1/leave-requests/{travel_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert approve_travel_no_doc.status_code == 409
        assert approve_travel_no_doc.json()["error"]["code"] == "leave_document_required"

    def test_magic_bytes_size_count_limits_private_uuid_storage_and_immutability(
        self, auth_client, settings
    ):
        """Verifies:
        - PDF (`%PDF-`), JPEG (`\\xff\\xd8\\xff`), and PNG (`\\x89PNG\\r\\n\\x1a\\n`) uploads succeed
          and use the magic-byte detected content type (ignoring spoofed client MIME or extension).
        - Non-matching magic bytes (e.g. `.exe` renamed to `.pdf`) are rejected (`400 invalid_document_type`).
        - Empty files (`400 empty_document`) and files exceeding `LEAVE_DOCUMENT_MAX_BYTES`
          (`400 document_too_large`) are rejected.
        - More than `LEAVE_DOCUMENT_MAX_PER_REQUEST` (default 5) files per request is rejected
          (`400 too_many_documents`).
        - Files are stored under a random UUID name in `LEAVE_DOCUMENTS_ROOT` with no user-controlled
          path components, `LeaveDocument` is immutable on update, and no serializer ever exposes a URL.
        """
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(
            name="Casual",
            code="CASMAGIC",
            monthly_allowance=Decimal("5.0"),
            tracks_balance=True,
        )
        today = business_today()
        mon = _future_same_month_monday(today)
        emp_client = auth_client(emp)

        req_resp = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason_category": LeaveReasonCategory.SICK,
                "reason": "Hospital visit requiring medical bills",
            },
            format="json",
        )
        assert req_resp.status_code == 201
        req_id = req_resp.json()["id"]
        docs_url = f"/api/v1/leave-requests/{req_id}/documents"

        # 1. Executable / text content spoofed as PDF -> rejected by magic-byte check
        fake_pdf = SimpleUploadedFile(
            "medical_bill.pdf",
            b"MZ\x90\x00\x03\x00\x00\x00fake-executable-content",
            content_type="application/pdf",
        )
        bad_type_resp = emp_client.post(docs_url, {"file": fake_pdf}, format="multipart")
        assert bad_type_resp.status_code == 400
        assert bad_type_resp.json()["error"]["code"] == "invalid_document_type"

        # 2. Empty file -> 400 empty_document
        empty_file = SimpleUploadedFile("empty.pdf", b"", content_type="application/pdf")
        empty_resp = emp_client.post(docs_url, {"file": empty_file}, format="multipart")
        assert empty_resp.status_code == 400
        assert empty_resp.json()["error"]["code"] == "empty_document"

        # 3. Oversized file (> LEAVE_DOCUMENT_MAX_BYTES) -> 400 document_too_large
        with override_settings(LEAVE_DOCUMENT_MAX_BYTES=64):
            big_pdf = SimpleUploadedFile(
                "big.pdf",
                b"%PDF-1.4\n" + (b"A" * 100),
                content_type="application/pdf",
            )
            big_resp = emp_client.post(docs_url, {"file": big_pdf}, format="multipart")
            assert big_resp.status_code == 400
            assert big_resp.json()["error"]["code"] == "document_too_large"

        # 4. Valid PDF, JPEG, and PNG (even with path-traversal filename and wrong client content_type)
        pdf_bytes = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF"
        jpeg_bytes = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"
        png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"

        up_pdf = emp_client.post(
            docs_url,
            {
                "file": SimpleUploadedFile(
                    "../../etc/passwd/Clinic_Bill#1.pdf",
                    pdf_bytes,
                    content_type="application/octet-stream",
                )
            },
            format="multipart",
        )
        assert up_pdf.status_code == 201
        pdf_meta = up_pdf.json()
        assert set(pdf_meta.keys()) == {
            "id",
            "original_name",
            "content_type",
            "size_bytes",
            "created_at",
        }
        assert "file" not in pdf_meta and "url" not in pdf_meta
        assert pdf_meta["content_type"] == "application/pdf"
        assert pdf_meta["size_bytes"] == len(pdf_bytes)
        assert ".." not in pdf_meta["original_name"] and "/" not in pdf_meta["original_name"]
        assert "Clinic_Bill_1.pdf" == pdf_meta["original_name"]

        doc_obj = LeaveDocument.objects.get(pk=pdf_meta["id"])
        assert doc_obj.sha256 == hashlib.sha256(pdf_bytes).hexdigest()
        # Stored filename is purely random UUID hex + .pdf with no user path components
        assert re.fullmatch(r"[0-9a-f]{32}\.pdf", Path(doc_obj.file.name).name)
        assert Path(doc_obj.file.path).parent == Path(settings.LEAVE_DOCUMENTS_ROOT)
        with pytest.raises(NotImplementedError):
            _ = doc_obj.file.url

        # LeaveDocument is immutable on update
        with pytest.raises(LeaveDocumentImmutableError):
            doc_obj.original_name = "tampered.pdf"
            doc_obj.save()

        up_jpeg = emp_client.post(
            docs_url,
            {
                "file": SimpleUploadedFile(
                    "prescription.jpg",
                    jpeg_bytes,
                    content_type="text/plain",
                )
            },
            format="multipart",
        )
        assert up_jpeg.status_code == 201
        assert up_jpeg.json()["content_type"] == "image/jpeg"

        up_png = emp_client.post(
            docs_url,
            {
                "file": SimpleUploadedFile(
                    "doctor_note.png",
                    png_bytes,
                    content_type="text/plain",
                )
            },
            format="multipart",
        )
        assert up_png.status_code == 201
        assert up_png.json()["content_type"] == "image/png"

        # 5. Upload 4th and 5th documents -> succeed; 6th document -> 400 too_many_documents
        for idx in (4, 5):
            r_more = emp_client.post(
                docs_url,
                {
                    "file": SimpleUploadedFile(
                        f"extra_{idx}.pdf",
                        pdf_bytes,
                        content_type="application/pdf",
                    )
                },
                format="multipart",
            )
            assert r_more.status_code == 201

        sixth_resp = emp_client.post(
            docs_url,
            {
                "file": SimpleUploadedFile(
                    "sixth.pdf",
                    pdf_bytes,
                    content_type="application/pdf",
                )
            },
            format="multipart",
        )
        assert sixth_resp.status_code == 400
        assert sixth_resp.json()["error"]["code"] == "too_many_documents"
        assert LeaveDocument.objects.filter(leave_request_id=req_id).count() == 5

    def test_travel_same_day_deadline_vs_sick_no_deadline_and_non_pending_lock(self, auth_client):
        """Verifies:
        - Travel proof uploaded on the same day (`Asia/Kathmandu`) succeeds (`201`) and allows approval.
        - Travel proof uploaded on the next day (`Asia/Kathmandu`) is rejected (`409 leave_document_deadline_passed`);
          admin approval is blocked (`409 leave_document_required` explaining the request stays pending and
          can only be rejected or cancelled); admin rejection succeeds (`201`).
        - Sick proof uploaded days later while still `pending` succeeds (`201`) and allows approval (`201`).
        - Upload or delete after a request is `approved`, `rejected`, or `cancelled` fails (`409 leave_request_not_pending`).
        """
        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(
            name="Casual",
            code="CASDEADLINE",
            monthly_allowance=Decimal("5.0"),
            tracks_balance=True,
        )
        today = business_today()
        mon = _future_same_month_monday(today)
        tue = mon + timedelta(days=1)
        wed = mon + timedelta(days=2)

        emp_client = auth_client(emp)
        admin_client = auth_client(admin)
        pdf_bytes = b"%PDF-1.4\nvalid-proof-document"

        # 1. Travel request created today -> same-day upload succeeds -> approval succeeds
        travel_today = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason_category": LeaveReasonCategory.TRAVEL,
                "reason": "Same-day hotel booking upload test",
            },
            format="json",
        )
        assert travel_today.status_code == 201
        travel_today_id = travel_today.json()["id"]

        up_same_day = emp_client.post(
            f"/api/v1/leave-requests/{travel_today_id}/documents",
            {"file": SimpleUploadedFile("hotel_bill.pdf", pdf_bytes)},
            format="multipart",
        )
        assert up_same_day.status_code == 201
        same_day_doc_id = up_same_day.json()["id"]

        dec_travel_ok = admin_client.post(
            f"/api/v1/leave-requests/{travel_today_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert dec_travel_ok.status_code == 201

        # Cannot upload or delete once request is approved (non-pending -> 409 leave_request_not_pending)
        up_after_approve = emp_client.post(
            f"/api/v1/leave-requests/{travel_today_id}/documents",
            {"file": SimpleUploadedFile("late_extra.pdf", pdf_bytes)},
            format="multipart",
        )
        assert up_after_approve.status_code == 409
        assert up_after_approve.json()["error"]["code"] == "leave_request_not_pending"

        del_after_approve = emp_client.delete(
            f"/api/v1/leave-requests/{travel_today_id}/documents/{same_day_doc_id}"
        )
        assert del_after_approve.status_code == 409
        assert del_after_approve.json()["error"]["code"] == "leave_request_not_pending"

        # 2. Travel request created yesterday in Asia/Kathmandu -> next-day upload rejected (409)
        travel_late = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": tue.isoformat(),
                "end_date": tue.isoformat(),
                "reason_category": LeaveReasonCategory.TRAVEL,
                "reason": "Travel request where hotel bill was missed on creation day",
            },
            format="json",
        )
        assert travel_late.status_code == 201
        travel_late_id = travel_late.json()["id"]

        yesterday_ktm = datetime.combine(
            today - timedelta(days=1),
            time(14, 30),
            tzinfo=business_timezone(),
        )
        LeaveRequest.objects.filter(pk=travel_late_id).update(created_at=yesterday_ktm)

        up_next_day = emp_client.post(
            f"/api/v1/leave-requests/{travel_late_id}/documents",
            {"file": SimpleUploadedFile("late_hotel_bill.pdf", pdf_bytes)},
            format="multipart",
        )
        assert up_next_day.status_code == 409
        assert up_next_day.json()["error"]["code"] == "leave_document_deadline_passed"

        # Admin cannot approve expired travel request without proof; message explains it can only be rejected or cancelled
        approve_expired = admin_client.post(
            f"/api/v1/leave-requests/{travel_late_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert approve_expired.status_code == 409
        assert approve_expired.json()["error"]["code"] == "leave_document_required"
        assert "rejected or cancelled" in approve_expired.json()["error"]["message"]

        # Admin CAN reject the expired travel request
        reject_expired = admin_client.post(
            f"/api/v1/leave-requests/{travel_late_id}/decide",
            {"decision": "rejected", "comment": "Hotel bill deadline missed"},
            format="json",
        )
        assert reject_expired.status_code == 201

        # 3. Sick request created 3 days ago -> upload still allowed while pending -> approval succeeds
        sick_later = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": wed.isoformat(),
                "end_date": wed.isoformat(),
                "reason_category": LeaveReasonCategory.SICK,
                "reason": "Recovering from flu, doctor note uploaded upon discharge",
            },
            format="json",
        )
        assert sick_later.status_code == 201
        sick_later_id = sick_later.json()["id"]

        three_days_ago_ktm = datetime.combine(
            today - timedelta(days=3),
            time(11, 0),
            tzinfo=business_timezone(),
        )
        LeaveRequest.objects.filter(pk=sick_later_id).update(created_at=three_days_ago_ktm)

        up_sick_later = emp_client.post(
            f"/api/v1/leave-requests/{sick_later_id}/documents",
            {"file": SimpleUploadedFile("doctor_reference.pdf", pdf_bytes)},
            format="multipart",
        )
        assert up_sick_later.status_code == 201

        approve_sick = admin_client.post(
            f"/api/v1/leave-requests/{sick_later_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert approve_sick.status_code == 201

    def test_permissions_manager_404_privacy_download_headers_and_audit_notification_hygiene(
        self, auth_client
    ):
        """Verifies:
        - Requester can upload, list, download (streaming attachment with `Content-Disposition: attachment`
          and `X-Content-Type-Options: nosniff`), and delete (while pending and within window).
        - Admin can list and download, sees `documents_count`, but cannot upload or delete on another
          user's request (`403 not_leave_requester`).
        - Department manager can view the team leave request on `/api/v1/leave-requests/team` and
          `/api/v1/leave-requests/{id}`, sees `proof_required` and `has_proof` booleans only (never
          `documents_count`, file names, or URLs), and receives `404` on every document endpoint.
        - Another employee, intern, or student receives `404` on every document endpoint.
        - Notifications and `AuditLog` entries never contain file names, categories, or document contents.
        """
        admin = create_admin()
        eng = create_department(name="Engineering", code="ENGDOC")
        mgr = create_user(role=UserRole.EMPLOYEE, first_name="DeptMgr")
        emp = create_user(role=UserRole.EMPLOYEE, first_name="RequesterEmp")
        other_emp = create_user(role=UserRole.EMPLOYEE, first_name="PeerEmp")
        intern = create_user(role=UserRole.INTERN, first_name="EngIntern")
        student = create_user(role=UserRole.STUDENT, first_name="EngStudent")

        create_membership(user=mgr, department=eng, is_manager=True)
        create_membership(user=emp, department=eng, is_manager=False)
        create_membership(user=other_emp, department=eng, is_manager=False)
        create_membership(user=intern, department=eng, is_manager=False)
        create_membership(user=student, department=eng, is_manager=False)

        lt = create_leave_type(
            name="Casual",
            code="CASPRIV",
            monthly_allowance=Decimal("5.0"),
            tracks_balance=True,
        )
        today = business_today()
        mon = _future_same_month_monday(today)

        emp_client = auth_client(emp)
        admin_client = auth_client(admin)
        mgr_client = auth_client(mgr)

        req_resp = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
                "reason_category": LeaveReasonCategory.SICK,
                "reason": "Confidential medical procedure at hospital",
            },
            format="json",
        )
        assert req_resp.status_code == 201
        req_id = req_resp.json()["id"]
        docs_url = f"/api/v1/leave-requests/{req_id}/documents"

        secret_filename = "Sensitive_Oncology_Bill_2026.pdf"
        secret_pdf_bytes = b"%PDF-1.4\nCONFIDENTIAL_MEDICAL_RECORD_PAYLOAD_98765"

        # 1. Requester uploads two documents (one to delete, one to keep)
        up1 = emp_client.post(
            docs_url,
            {"file": SimpleUploadedFile("Temp_To_Delete.pdf", secret_pdf_bytes)},
            format="multipart",
        )
        assert up1.status_code == 201
        doc1_id = up1.json()["id"]

        up2 = emp_client.post(
            docs_url,
            {"file": SimpleUploadedFile(secret_filename, secret_pdf_bytes)},
            format="multipart",
        )
        assert up2.status_code == 201
        doc2_id = up2.json()["id"]

        # 2. Admin cannot upload or delete on someone else's request -> 403 not_leave_requester
        admin_up = admin_client.post(
            docs_url,
            {"file": SimpleUploadedFile("admin_doc.pdf", secret_pdf_bytes)},
            format="multipart",
        )
        assert admin_up.status_code == 403
        assert admin_up.json()["error"]["code"] == "not_leave_requester"

        admin_del = admin_client.delete(f"{docs_url}/{doc1_id}")
        assert admin_del.status_code == 403
        assert admin_del.json()["error"]["code"] == "not_leave_requester"

        # 3. Department manager, other employee, intern, and student get 404 on EVERY document endpoint
        for forbidden_user in (mgr, other_emp, intern, student):
            c = auth_client(forbidden_user)
            assert c.get(docs_url).status_code == 404
            assert (
                c.post(
                    docs_url,
                    {"file": SimpleUploadedFile("unauth.pdf", secret_pdf_bytes)},
                    format="multipart",
                ).status_code
                == 404
            )
            assert c.get(f"{docs_url}/{doc2_id}/download").status_code == 404
            assert c.delete(f"{docs_url}/{doc1_id}").status_code == 404

        # 4. Requester deletes doc1 while pending and within window -> 204
        del_resp = emp_client.delete(f"{docs_url}/{doc1_id}")
        assert del_resp.status_code == 204
        assert not LeaveDocument.objects.filter(pk=doc1_id).exists()

        # 5. Requester and Admin can list and download doc2
        for allowed_client in (emp_client, admin_client):
            list_resp = allowed_client.get(docs_url)
            assert list_resp.status_code == 200
            items = list_resp.json()
            assert len(items) == 1
            assert items[0]["id"] == doc2_id
            assert items[0]["original_name"] == secret_filename
            assert items[0]["content_type"] == "application/pdf"
            assert items[0]["size_bytes"] == len(secret_pdf_bytes)
            assert "file" not in items[0] and "url" not in items[0]

            dl_resp = allowed_client.get(f"{docs_url}/{doc2_id}/download")
            assert dl_resp.status_code == 200
            assert dl_resp["Content-Type"] == "application/pdf"
            assert dl_resp["X-Content-Type-Options"] == "nosniff"
            assert "attachment" in dl_resp["Content-Disposition"]
            assert secret_filename in dl_resp["Content-Disposition"]
            body = b"".join(dl_resp.streaming_content)
            assert body == secret_pdf_bytes

        # 6. Requester and Admin see `proof_required`, `has_proof`, and `documents_count` on LeaveRequest;
        #    Department manager sees `proof_required` and `has_proof` ONLY (no `documents_count`, no filenames/URLs)
        for full_viewer_client in (emp_client, admin_client):
            detail = full_viewer_client.get(f"/api/v1/leave-requests/{req_id}").json()
            assert detail["reason_category"] == "sick"
            assert detail["proof_required"] is True
            assert detail["has_proof"] is True
            assert detail["documents_count"] == 1

        mgr_team = mgr_client.get("/api/v1/leave-requests/team")
        assert mgr_team.status_code == 200
        mgr_item = next(r for r in mgr_team.json()["results"] if r["id"] == req_id)
        assert mgr_item["proof_required"] is True
        assert mgr_item["has_proof"] is True
        assert "documents_count" not in mgr_item
        assert secret_filename not in str(mgr_item)

        mgr_detail = mgr_client.get(f"/api/v1/leave-requests/{req_id}")
        assert mgr_detail.status_code == 200
        mgr_detail_data = mgr_detail.json()
        assert mgr_detail_data["proof_required"] is True
        assert mgr_detail_data["has_proof"] is True
        assert "documents_count" not in mgr_detail_data
        assert secret_filename not in str(mgr_detail_data)

        # 7. Notifications and AuditLog entries contain NO file names, categories, or document contents
        notifs = list(Notification.objects.filter(related_object_id=req_id))
        assert len(notifs) >= 1
        for n in notifs:
            combined_notif = f"{n.title} {n.message}".lower()
            assert secret_filename.lower() not in combined_notif
            assert "temp_to_delete" not in combined_notif
            assert "sick" not in combined_notif
            assert "confidential_medical_record_payload" not in combined_notif

        upload_audits = list(
            AuditLog.objects.filter(
                action="leave_document.uploaded", target_id__in=[doc1_id, doc2_id]
            )
        )
        delete_audits = list(
            AuditLog.objects.filter(action="leave_document.deleted", target_id=doc1_id)
        )
        download_audits = list(
            AuditLog.objects.filter(action="leave_document.downloaded", target_id=doc2_id)
        )
        assert len(upload_audits) == 2
        assert len(delete_audits) == 1
        assert len(download_audits) == 2

        for audit in [*upload_audits, *delete_audits, *download_audits]:
            serialized_audit = f"{audit.before} {audit.after} {audit.reason}"
            assert secret_filename not in serialized_audit
            assert "Temp_To_Delete.pdf" not in serialized_audit
            assert "CONFIDENTIAL_MEDICAL_RECORD_PAYLOAD_98765" not in serialized_audit
            payload = audit.after if audit.after is not None else audit.before
            assert payload["leave_request_id"] == req_id
            assert payload["document_id"] in (doc1_id, doc2_id)
            assert payload["size_bytes"] == len(secret_pdf_bytes)
            assert audit.actor_id in (emp.id, admin.id)


@pytest.mark.django_db
class TestLeaveRevertPolicy:
    def test_same_day_revert_can_revert_fields_and_admin_revert_notifies_requester(
        self, auth_client, monkeypatch
    ):
        admin = create_admin()
        admin_two = create_admin()
        dept = create_department(name="Engineering", code="REVENG")
        mgr = create_user(role=UserRole.EMPLOYEE, first_name="RevMgr")
        emp = create_user(role=UserRole.EMPLOYEE, first_name="RevEmp")
        create_membership(user=mgr, department=dept, is_manager=True)
        create_membership(user=emp, department=dept, is_manager=False)

        # Pin business_today to a guaranteed weekday (Monday in mid-month so Friday is same month)
        fake_today = _next_weekday(date(2026, 11, 8), 0)
        for mod_path in (
            "core.services.dates.business_today",
            "leave_request.services.dates.business_today",
            "leave_request.services.requests.business_today",
        ):
            monkeypatch.setattr(mod_path, lambda: fake_today)

        lt = create_leave_type(
            name="Casual",
            code="REVCAS",
            is_paid=True,
            tracks_balance=True,
            monthly_allowance=Decimal("5.0"),
        )
        create_leave_balance(
            user=emp,
            leave_type=lt,
            period_start=fake_today.replace(day=1),
            allocated_days=Decimal("5.0"),
        )

        emp_client = auth_client(emp)
        admin_client = auth_client(admin)
        mgr_client = auth_client(mgr)

        # 1. Pending request: can_revert=False, revert_deadline_at=None
        r_same = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": fake_today.isoformat(),
                "end_date": fake_today.isoformat(),
                "reason_category": "other",
                "reason": "Same day urgent family errand",
            },
            format="json",
        )
        assert r_same.status_code == 201
        r_same_data = r_same.json()
        r_same_id = r_same_data["id"]
        assert r_same_data["can_revert"] is False
        assert r_same_data["revert_deadline_at"] is None

        # Approve same-day leave
        dec_same = admin_client.post(
            f"/api/v1/leave-requests/{r_same_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert dec_same.status_code == 201
        decided_at = datetime.fromisoformat(dec_same.json()["decided_at"])
        expected_deadline = decided_at + timedelta(hours=24)

        # Requester & Admin see can_revert=True and revert_deadline_at = decided_at + 24h;
        # non-admin Manager sees can_revert=False
        emp_detail = emp_client.get(f"/api/v1/leave-requests/{r_same_id}").json()
        assert emp_detail["can_revert"] is True
        assert datetime.fromisoformat(emp_detail["revert_deadline_at"]) == expected_deadline

        admin_detail = admin_client.get(f"/api/v1/leave-requests/{r_same_id}").json()
        assert admin_detail["can_revert"] is True
        assert datetime.fromisoformat(admin_detail["revert_deadline_at"]) == expected_deadline

        mgr_detail = mgr_client.get(f"/api/v1/leave-requests/{r_same_id}").json()
        assert mgr_detail["can_revert"] is False
        assert datetime.fromisoformat(mgr_detail["revert_deadline_at"]) == expected_deadline

        # Same-day leave IS revertible within 24h by requester
        revert_same = emp_client.post(
            f"/api/v1/leave-requests/{r_same_id}/cancel",
            {"reason": "Plans changed same day"},
            format="json",
        )
        assert revert_same.status_code == 200
        assert revert_same.json()["status"] == LeaveRequestStatus.CANCELLED
        assert revert_same.json()["can_revert"] is False
        assert revert_same.json()["revert_deadline_at"] is None
        assert LeaveBalance.objects.get(
            user=emp, leave_type=lt, period_start=fake_today.replace(day=1)
        ).used_days == Decimal("0.0")

        # 2. Same-day leave after 24h window -> can_revert=False, POST /cancel -> 409
        r_expired = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": fake_today.isoformat(),
                "end_date": fake_today.isoformat(),
                "reason_category": "other",
                "reason": "Same day leave window expiry test",
            },
            format="json",
        )
        assert r_expired.status_code == 201
        r_expired_id = r_expired.json()["id"]
        dec_expired = admin_client.post(
            f"/api/v1/leave-requests/{r_expired_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert dec_expired.status_code == 201
        LeaveDecision.objects.filter(pk=dec_expired.json()["id"]).update(
            decided_at=timezone.now() - timedelta(hours=25)
        )
        expired_detail = emp_client.get(f"/api/v1/leave-requests/{r_expired_id}").json()
        assert expired_detail["can_revert"] is False
        assert expired_detail["revert_deadline_at"] is not None

        revert_expired = emp_client.post(
            f"/api/v1/leave-requests/{r_expired_id}/cancel",
            {"reason": "Too late"},
            format="json",
        )
        assert revert_expired.status_code == 409
        assert revert_expired.json()["error"]["code"] == "leave_revert_window_closed"

        # 3. Past leave within 24h of approval -> can_revert=False, POST /cancel -> 409
        past_day = fake_today - timedelta(days=3)
        r_past = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": past_day.isoformat(),
                "end_date": past_day.isoformat(),
                "reason_category": "other",
                "reason": "Backdated leave for past check",
            },
            format="json",
        )
        assert r_past.status_code == 201
        r_past_id = r_past.json()["id"]
        assert (
            admin_client.post(
                f"/api/v1/leave-requests/{r_past_id}/decide",
                {"decision": "approved"},
                format="json",
            ).status_code
            == 201
        )
        past_detail = emp_client.get(f"/api/v1/leave-requests/{r_past_id}").json()
        assert past_detail["can_revert"] is False
        revert_past = emp_client.post(f"/api/v1/leave-requests/{r_past_id}/cancel")
        assert revert_past.status_code == 409
        assert revert_past.json()["error"]["code"] == "leave_request_cannot_cancel"

        # 4. Admin reverts someone's approved leave -> requester AND peer admin are notified, acting admin is NOT, reason not leaked
        tue = fake_today + timedelta(days=1)
        r_admin_rev = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": tue.isoformat(),
                "end_date": tue.isoformat(),
                "reason_category": "other",
                "reason": "Future leave for admin revert check",
            },
            format="json",
        )
        assert r_admin_rev.status_code == 201
        r_admin_rev_id = r_admin_rev.json()["id"]
        assert (
            admin_client.post(
                f"/api/v1/leave-requests/{r_admin_rev_id}/decide",
                {"decision": "approved"},
                format="json",
            ).status_code
            == 201
        )

        secret_admin_note = "INTERNAL_ADMIN_REVERT_NOTE_XYZ"
        admin_rev_resp = admin_client.post(
            f"/api/v1/leave-requests/{r_admin_rev_id}/cancel",
            {"reason": secret_admin_note},
            format="json",
        )
        assert admin_rev_resp.status_code == 200
        cancel_notifs = Notification.objects.filter(
            type=NotificationType.LEAVE_CANCELLED,
            related_object_type="leave_request",
            related_object_id=r_admin_rev_id,
        )
        recipient_ids = set(cancel_notifs.values_list("recipient_id", flat=True))
        assert recipient_ids == {emp.id, admin_two.id}
        assert admin.id not in recipient_ids
        for n in cancel_notifs:
            assert secret_admin_note not in n.message
