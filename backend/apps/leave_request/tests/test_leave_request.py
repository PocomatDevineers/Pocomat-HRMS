from calendar import monthrange
from datetime import date, timedelta
from decimal import Decimal
from io import StringIO

import pytest
from django.core.management import CommandError, call_command
from django.test import override_settings
from django.utils import timezone

from accounts.models import UserRole
from core.models import AuditLog
from core.services import business_today
from leave_request.models import (
    LeaveBalance,
    LeaveDecision,
    LeaveDecisionImmutableError,
    LeaveRequest,
    LeaveRequestAllocation,
    LeaveRequestStatus,
    LeaveType,
)
from leave_request.services import add_months, ensure_monthly_balances, format_month, month_start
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

        # Past/today approved request cannot be cancelled
        past_approved = LeaveRequest.objects.create(
            requester=emp,
            leave_type=lt,
            start_date=today,
            end_date=today,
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
