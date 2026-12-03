from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from io import StringIO
from zoneinfo import ZoneInfo

import pytest
from django.core.management import CommandError, call_command
from django.test import override_settings

from accounts.models import UserRole
from attendance.models import (
    AttendanceCorrection,
    AttendanceCorrectionImmutableError,
    AttendanceDay,
    AttendanceStatus,
    Device,
    DeviceUserMapping,
    PunchSource,
    RawPunch,
    RawPunchImmutableError,
)
from attendance.services import ingest_punches, recompute_attendance
from core.models import AuditLog
from core.services import business_timezone, business_today
from leave_request.models import LeaveRequest, LeaveRequestAllocation, LeaveRequestStatus
from leave_request.services import (
    cancel_leave_request,
    decide_leave_request,
    delete_holiday,
)
from leave_request.services import (
    create_holiday as create_holiday_service,
)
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

KTM = ZoneInfo("Asia/Kathmandu")


def _ktm_dt(d: date, h: int, m: int, s: int = 0) -> datetime:
    return datetime(d.year, d.month, d.day, h, m, s, tzinfo=KTM)


def _past_monday(days_ago: int = 14) -> date:
    anchor = business_today() - timedelta(days=days_ago)
    return anchor - timedelta(days=anchor.weekday())


@pytest.mark.django_db
class TestIngestDebounceTimezoneAndStatuses:
    def test_ingest_idempotency_unmapped_punches_and_raw_punch_immutability(
        self, auth_client, django_assert_max_num_queries
    ):
        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE, join_date=date(2025, 1, 1))
        device = Device.objects.create(serial_number="ZK-001", name="Main Gate")
        monday = _past_monday()
        DeviceUserMapping.objects.create(
            device=device, pin="101", user=emp, start_date=date(2025, 1, 1)
        )

        rows = [
            {"pin": "101", "punched_at": _ktm_dt(monday, 9, 50)},
            {"pin": "101", "punched_at": _ktm_dt(monday, 18, 5)},
            {"pin": "999", "punched_at": _ktm_dt(monday, 10, 0)},  # unmapped
        ]

        res1 = ingest_punches(device=device, rows=rows, source=PunchSource.IMPORT)
        assert res1 == {"received": 3, "inserted": 3, "duplicates": 0, "unmapped": 1}
        device.refresh_from_db()
        assert device.last_seen_at is not None

        # Re-ingesting identical rows is idempotent
        res2 = ingest_punches(device=device, rows=rows, source=PunchSource.IMPORT)
        assert res2 == {"received": 3, "inserted": 0, "duplicates": 3, "unmapped": 1}
        assert RawPunch.objects.count() == 3

        # RawPunch is append-only
        punch = RawPunch.objects.first()
        with pytest.raises(RawPunchImmutableError):
            punch.pin = "hacked"
            punch.save()
        with pytest.raises(RawPunchImmutableError):
            punch.delete()

        # Unmapped punches listed for Admin in bounded queries
        admin_client = auth_client(admin)
        with django_assert_max_num_queries(4):
            unmapped_resp = admin_client.get("/api/v1/attendance/unmapped-punches")
            assert unmapped_resp.status_code == 200
        assert unmapped_resp.json()["count"] == 1
        assert unmapped_resp.json()["results"][0]["pin"] == "999"
        assert unmapped_resp.json()["results"][0]["punch_count"] == 1

    def test_all_statuses_debounce_midnight_timezone_and_half_day_leave(self):
        emp = create_user(role=UserRole.EMPLOYEE, join_date=date(2025, 1, 1))
        device = Device.objects.create(
            serial_number="ZK-TZ", name="Office", timezone="Asia/Kathmandu"
        )
        DeviceUserMapping.objects.create(
            device=device, pin="10", user=emp, start_date=date(2025, 1, 1)
        )

        # Build a 12-day past window starting Monday:
        # d0 Mon: present (09:55 -> 18:05 = 490m)
        # d1 Tue: present by default (10:20 -> 18:30 = 490m; late only when ATTENDANCE_LATE_MARKING_ENABLED=True)
        # d2 Wed: present (10:00 -> 14:30 = 270m; no half_day status produced)
        # d3 Thu: incomplete (two punches 60s apart collapsed by 120s debounce)
        # d4 Fri: present (10:00 -> 12:00 = 120m; not marked absent by worked hours)
        # d5 Sat: weekly_off (no punches)
        # d6 Sun: weekly_off (no punches)
        # d7 Mon2: on_leave (approved full-day leave)
        # d8 Tue2: approved half-day leave + 250m worked -> present
        # d9 Wed2: working day with NO punches -> absent
        # d10 Thu2: Holiday WITH punches -> present
        # d11 Fri2: Holiday with NO punches -> holiday
        d0 = _past_monday(21)
        days = [d0 + timedelta(days=i) for i in range(12)]

        create_holiday(holiday_date=days[10], name="Holiday With Punch")
        create_holiday(holiday_date=days[11], name="Holiday No Punch")
        lt = create_leave_type(name="Annual", code="ATTAL")
        LeaveRequest.objects.create(
            requester=emp,
            leave_type=lt,
            start_date=days[7],
            end_date=days[7],
            is_half_day=False,
            status=LeaveRequestStatus.APPROVED,
            days_count=Decimal("1.0"),
        )
        LeaveRequest.objects.create(
            requester=emp,
            leave_type=lt,
            start_date=days[8],
            end_date=days[8],
            is_half_day=True,
            status=LeaveRequestStatus.APPROVED,
            days_count=Decimal("0.5"),
        )

        # Include a punch at 18:30 UTC on days[9], which is 00:15 +05:45 on days[10] (midnight boundary!)
        midnight_utc_punch = datetime(
            days[9].year, days[9].month, days[9].day, 18, 30, tzinfo=UTC
        )  # = days[10] 00:15 KTM

        punches = [
            # d0: present
            {"pin": "10", "punched_at": _ktm_dt(days[0], 9, 55), "status_code": "1"},
            {"pin": "10", "punched_at": _ktm_dt(days[0], 18, 5), "status_code": "0"},
            # d1: after 10:15 grace -> present when late marking disabled (default)
            {"pin": "10", "punched_at": _ktm_dt(days[1], 10, 20)},
            {"pin": "10", "punched_at": _ktm_dt(days[1], 18, 30)},
            # d2: 270m worked -> present (no half_day produced)
            {"pin": "10", "punched_at": _ktm_dt(days[2], 10, 0)},
            {"pin": "10", "punched_at": _ktm_dt(days[2], 14, 30)},
            # d3: incomplete (debounced 60s apart)
            {"pin": "10", "punched_at": _ktm_dt(days[3], 10, 0, 0)},
            {"pin": "10", "punched_at": _ktm_dt(days[3], 10, 1, 0)},
            # d4: 120m worked -> present (worked_minutes filled regardless of duration)
            {"pin": "10", "punched_at": _ktm_dt(days[4], 10, 0)},
            {"pin": "10", "punched_at": _ktm_dt(days[4], 12, 0)},
            # d8: half-day leave + 250m worked -> present
            {"pin": "10", "punched_at": _ktm_dt(days[8], 9, 50)},
            {"pin": "10", "punched_at": _ktm_dt(days[8], 14, 0)},
            # d10: holiday with punches (first punch crosses UTC midnight into d10 KTM!)
            {"pin": "10", "punched_at": midnight_utc_punch},
            {"pin": "10", "punched_at": _ktm_dt(days[10], 12, 0)},
        ]
        ingest_punches(device=device, rows=punches, source=PunchSource.IMPORT)
        recompute_attendance(user_ids=[emp.id], date_from=days[0], date_to=days[11])

        by_date = {
            row.date: row
            for row in AttendanceDay.objects.filter(user=emp, date__gte=days[0], date__lte=days[11])
        }
        assert by_date[days[0]].status == AttendanceStatus.PRESENT
        assert by_date[days[0]].worked_minutes == 490
        assert by_date[days[1]].status == AttendanceStatus.PRESENT
        assert by_date[days[1]].worked_minutes == 490
        assert by_date[days[2]].status == AttendanceStatus.PRESENT
        assert by_date[days[2]].worked_minutes == 270
        assert by_date[days[3]].status == AttendanceStatus.INCOMPLETE
        assert by_date[days[3]].last_out is None
        assert by_date[days[3]].worked_minutes == 0
        assert by_date[days[4]].status == AttendanceStatus.PRESENT
        assert by_date[days[4]].worked_minutes == 120
        assert by_date[days[5]].status == AttendanceStatus.WEEKLY_OFF
        assert by_date[days[6]].status == AttendanceStatus.WEEKLY_OFF
        assert by_date[days[7]].status == AttendanceStatus.ON_LEAVE
        assert by_date[days[8]].status == AttendanceStatus.PRESENT
        assert by_date[days[8]].worked_minutes == 250
        assert by_date[days[9]].status == AttendanceStatus.ABSENT
        assert by_date[days[10]].status == AttendanceStatus.PRESENT
        assert by_date[days[10]].first_in == midnight_utc_punch
        assert by_date[days[10]].worked_minutes == 705
        assert by_date[days[11]].status == AttendanceStatus.HOLIDAY

        # Enabling ATTENDANCE_LATE_MARKING_ENABLED produces LATE on d1
        with override_settings(ATTENDANCE_LATE_MARKING_ENABLED=True):
            recompute_attendance(user_ids=[emp.id], date_from=days[1], date_to=days[1])
        assert AttendanceDay.objects.get(user=emp, date=days[1]).status == AttendanceStatus.LATE

    def test_half_day_leave_no_punches_and_reduced_thresholds_and_weekly_off_with_punches(self):
        emp = create_user(role=UserRole.EMPLOYEE, join_date=date(2025, 1, 1))
        device = Device.objects.create(
            serial_number="ZK-HALF", name="Branch Gate", timezone="Asia/Kathmandu"
        )
        DeviceUserMapping.objects.create(
            device=device, pin="20", user=emp, start_date=date(2025, 1, 1)
        )
        lt = create_leave_type(name="Casual", code="ATTHALF")

        # 6-day past window starting Monday:
        # d0 Mon: approved half-day leave with NO punches -> absent (0m)
        # d1 Tue: approved half-day leave + 150m worked (10:00->12:30) -> present (150m)
        # d2 Wed: approved half-day leave + 90m worked (10:00->11:30) -> present (90m)
        # d3 Thu: 3 punches (09:55:00, 09:55:45 [debounced], 18:05:00) -> present (490m)
        # d5 Sat: weekly_off WITH punches (10:00->13:00 = 180m) -> present (180m)
        d0 = _past_monday(28)
        days = [d0 + timedelta(days=i) for i in range(6)]

        for half_day in (days[0], days[1], days[2]):
            LeaveRequest.objects.create(
                requester=emp,
                leave_type=lt,
                start_date=half_day,
                end_date=half_day,
                is_half_day=True,
                status=LeaveRequestStatus.APPROVED,
                days_count=Decimal("0.5"),
            )

        punches = [
            # d1: 150m worked on half-day leave -> present
            {"pin": "20", "punched_at": _ktm_dt(days[1], 10, 0)},
            {"pin": "20", "punched_at": _ktm_dt(days[1], 12, 30)},
            # d2: 90m worked on half-day leave -> present
            {"pin": "20", "punched_at": _ktm_dt(days[2], 10, 0)},
            {"pin": "20", "punched_at": _ktm_dt(days[2], 11, 30)},
            # d3: debounce collapses 09:55:45 into 09:55:00; 18:05:00 survives -> 490m present
            {"pin": "20", "punched_at": _ktm_dt(days[3], 9, 55, 0)},
            {"pin": "20", "punched_at": _ktm_dt(days[3], 9, 55, 45)},
            {"pin": "20", "punched_at": _ktm_dt(days[3], 18, 5, 0)},
            # d5 (Saturday): weekly_off WITH punches -> present (180m)
            {"pin": "20", "punched_at": _ktm_dt(days[5], 10, 0)},
            {"pin": "20", "punched_at": _ktm_dt(days[5], 13, 0)},
        ]
        ingest_punches(device=device, rows=punches, source=PunchSource.IMPORT)
        recompute_attendance(user_ids=[emp.id], date_from=days[0], date_to=days[5])

        by_date = {
            row.date: row
            for row in AttendanceDay.objects.filter(user=emp, date__gte=days[0], date__lte=days[5])
        }
        assert by_date[days[0]].status == AttendanceStatus.ABSENT
        assert by_date[days[0]].worked_minutes == 0
        assert by_date[days[1]].status == AttendanceStatus.PRESENT
        assert by_date[days[1]].worked_minutes == 150
        assert by_date[days[2]].status == AttendanceStatus.PRESENT
        assert by_date[days[2]].worked_minutes == 90
        assert by_date[days[3]].status == AttendanceStatus.PRESENT
        assert by_date[days[3]].first_in == _ktm_dt(days[3], 9, 55, 0)
        assert by_date[days[3]].last_out == _ktm_dt(days[3], 18, 5, 0)
        assert by_date[days[3]].worked_minutes == 490
        assert by_date[days[5]].status == AttendanceStatus.PRESENT
        assert by_date[days[5]].first_in == _ktm_dt(days[5], 10, 0)
        assert by_date[days[5]].last_out == _ktm_dt(days[5], 13, 0)
        assert by_date[days[5]].worked_minutes == 180

    def test_four_hours_present_single_punch_incomplete_late_toggle_and_weekend_off(self):
        emp = create_user(role=UserRole.EMPLOYEE, join_date=date(2025, 1, 1))
        device = Device.objects.create(
            serial_number="ZK-HAND", name="Hand Computed Gate", timezone="Asia/Kathmandu"
        )
        DeviceUserMapping.objects.create(
            device=device, pin="77", user=emp, start_date=date(2025, 1, 1)
        )

        # Full Monday..Sunday week in the past
        monday = _past_monday(14)
        week = [monday + timedelta(days=i) for i in range(7)]

        # Mon: 4 hours worked (10:00 -> 14:00) -> present with worked_minutes = 240
        # Tue: single punch (10:00) -> incomplete with worked_minutes = 0
        # Wed: late arrival (10:25 -> 16:25 = 360m) -> present by default, late when enabled
        # Thu, Fri: no punches -> absent (Monday..Friday expected working days)
        # Sat, Sun: no punches -> weekly_off (Saturday and Sunday off)
        punches = [
            {"pin": "77", "punched_at": _ktm_dt(week[0], 10, 0)},
            {"pin": "77", "punched_at": _ktm_dt(week[0], 14, 0)},
            {"pin": "77", "punched_at": _ktm_dt(week[1], 10, 0)},
            {"pin": "77", "punched_at": _ktm_dt(week[2], 10, 25)},
            {"pin": "77", "punched_at": _ktm_dt(week[2], 16, 25)},
        ]
        ingest_punches(device=device, rows=punches, source=PunchSource.IMPORT)
        recompute_attendance(user_ids=[emp.id], date_from=week[0], date_to=week[6])

        by_date = {
            row.date: row
            for row in AttendanceDay.objects.filter(user=emp, date__gte=week[0], date__lte=week[6])
        }
        assert by_date[week[0]].status == AttendanceStatus.PRESENT
        assert by_date[week[0]].worked_minutes == 240
        assert by_date[week[1]].status == AttendanceStatus.INCOMPLETE
        assert by_date[week[1]].last_out is None
        assert by_date[week[1]].worked_minutes == 0
        assert by_date[week[2]].status == AttendanceStatus.PRESENT
        assert by_date[week[2]].worked_minutes == 360
        assert by_date[week[3]].status == AttendanceStatus.ABSENT
        assert by_date[week[4]].status == AttendanceStatus.ABSENT
        assert by_date[week[5]].status == AttendanceStatus.WEEKLY_OFF
        assert by_date[week[6]].status == AttendanceStatus.WEEKLY_OFF

        with override_settings(ATTENDANCE_LATE_MARKING_ENABLED=True):
            recompute_attendance(user_ids=[emp.id], date_from=week[2], date_to=week[2])
        wed_after = AttendanceDay.objects.get(user=emp, date=week[2])
        assert wed_after.status == AttendanceStatus.LATE
        assert wed_after.worked_minutes == 360

    def test_today_absent_cutoff_future_dates_and_employment_window(self):
        today = business_today()
        # Find a past working day (not Saturday)
        biz_tz = business_timezone()
        d_start = _past_monday(14)
        d_mid = d_start + timedelta(days=2)
        d_end = d_start + timedelta(days=4)

        emp_mid = create_user(role=UserRole.EMPLOYEE, join_date=d_mid)
        emp_left = create_user(role=UserRole.EMPLOYEE, join_date=d_start)
        emp_left.profile.end_date = d_mid
        emp_left.profile.save(update_fields=["end_date"])
        admin = create_admin(join_date=d_start)
        intern_untracked = create_user(role=UserRole.INTERN, join_date=d_start)

        # Employment window & tracked Admin role
        recompute_attendance(
            user_ids=[emp_mid.id, emp_left.id, admin.id],
            date_from=d_start,
            date_to=d_end,
        )
        assert not AttendanceDay.objects.filter(user=emp_mid, date__lt=d_mid).exists()
        assert AttendanceDay.objects.filter(user=emp_mid, date=d_mid).exists()
        assert AttendanceDay.objects.filter(user=emp_left, date=d_mid).exists()
        assert not AttendanceDay.objects.filter(user=emp_left, date__gt=d_mid).exists()
        assert AttendanceDay.objects.filter(user=admin, date=d_mid).exists()

        with override_settings(ATTENDANCE_TRACKED_ROLES=["employee"]):
            recompute_attendance(
                user_ids=[intern_untracked.id],
                date_from=d_start,
                date_to=d_end,
            )
            assert not AttendanceDay.objects.filter(user=intern_untracked).exists()

        # Future dates produce no rows
        recompute_attendance(
            user_ids=[emp_mid.id],
            date_from=today + timedelta(days=1),
            date_to=today + timedelta(days=5),
        )
        assert not AttendanceDay.objects.filter(user=emp_mid, date__gt=today).exists()

        # Today before cutoff (11:00) vs after cutoff (12:30) on a working day
        # Use a guaranteed Monday as `fake_today`
        fake_today = _past_monday(7)
        emp_today = create_user(role=UserRole.EMPLOYEE, join_date=fake_today - timedelta(days=5))
        before_cutoff = datetime.combine(fake_today, time(11, 0), tzinfo=biz_tz)
        after_cutoff = datetime.combine(fake_today, time(12, 30), tzinfo=biz_tz)

        recompute_attendance(
            user_ids=[emp_today.id],
            date_from=fake_today,
            date_to=fake_today,
            now_override=before_cutoff,
        )
        assert not AttendanceDay.objects.filter(user=emp_today, date=fake_today).exists()

        recompute_attendance(
            user_ids=[emp_today.id],
            date_from=fake_today,
            date_to=fake_today,
            now_override=after_cutoff,
        )
        assert (
            AttendanceDay.objects.get(user=emp_today, date=fake_today).status
            == AttendanceStatus.ABSENT
        )


@pytest.mark.django_db
class TestHooksCorrectionsPermissionsAndCommands:
    def test_recompute_hooks_on_leave_approval_and_holiday_create_delete(self, monkeypatch):
        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE, join_date=date(2025, 1, 1))
        d = _past_monday(7)
        recompute_attendance(user_ids=[emp.id], date_from=d, date_to=d)
        assert AttendanceDay.objects.get(user=emp, date=d).status == AttendanceStatus.ABSENT

        # Holiday creation flips absent -> holiday; deletion flips holiday -> absent
        hol = create_holiday_service(actor=admin, holiday_date=d, name="Special Holiday")
        assert AttendanceDay.objects.get(user=emp, date=d).status == AttendanceStatus.HOLIDAY
        delete_holiday(actor=admin, holiday=hol)
        assert AttendanceDay.objects.get(user=emp, date=d).status == AttendanceStatus.ABSENT

        # Leave approval flips absent -> on_leave
        lt = create_leave_type(name="Annual", code="HOOKAL", is_paid=True, tracks_balance=True)
        bal = create_leave_balance(
            user=emp,
            leave_type=lt,
            period_start=d.replace(day=1),
            allocated_days=Decimal("10.0"),
        )
        req = LeaveRequest.objects.create(
            requester=emp,
            leave_type=lt,
            start_date=d,
            end_date=d,
            is_half_day=False,
            status=LeaveRequestStatus.PENDING,
            days_count=Decimal("1.0"),
        )
        LeaveRequestAllocation.objects.create(
            leave_request=req,
            leave_balance=bal,
            days=Decimal("1.0"),
        )
        decide_leave_request(actor=admin, leave_request=req, decision="approved")
        assert AttendanceDay.objects.get(user=emp, date=d).status == AttendanceStatus.ON_LEAVE

        # Leave cancellation of an approved leave triggers recompute and flips on_leave -> absent
        monkeypatch.setattr(
            "leave_request.services.requests.business_today", lambda: d - timedelta(days=1)
        )
        cancel_leave_request(actor=emp, leave_request=req, reason="Plans changed")
        assert AttendanceDay.objects.get(user=emp, date=d).status == AttendanceStatus.ABSENT

    def test_corrections_supersede_audit_notification_no_self_and_scoping(
        self, auth_client, django_assert_max_num_queries
    ):
        admin = create_admin()
        admin_two = create_admin()
        eng = create_department(name="Engineering", code="CENG")
        ops = create_department(name="Operations", code="COPS")

        eng_mgr = create_user(role=UserRole.EMPLOYEE, join_date=date(2025, 1, 1))
        eng_emp = create_user(role=UserRole.EMPLOYEE, join_date=date(2025, 1, 1))
        ops_emp = create_user(role=UserRole.EMPLOYEE, join_date=date(2025, 1, 1))
        intern = create_user(role=UserRole.INTERN, join_date=date(2025, 1, 1))
        student = create_user(role=UserRole.STUDENT, join_date=date(2025, 1, 1))

        create_membership(user=eng_mgr, department=eng, is_manager=True)
        create_membership(user=eng_emp, department=eng)
        create_membership(user=ops_emp, department=ops)

        today = business_today()
        d = today - timedelta(days=1)
        recompute_attendance(user_ids=[eng_emp.id, ops_emp.id], date_from=d, date_to=d)

        mgr_client = auth_client(eng_mgr)
        admin_client = auth_client(admin)
        admin_two_client = auth_client(admin_two)

        # 1. Admin cannot correct own attendance -> 403 cannot_correct_own_attendance
        self_corr = admin_client.post(
            "/api/v1/attendance/corrections",
            {
                "user_id": str(admin.id),
                "date": d.isoformat(),
                "status_override": "present",
                "reason": "Self",
            },
            format="json",
        )
        assert self_corr.status_code == 403
        assert self_corr.json()["error"]["code"] == "cannot_correct_own_attendance"

        # 2. Department manager cannot create corrections (even for team members) -> 403 permission_denied
        mgr_corr = mgr_client.post(
            "/api/v1/attendance/corrections",
            {
                "user_id": str(eng_emp.id),
                "date": d.isoformat(),
                "status_override": "present",
                "reason": "Manager attempted correction",
            },
            format="json",
        )
        assert mgr_corr.status_code == 403
        assert mgr_corr.json()["error"]["code"] == "permission_denied"

        # 3. Admin corrects eng_emp -> updates day, audits, notifies eng_emp (not admin)
        c1 = admin_client.post(
            "/api/v1/attendance/corrections",
            {
                "user_id": str(eng_emp.id),
                "date": d.isoformat(),
                "corrected_first_in": _ktm_dt(d, 9, 55).isoformat(),
                "corrected_last_out": _ktm_dt(d, 18, 0).isoformat(),
                "reason": "Forgot to punch",
            },
            format="json",
        )
        assert c1.status_code == 201
        day = AttendanceDay.objects.get(user=eng_emp, date=d)
        assert day.is_corrected is True
        assert day.status == AttendanceStatus.PRESENT
        assert day.worked_minutes == 485
        assert AuditLog.objects.filter(
            action="attendance.corrected", target_id=c1.json()["id"]
        ).exists()
        assert Notification.objects.filter(
            recipient=eng_emp,
            type=NotificationType.ATTENDANCE_CORRECTED,
        ).exists()
        assert not Notification.objects.filter(
            recipient=admin,
            type=NotificationType.ATTENDANCE_CORRECTED,
        ).exists()

        # 4. Second correction supersedes first while preserving history; immutable
        c2 = admin_two_client.post(
            "/api/v1/attendance/corrections",
            {
                "user_id": str(eng_emp.id),
                "date": d.isoformat(),
                "status_override": AttendanceStatus.HALF_DAY,
                "reason": "Manual status override",
            },
            format="json",
        )
        assert c2.status_code == 201
        assert AttendanceCorrection.objects.filter(user=eng_emp, date=d).count() == 2
        day.refresh_from_db()
        assert day.status == AttendanceStatus.HALF_DAY

        corr_obj = AttendanceCorrection.objects.get(pk=c1.json()["id"])
        with pytest.raises(AttendanceCorrectionImmutableError):
            corr_obj.reason = "edited"
            corr_obj.save()
        with pytest.raises(AttendanceCorrectionImmutableError):
            corr_obj.delete()

        # 5. Correction window: day 3 allowed (201), day 4 and future date rejected (409 correction_window_closed)
        day_3 = today - timedelta(days=3)
        day_4 = today - timedelta(days=4)
        future_day = today + timedelta(days=1)

        ok_day_3 = admin_client.post(
            "/api/v1/attendance/corrections",
            {
                "user_id": str(eng_emp.id),
                "date": day_3.isoformat(),
                "status_override": AttendanceStatus.PRESENT,
                "reason": "Within 3-day window",
            },
            format="json",
        )
        assert ok_day_3.status_code == 201

        closed_day_4 = admin_client.post(
            "/api/v1/attendance/corrections",
            {
                "user_id": str(eng_emp.id),
                "date": day_4.isoformat(),
                "status_override": AttendanceStatus.PRESENT,
                "reason": "Outside 3-day window",
            },
            format="json",
        )
        assert closed_day_4.status_code == 409
        assert closed_day_4.json()["error"]["code"] == "correction_window_closed"

        closed_future = admin_client.post(
            "/api/v1/attendance/corrections",
            {
                "user_id": str(eng_emp.id),
                "date": future_day.isoformat(),
                "status_override": AttendanceStatus.PRESENT,
                "reason": "Future date",
            },
            format="json",
        )
        assert closed_future.status_code == 409
        assert closed_future.json()["error"]["code"] == "correction_window_closed"

        # 6. Endpoint permissions across roles + bounded query counts
        for non_mgr in (eng_emp, intern, student):
            c = auth_client(non_mgr)
            assert c.get("/api/v1/attendance/me").status_code == 200
            assert c.get("/api/v1/attendance/team").status_code == 403
            assert c.get("/api/v1/attendance/devices").status_code == 403
            assert c.get("/api/v1/attendance/device-mappings").status_code == 403
            assert c.get("/api/v1/attendance/unmapped-punches").status_code == 403
            assert (
                c.post(
                    "/api/v1/attendance/recompute",
                    {"date_from": d.isoformat(), "date_to": d.isoformat()},
                    format="json",
                ).status_code
                == 403
            )

        # Manager keeps read access to eng_emp day & team attendance, gets 404 on ops_emp day & team?user_id=ops_emp
        ops_day = AttendanceDay.objects.get(user=ops_emp, date=d)
        assert mgr_client.get(f"/api/v1/attendance/days/{day.id}").status_code == 200
        assert mgr_client.get(f"/api/v1/attendance/days/{ops_day.id}").status_code == 404
        assert mgr_client.get(f"/api/v1/attendance/team?user_id={ops_emp.id}").status_code == 404

        with django_assert_max_num_queries(4):
            assert (
                auth_client(eng_emp)
                .get(f"/api/v1/attendance/me?date_from={d.isoformat()}&date_to={d.isoformat()}")
                .status_code
                == 200
            )
        with django_assert_max_num_queries(6):
            assert (
                mgr_client.get(
                    f"/api/v1/attendance/team?date_from={d.isoformat()}&date_to={d.isoformat()}"
                ).status_code
                == 200
            )

    def test_csv_import_command_dry_run_and_real_import_and_openapi_routes(
        self, tmp_path, api_client
    ):
        emp = create_user(role=UserRole.EMPLOYEE, join_date=date(2025, 1, 1))
        device = Device.objects.create(serial_number="CSV-01", name="CSV Device")
        DeviceUserMapping.objects.create(
            device=device, pin="55", user=emp, start_date=date(2025, 1, 1)
        )
        d = _past_monday(7)
        csv_file = tmp_path / "punches.csv"
        csv_file.write_text(
            "pin,punched_at\n"
            f"55,{_ktm_dt(d, 9, 55).isoformat()}\n"
            f"55,{_ktm_dt(d, 18, 10).isoformat()}\n",
            encoding="utf-8",
        )

        # --dry-run does not insert
        out_dry = StringIO()
        call_command(
            "import_punches",
            "--file",
            str(csv_file),
            "--device-serial",
            "CSV-01",
            "--dry-run",
            stdout=out_dry,
        )
        assert "Validated 2 punch row(s)" in out_dry.getvalue()
        assert RawPunch.objects.count() == 0

        # Real import inserts and recomputes AttendanceDay
        out_real = StringIO()
        call_command(
            "import_punches",
            "--file",
            str(csv_file),
            "--device-serial",
            "CSV-01",
            stdout=out_real,
        )
        assert "inserted=2" in out_real.getvalue()
        assert AttendanceDay.objects.get(user=emp, date=d).status == AttendanceStatus.PRESENT

        # recompute_attendance command runs cleanly with explicit range and --daily
        out_rec = StringIO()
        call_command(
            "recompute_attendance",
            "--date-from",
            d.isoformat(),
            "--date-to",
            d.isoformat(),
            stdout=out_rec,
        )
        assert "Recomputed attendance" in out_rec.getvalue()

        today = business_today()
        yesterday = today - timedelta(days=1)
        out_daily = StringIO()
        call_command("recompute_attendance", "--daily", stdout=out_daily)
        assert f"Recomputed attendance {yesterday}..{today}" in out_daily.getvalue()

        out_default = StringIO()
        call_command("recompute_attendance", stdout=out_default)
        assert f"Recomputed attendance {yesterday}..{today}" in out_default.getvalue()

        with pytest.raises(CommandError):
            call_command(
                "recompute_attendance", "--daily", "--date-from", d.isoformat(), stdout=StringIO()
            )

        # OpenAPI includes all attendance endpoints and NO /iclock routes
        schema = api_client.get("/api/schema/?format=json").json()["paths"]
        for expected in (
            "/api/v1/attendance/me",
            "/api/v1/attendance/team",
            "/api/v1/attendance/days/{id}",
            "/api/v1/attendance/corrections",
            "/api/v1/attendance/devices",
            "/api/v1/attendance/devices/{id}",
            "/api/v1/attendance/device-mappings",
            "/api/v1/attendance/device-mappings/{id}",
            "/api/v1/attendance/unmapped-punches",
            "/api/v1/attendance/recompute",
        ):
            assert expected in schema, f"Missing OpenAPI path: {expected}"
        assert not any("iclock" in p.lower() for p in schema)

    def test_is_full_day_flag_filter_and_present_counts(self, auth_client):
        from attendance.services import count_full_day_present

        admin = create_admin()
        emp = create_user(role=UserRole.EMPLOYEE, join_date=date(2025, 1, 1))
        device = Device.objects.create(
            serial_number="ZK-FULLDAY", name="Full Day Gate", timezone="Asia/Kathmandu"
        )
        DeviceUserMapping.objects.create(
            device=device, pin="88", user=emp, start_date=date(2025, 1, 1)
        )

        monday = _past_monday(14)
        tuesday = monday + timedelta(days=1)

        # Mon: 4h59m (299m), Tue: 5h00m (300m)
        punches = [
            {"pin": "88", "punched_at": _ktm_dt(monday, 10, 0)},
            {"pin": "88", "punched_at": _ktm_dt(monday, 14, 59)},
            {"pin": "88", "punched_at": _ktm_dt(tuesday, 10, 0)},
            {"pin": "88", "punched_at": _ktm_dt(tuesday, 15, 0)},
        ]
        ingest_punches(device=device, rows=punches, source=PunchSource.IMPORT)
        recompute_attendance(user_ids=[emp.id], date_from=monday, date_to=tuesday)

        emp_client = auth_client(emp)
        admin_client = auth_client(admin)

        me_resp = emp_client.get(
            f"/api/v1/attendance/me?date_from={monday.isoformat()}&date_to={tuesday.isoformat()}"
        )
        assert me_resp.status_code == 200
        rows_by_date = {r["date"]: r for r in me_resp.json()["results"]}
        assert rows_by_date[monday.isoformat()]["worked_minutes"] == 299
        assert rows_by_date[monday.isoformat()]["status"] == AttendanceStatus.PRESENT
        assert rows_by_date[monday.isoformat()]["is_full_day"] is False
        assert rows_by_date[tuesday.isoformat()]["worked_minutes"] == 300
        assert rows_by_date[tuesday.isoformat()]["status"] == AttendanceStatus.PRESENT
        assert rows_by_date[tuesday.isoformat()]["is_full_day"] is True

        # Filter ?is_full_day=true and ?status=present&is_full_day=true exclude 4h59m
        full_only = emp_client.get(
            f"/api/v1/attendance/me?date_from={monday.isoformat()}&date_to={tuesday.isoformat()}&status=present&is_full_day=true"
        )
        assert full_only.status_code == 200
        assert [r["date"] for r in full_only.json()["results"]] == [tuesday.isoformat()]

        not_full = emp_client.get(
            f"/api/v1/attendance/me?date_from={monday.isoformat()}&date_to={tuesday.isoformat()}&is_full_day=false"
        )
        assert not_full.status_code == 200
        assert [r["date"] for r in not_full.json()["results"]] == [monday.isoformat()]

        # Detail endpoint includes is_full_day
        mon_obj = AttendanceDay.objects.get(user=emp, date=monday)
        tue_obj = AttendanceDay.objects.get(user=emp, date=tuesday)
        assert (
            emp_client.get(f"/api/v1/attendance/days/{mon_obj.id}").json()["is_full_day"] is False
        )
        assert emp_client.get(f"/api/v1/attendance/days/{tue_obj.id}").json()["is_full_day"] is True

        # Team endpoint supports ?is_full_day=true
        team_full = admin_client.get(
            f"/api/v1/attendance/team?user_id={emp.id}&date_from={monday.isoformat()}&date_to={tuesday.isoformat()}&is_full_day=true"
        )
        assert team_full.status_code == 200
        assert [r["date"] for r in team_full.json()["results"]] == [tuesday.isoformat()]

        # Helper count excludes 4h59m and counts 5h00m
        assert count_full_day_present(AttendanceDay.objects.filter(user=emp)) == 1

        # Threshold is read from settings, not hardcoded
        with override_settings(ATTENDANCE_FULL_DAY_MINUTES=240):
            override_resp = emp_client.get(
                f"/api/v1/attendance/me?date_from={monday.isoformat()}&date_to={tuesday.isoformat()}&is_full_day=true"
            )
            assert override_resp.status_code == 200
            assert len(override_resp.json()["results"]) == 2
            assert all(r["is_full_day"] is True for r in override_resp.json()["results"])
            assert count_full_day_present(AttendanceDay.objects.filter(user=emp)) == 2

    def test_admin_tracked_gets_weekly_off_on_saturday_and_absent_on_weekday(self):
        from django.conf import settings as django_settings

        assert "admin" in django_settings.ATTENDANCE_TRACKED_ROLES
        admin = create_admin(join_date=date(2025, 1, 1))
        monday = _past_monday(14)
        saturday = monday + timedelta(days=5)

        recompute_attendance(user_ids=None, date_from=monday, date_to=saturday)

        assert AttendanceDay.objects.get(user=admin, date=monday).status == AttendanceStatus.ABSENT
        assert (
            AttendanceDay.objects.get(user=admin, date=saturday).status
            == AttendanceStatus.WEEKLY_OFF
        )

    def test_correction_post_checks_admin_role_before_user_lookup(self, auth_client):
        import uuid

        admin = create_admin()
        dept = create_department(name="Engineering", code="CORRORD")
        mgr = create_user(role=UserRole.EMPLOYEE, join_date=date(2025, 1, 1))
        emp = create_user(role=UserRole.EMPLOYEE, join_date=date(2025, 1, 1))
        create_membership(user=mgr, department=dept, is_manager=True)
        create_membership(user=emp, department=dept, is_manager=False)

        today = business_today()
        d = today - timedelta(days=1)

        # Non-admin (both employee and manager) posting for an existing user -> 403
        for non_admin in (emp, mgr):
            client = auth_client(non_admin)
            existing_resp = client.post(
                "/api/v1/attendance/corrections",
                {
                    "user_id": str(emp.id),
                    "date": d.isoformat(),
                    "status_override": AttendanceStatus.PRESENT,
                    "reason": "Attempt on existing user",
                },
                format="json",
            )
            assert existing_resp.status_code == 403
            assert existing_resp.json()["error"]["code"] == "permission_denied"

            # Non-admin posting for a nonexistent user -> ALSO 403 (not 404)
            unknown_resp = client.post(
                "/api/v1/attendance/corrections",
                {
                    "user_id": str(uuid.uuid4()),
                    "date": d.isoformat(),
                    "status_override": AttendanceStatus.PRESENT,
                    "reason": "Attempt to probe user ID",
                },
                format="json",
            )
            assert unknown_resp.status_code == 403
            assert unknown_resp.json()["error"]["code"] == "permission_denied"

        # Admin posting for a nonexistent user -> 404
        admin_unknown = auth_client(admin).post(
            "/api/v1/attendance/corrections",
            {
                "user_id": str(uuid.uuid4()),
                "date": d.isoformat(),
                "status_override": AttendanceStatus.PRESENT,
                "reason": "Unknown target user",
            },
            format="json",
        )
        assert admin_unknown.status_code == 404
