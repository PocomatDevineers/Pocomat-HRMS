from datetime import date, timedelta
from decimal import Decimal

import pytest
from django.test import override_settings

from accounts.models import UserRole
from core.models import AuditLog
from core.services import business_today
from leave_request.models import (
    LeaveBalance,
    LeaveDecision,
    LeaveDecisionImmutableError,
    LeaveRequest,
    LeaveRequestStatus,
)
from leave_request.services import get_leave_year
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


@pytest.mark.django_db
class TestLeaveDayCountingAndValidation:
    def test_working_day_counting_with_weekends_holidays_half_days_and_zero_days(self, auth_client):
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(name="Annual", code="AL", is_paid=True, tracks_balance=True)
        today = business_today()

        # Pick a future Friday..Monday span (Fri, Sat[off], Sun, Mon) in the same leave year
        friday = _next_weekday(today, 4)
        if get_leave_year(friday) != get_leave_year(friday + timedelta(days=3)):
            friday = date(friday.year + 1, 1, 8)
            friday = _next_weekday(friday, 4)
        saturday = friday + timedelta(days=1)
        sunday = friday + timedelta(days=2)
        monday = friday + timedelta(days=3)

        create_leave_balance(
            user=emp,
            leave_type=lt,
            year=get_leave_year(friday),
            allocated_days=Decimal("10.0"),
        )
        # Mark Sunday as a Holiday -> Fri..Mon has 2 working days (Fri & Mon; Sat=off, Sun=holiday)
        create_holiday(holiday_date=sunday, name="Test Holiday")

        client = auth_client(emp)

        # Zero working days (Saturday only) -> rejected
        zero_resp = client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": saturday.isoformat(),
                "end_date": saturday.isoformat(),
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
            },
            format="json",
        )
        assert bad_half.status_code == 400
        assert bad_half.json()["error"]["code"] == "invalid_half_day"

        # Multi-day span excludes Saturday (weekly off) and Sunday (holiday) -> 2.0 days
        ok_multi = client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": friday.isoformat(),
                "end_date": monday.isoformat(),
            },
            format="json",
        )
        assert ok_multi.status_code == 201
        assert ok_multi.json()["days_count"] == "2.0"

        # Valid half-day on next Tuesday -> 0.5 days
        tuesday = monday + timedelta(days=1)
        ok_half = client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": tuesday.isoformat(),
                "end_date": tuesday.isoformat(),
                "is_half_day": True,
            },
            format="json",
        )
        assert ok_half.status_code == 201
        assert ok_half.json()["days_count"] == "0.5"

    def test_backdate_limit_and_leave_year_boundary_crossing(self, auth_client):
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(name="Unpaid", code="UL", is_paid=False, tracks_balance=False)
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
            },
            format="json",
        )
        assert backdate_resp.status_code == 400
        assert backdate_resp.json()["error"]["code"] == "leave_backdate_limit_exceeded"

        # Crosses calendar leave year (Dec 30 -> Jan 2) -> rejected
        next_dec = date(today.year, 12, 30)
        if next_dec < today:
            next_dec = date(today.year + 1, 12, 30)
        cross_resp = client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": next_dec.isoformat(),
                "end_date": date(next_dec.year + 1, 1, 2).isoformat(),
            },
            format="json",
        )
        assert cross_resp.status_code == 400
        assert cross_resp.json()["error"]["code"] == "leave_request_crosses_year"

        # Custom LEAVE_YEAR_START_MONTH=4 -> crossing Mar 30 -> Apr 2 rejected
        with override_settings(LEAVE_YEAR_START_MONTH=4):
            mar_30 = date(today.year + 1, 3, 30)
            apr_2 = date(today.year + 1, 4, 2)
            fiscal_cross = client.post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": mar_30.isoformat(),
                    "end_date": apr_2.isoformat(),
                },
                format="json",
            )
            assert fiscal_cross.status_code == 400
            assert fiscal_cross.json()["error"]["code"] == "leave_request_crosses_year"

    def test_leave_year_start_month_7_shifts_year_and_blocks_boundary_crossing(self, auth_client):
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(name="Fiscal Annual", code="FAL", is_paid=True, tracks_balance=True)
        client = auth_client(emp)
        today = business_today()
        target_year = today.year + 1

        with override_settings(LEAVE_YEAR_START_MONTH=7):
            # June belongs to the previous leave year; July starts the new leave year
            june_day = _next_weekday(date(target_year, 6, 10), 0)
            july_day = _next_weekday(date(target_year, 7, 10), 0)
            assert get_leave_year(june_day) == target_year - 1
            assert get_leave_year(july_day) == target_year

            # Crossing June 29 -> July 2 is rejected
            cross = client.post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": date(target_year, 6, 29).isoformat(),
                    "end_date": date(target_year, 7, 2).isoformat(),
                },
                format="json",
            )
            assert cross.status_code == 400
            assert cross.json()["error"]["code"] == "leave_request_crosses_year"

            # Allocating only for `target_year` lets July succeed while June fails
            create_leave_balance(
                user=emp, leave_type=lt, year=target_year, allocated_days=Decimal("5.0")
            )
            june_req = client.post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": june_day.isoformat(),
                    "end_date": june_day.isoformat(),
                },
                format="json",
            )
            assert june_req.status_code == 400
            assert june_req.json()["error"]["code"] == "insufficient_leave_balance"

            july_req = client.post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": july_day.isoformat(),
                    "end_date": july_day.isoformat(),
                },
                format="json",
            )
            assert july_req.status_code == 201
            assert july_req.json()["leave_year"] == target_year

    def test_custom_weekly_off_days_and_backdate_override(self, auth_client):
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(name="Casual", code="CL", is_paid=False, tracks_balance=False)
        client = auth_client(emp)
        today = business_today()

        # Custom weekly off Sat + Sun ([5, 6]): Fri..Mon counts 2 working days (Fri, Mon)
        friday = _next_weekday(today, 4)
        if get_leave_year(friday) != get_leave_year(friday + timedelta(days=3)):
            friday = _next_weekday(date(friday.year + 1, 1, 8), 4)
        monday = friday + timedelta(days=3)

        with override_settings(LEAVE_WEEKLY_OFF_DAYS=[5, 6]):
            resp = client.post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": friday.isoformat(),
                    "end_date": monday.isoformat(),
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
                },
                format="json",
            )
            assert bad.status_code == 400
            assert bad.json()["error"]["code"] == "leave_backdate_limit_exceeded"

            # Find a working day within the last 3 days
            recent = today - timedelta(days=1)
            if recent.weekday() == 5:
                recent = today - timedelta(days=2)
            ok = client.post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": recent.isoformat(),
                    "end_date": recent.isoformat(),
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
        lt = create_leave_type(name="Annual", code="AL", is_paid=True, tracks_balance=True)
        lt_untracked = create_leave_type(
            name="Unpaid", code="UL", is_paid=False, tracks_balance=False
        )

        today = business_today()
        mon1 = _next_weekday(today, 0)
        tue1 = mon1 + timedelta(days=1)
        wed1 = mon1 + timedelta(days=2)
        thu1 = mon1 + timedelta(days=3)
        year = get_leave_year(mon1)

        emp_client = auth_client(emp)
        admin_client = auth_client(admin)

        # 1. No LeaveBalance row when tracks_balance=True -> rejected
        no_bal = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon1.isoformat(),
                "end_date": mon1.isoformat(),
            },
            format="json",
        )
        assert no_bal.status_code == 400
        assert no_bal.json()["error"]["code"] == "insufficient_leave_balance"

        # 2. Untracked leave type (tracks_balance=False) succeeds even with no balance row
        untracked = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt_untracked.id),
                "start_date": thu1.isoformat(),
                "end_date": thu1.isoformat(),
            },
            format="json",
        )
        assert untracked.status_code == 201
        emp_client.post(f"/api/v1/leave-requests/{untracked.json()['id']}/cancel")

        # 3. Allocate 2.0 days for Annual Leave
        create_leave_balance(user=emp, leave_type=lt, year=year, allocated_days=Decimal("2.0"))

        # Submit 1.0 day (mon1) -> pending reserves 1.0 day, remaining = 1.0
        r1 = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon1.isoformat(),
                "end_date": mon1.isoformat(),
                "reason": "Day 1",
            },
            format="json",
        )
        assert r1.status_code == 201
        r1_id = r1.json()["id"]
        assert AuditLog.objects.filter(action="leave_request.submitted", target_id=r1_id).exists()

        # Overlapping request on mon1 -> 409 leave_request_overlap
        overlap = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon1.isoformat(),
                "end_date": tue1.isoformat(),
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
            },
            format="json",
        )
        assert overdraw.status_code == 400
        assert overdraw.json()["error"]["code"] == "insufficient_leave_balance"

        # /me/leave-balances shows pending=1.0, remaining=1.0 in bounded queries
        with django_assert_max_num_queries(4):
            bal_resp = emp_client.get(f"/api/v1/me/leave-balances?year={year}")
            assert bal_resp.status_code == 200
        bal_row = bal_resp.json()["results"][0]
        assert bal_row["pending_days"] == "1.0"
        assert bal_row["used_days"] == "0.0"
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

        # 5. Cancelling future approved request restores used_days back to 0.0
        cancel_resp = emp_client.post(
            f"/api/v1/leave-requests/{r1_id}/cancel",
            {"reason": "Plans changed"},
            format="json",
        )
        assert cancel_resp.status_code == 200
        assert cancel_resp.json()["status"] == LeaveRequestStatus.CANCELLED
        assert AuditLog.objects.filter(action="leave_request.cancelled", target_id=r1_id).exists()

        bal_after_cancel = LeaveBalance.objects.get(user=emp, leave_type=lt, year=year)
        assert bal_after_cancel.used_days == Decimal("0.0")

        # Cancelled request does NOT block re-requesting the same date; rejection releases reservation
        r2 = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon1.isoformat(),
                "end_date": mon1.isoformat(),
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
            leave_year=get_leave_year(today),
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
            },
            format="json",
        )
        assert overlap_approved.status_code == 409
        assert overlap_approved.json()["error"]["code"] == "leave_request_overlap"

    def test_cancel_rules_and_deciding_cancelled_request_conflict(self, auth_client):
        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(name="Annual", code="ALC", is_paid=True, tracks_balance=True)
        today = business_today()
        future_mon = _next_weekday(today, 0)
        year = get_leave_year(future_mon)
        create_leave_balance(user=emp, leave_type=lt, year=year, allocated_days=Decimal("5.0"))

        emp_client = auth_client(emp)
        admin_client = auth_client(admin)

        # Pending cancel succeeds and releases pending reservation
        r_pend = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": future_mon.isoformat(),
                "end_date": future_mon.isoformat(),
            },
            format="json",
        )
        assert r_pend.status_code == 201
        r_pend_id = r_pend.json()["id"]

        # Admin cannot cancel someone else's request
        assert admin_client.post(f"/api/v1/leave-requests/{r_pend_id}/cancel").status_code == 403

        # Requester cancels pending request
        assert emp_client.post(f"/api/v1/leave-requests/{r_pend_id}/cancel").status_code == 200
        bal = emp_client.get(f"/api/v1/me/leave-balances?year={year}").json()["results"][0]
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
            leave_year=get_leave_year(past_day),
        )
        assert (
            emp_client.post(f"/api/v1/leave-requests/{past_approved.id}/cancel").status_code == 409
        )


        emp_client = auth_client(emp)
        admin_client = auth_client(admin)

        # Create and cancel -> same dates allowed again
        r_cancel = emp_client.post(
            "/api/v1/leave-requests",
            {"leave_type_id": str(lt.id), "start_date": mon.isoformat(), "end_date": mon.isoformat()},
            format="json",
        )
        assert r_cancel.status_code == 201
        assert emp_client.post(f"/api/v1/leave-requests/{r_cancel.json()['id']}/cancel").status_code == 200

        # Create and reject -> same dates allowed again
        r_reject = emp_client.post(
            "/api/v1/leave-requests",
            {"leave_type_id": str(lt.id), "start_date": mon.isoformat(), "end_date": mon.isoformat()},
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
            {"leave_type_id": str(lt.id), "start_date": mon.isoformat(), "end_date": mon.isoformat()},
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
            {"leave_type_id": str(lt.id), "start_date": mon.isoformat(), "end_date": tue.isoformat()},
            format="json",
        )
        assert overlap_approved.status_code == 409
        assert overlap_approved.json()["error"]["code"] == "leave_request_overlap"

    def test_cancel_rules_and_deciding_cancelled_request_conflict(self, auth_client):
        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE)
        lt = create_leave_type(name="Annual", code="ALC", is_paid=True, tracks_balance=True)
        today = business_today()
        future_mon = _next_weekday(today, 0)
        year = get_leave_year(future_mon)
        create_leave_balance(user=emp, leave_type=lt, year=year, allocated_days=Decimal("5.0"))

        emp_client = auth_client(emp)
        admin_client = auth_client(admin)

        # Pending cancel succeeds and releases pending reservation
        r_pend = emp_client.post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": future_mon.isoformat(),
                "end_date": future_mon.isoformat(),
            },
            format="json",
        )
        assert r_pend.status_code == 201
        r_pend_id = r_pend.json()["id"]

        # Admin cannot cancel someone else's request
        assert admin_client.post(f"/api/v1/leave-requests/{r_pend_id}/cancel").status_code == 403

        # Requester cancels pending request
        assert emp_client.post(f"/api/v1/leave-requests/{r_pend_id}/cancel").status_code == 200
        bal = emp_client.get(f"/api/v1/me/leave-balances?year={year}").json()["results"][0]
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
            leave_year=get_leave_year(past_day),
        )
        assert emp_client.post(f"/api/v1/leave-requests/{past_approved.id}/cancel").status_code == 409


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

        lt = create_leave_type(name="Annual", code="AL", is_paid=True, tracks_balance=True)
        today = business_today()
        mon = _next_weekday(today, 0)
        tue = mon + timedelta(days=1)
        year = get_leave_year(mon)

        # Allocate different allowances for Employee vs Intern vs Student via bulk endpoint & individual
        admin_client = auth_client(admin_one)
        bulk_emp = admin_client.post(
            "/api/v1/leave-balances/allocate",
            {
                "leave_type_id": str(lt.id),
                "year": year,
                "allocated_days": "15.0",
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
                "leave_type_id": str(lt.id),
                "year": year,
                "allocated_days": "15.0",
                "role": UserRole.EMPLOYEE,
            },
            format="json",
        )
        assert bulk_again.status_code == 201
        assert bulk_again.json()["created_count"] == 0
        assert bulk_again.json()["skipped_count"] == 5

        create_leave_balance(
            user=admin_one, leave_type=lt, year=year, allocated_days=Decimal("15.0")
        )
        create_leave_balance(user=intern, leave_type=lt, year=year, allocated_days=Decimal("5.0"))
        create_leave_balance(user=student, leave_type=lt, year=year, allocated_days=Decimal("3.0"))

        # 1. Self-approval ON (default True): Admin & Manager requests auto-approve
        mgr_auto = auth_client(eng_mgr_a).post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
            },
            format="json",
        )
        assert mgr_auto.status_code == 201
        assert mgr_auto.json()["status"] == LeaveRequestStatus.APPROVED
        assert AuditLog.objects.filter(
            action="leave_request.auto_approved", target_id=mgr_auto.json()["id"]
        ).exists()

        # 2. Self-approval OFF: stays pending, cannot self-decide, peer Admin must decide
        with override_settings(LEAVE_SELF_APPROVAL_FOR_ADMINS_AND_MANAGERS=False):
            admin_req = auth_client(admin_one).post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": mon.isoformat(),
                    "end_date": mon.isoformat(),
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

        # 3. Multi-department employee request: ENG co-manager or OPS manager can decide; PRD manager gets 404
        emp_req = auth_client(multi_emp).post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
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

        # OPS manager approves multi_emp's request
        ops_dec = auth_client(ops_mgr).post(
            f"/api/v1/leave-requests/{emp_req_id}/decide",
            {"decision": "approved"},
            format="json",
        )
        assert ops_dec.status_code == 201

        # 4. Intern and Student use the same rules with their allocated balances
        intern_req = auth_client(intern).post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": tue.isoformat(),
                "end_date": tue.isoformat(),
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

        lt = create_leave_type(name="Annual", code="AL2", is_paid=True, tracks_balance=True)
        today = business_today()
        mon = _next_weekday(today, 0)
        tue = mon + timedelta(days=1)
        year = get_leave_year(mon)

        for u in (admin_one, eng_mgr, emp, intern, student):
            create_leave_balance(user=u, leave_type=lt, year=year, allocated_days=Decimal("10.0"))

        # Self-approval ON: Admin auto-approves on submit and deducts balance
        admin_auto = auth_client(admin_one).post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": mon.isoformat(),
                "end_date": mon.isoformat(),
            },
            format="json",
        )
        assert admin_auto.status_code == 201
        assert admin_auto.json()["status"] == LeaveRequestStatus.APPROVED
        assert LeaveBalance.objects.get(
            user=admin_one, leave_type=lt, year=year
        ).used_days == Decimal("1.0")

        # Self-approval OFF: department manager stays pending, cannot self-decide, another Admin decides
        with override_settings(LEAVE_SELF_APPROVAL_FOR_ADMINS_AND_MANAGERS=False):
            mgr_req = auth_client(eng_mgr).post(
                "/api/v1/leave-requests",
                {
                    "leave_type_id": str(lt.id),
                    "start_date": mon.isoformat(),
                    "end_date": mon.isoformat(),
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

        # Employee, Intern, Student cannot decide own or others' requests
        emp_req = auth_client(emp).post(
            "/api/v1/leave-requests",
            {
                "leave_type_id": str(lt.id),
                "start_date": tue.isoformat(),
                "end_date": tue.isoformat(),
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
        # ENG manager (manages ENG) -> 201
        assert (
            auth_client(eng_mgr)
            .post(
                f"/api/v1/leave-requests/{emp_req_id}/decide",
                {"decision": "approved"},
                format="json",
            )
            .status_code
            == 201
        )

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

        lt = create_leave_type(name="Study Leave", code="STD", is_paid=True, tracks_balance=True)
        year = get_leave_year()

        admin_client = auth_client(admin)
        resp = admin_client.post(
            "/api/v1/leave-balances/allocate",
            {
                "leave_type_id": str(lt.id),
                "year": year,
                "allocated_days": "8.0",
                "role": UserRole.INTERN,
                "department_id": str(eng.id),
                "reason": "ENG intern study allocation",
            },
            format="json",
        )
        assert resp.status_code == 201
        assert resp.json()["created_count"] == 1
        assert resp.json()["skipped_count"] == 0
        assert LeaveBalance.objects.filter(user=eng_intern, leave_type=lt, year=year).exists()
        assert not LeaveBalance.objects.filter(user=eng_emp, leave_type=lt, year=year).exists()
        assert not LeaveBalance.objects.filter(user=ops_intern, leave_type=lt, year=year).exists()

        audit = AuditLog.objects.filter(
            action="leave_balance.bulk_allocated", target_id=str(lt.id)
        ).first()
        assert audit is not None
        assert audit.after["department_id_filter"] == str(eng.id)
        assert audit.after["role_filter"] == UserRole.INTERN

    def test_self_approval_on_and_off_for_admin_and_manager_and_decide_permissions(self, auth_client):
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

        lt = create_leave_type(name="Annual", code="AL2", is_paid=True, tracks_balance=True)
        today = business_today()
        mon = _next_weekday(today, 0)
        tue = mon + timedelta(days=1)
        year = get_leave_year(mon)

        for u in (admin_one, eng_mgr, emp, intern, student):
            create_leave_balance(user=u, leave_type=lt, year=year, allocated_days=Decimal("10.0"))

        # Self-approval ON: Admin auto-approves on submit and deducts balance
        admin_auto = auth_client(admin_one).post(
            "/api/v1/leave-requests",
            {"leave_type_id": str(lt.id), "start_date": mon.isoformat(), "end_date": mon.isoformat()},
            format="json",
        )
        assert admin_auto.status_code == 201
        assert admin_auto.json()["status"] == LeaveRequestStatus.APPROVED
        assert LeaveBalance.objects.get(user=admin_one, leave_type=lt, year=year).used_days == Decimal("1.0")

        # Self-approval OFF: department manager stays pending, cannot self-decide, another Admin decides
        with override_settings(LEAVE_SELF_APPROVAL_FOR_ADMINS_AND_MANAGERS=False):
            mgr_req = auth_client(eng_mgr).post(
                "/api/v1/leave-requests",
                {"leave_type_id": str(lt.id), "start_date": mon.isoformat(), "end_date": mon.isoformat()},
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

        # Employee, Intern, Student cannot decide own or others' requests
        emp_req = auth_client(emp).post(
            "/api/v1/leave-requests",
            {"leave_type_id": str(lt.id), "start_date": tue.isoformat(), "end_date": tue.isoformat()},
            format="json",
        )
        assert emp_req.status_code == 201
        emp_req_id = emp_req.json()["id"]

        # Own decide -> 403
        assert (
            auth_client(emp)
            .post(f"/api/v1/leave-requests/{emp_req_id}/decide", {"decision": "approved"}, format="json")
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
        # ENG manager (manages ENG) -> 201
        assert (
            auth_client(eng_mgr)
            .post(
                f"/api/v1/leave-requests/{emp_req_id}/decide",
                {"decision": "approved"},
                format="json",
            )
            .status_code
            == 201
        )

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

        lt = create_leave_type(name="Study Leave", code="STD", is_paid=True, tracks_balance=True)
        year = get_leave_year()

        admin_client = auth_client(admin)
        resp = admin_client.post(
            "/api/v1/leave-balances/allocate",
            {
                "leave_type_id": str(lt.id),
                "year": year,
                "allocated_days": "8.0",
                "role": UserRole.INTERN,
                "department_id": str(eng.id),
                "reason": "ENG intern study allocation",
            },
            format="json",
        )
        assert resp.status_code == 201
        assert resp.json()["created_count"] == 1
        assert resp.json()["skipped_count"] == 0
        assert LeaveBalance.objects.filter(user=eng_intern, leave_type=lt, year=year).exists()
        assert not LeaveBalance.objects.filter(user=eng_emp, leave_type=lt, year=year).exists()
        assert not LeaveBalance.objects.filter(user=ops_intern, leave_type=lt, year=year).exists()

        audit = AuditLog.objects.filter(
            action="leave_balance.bulk_allocated", target_id=str(lt.id)
        ).first()
        assert audit is not None
        assert audit.after["department_id_filter"] == str(eng.id)
        assert audit.after["role_filter"] == UserRole.INTERN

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
