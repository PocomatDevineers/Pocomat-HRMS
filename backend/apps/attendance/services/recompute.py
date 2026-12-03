from collections import defaultdict
from collections.abc import Iterable
from datetime import date, datetime, time, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db import transaction
from django.db.models import Q, QuerySet

from accounts.models import User
from attendance.models import (
    AttendanceCorrection,
    AttendanceDay,
    AttendanceStatus,
    DeviceUserMapping,
    RawPunch,
)
from attendance.services.scope import parse_hhmm
from core.services import business_timezone, business_today
from leave_request.models import Holiday, LeaveRequest, LeaveRequestStatus
from organization.services import get_employment_window


def get_full_day_minutes() -> int:
    """Return configured full-day threshold in worked minutes (reads settings dynamically)."""
    return int(getattr(settings, "ATTENDANCE_FULL_DAY_MINUTES", 300))


def is_full_day_attendance(day: AttendanceDay) -> bool:
    """Return True when `day.worked_minutes` meets or exceeds `ATTENDANCE_FULL_DAY_MINUTES`."""
    return day.worked_minutes >= get_full_day_minutes()


def full_day_present_queryset(queryset: QuerySet[AttendanceDay]) -> QuerySet[AttendanceDay]:
    """Filter an AttendanceDay queryset to present/late days meeting the full-day threshold."""
    return queryset.filter(
        status__in=[AttendanceStatus.PRESENT, AttendanceStatus.LATE],
        worked_minutes__gte=get_full_day_minutes(),
    )


def count_full_day_present(queryset: QuerySet[AttendanceDay]) -> int:
    """Count full-day present/late AttendanceDay rows in `queryset`."""
    return full_day_present_queryset(queryset).count()


def _in_interval(day: date, start: date, end: date | None) -> bool:
    if day < start:
        return False
    return end is None or day <= end


def _collapse_debounced_punches(punches: list[datetime], debounce_seconds: int) -> list[datetime]:
    """Collapse consecutive punches closer than `debounce_seconds`."""
    if not punches:
        return []
    ordered = sorted(punches)
    collapsed = [ordered[0]]
    for ts in ordered[1:]:
        if (ts - collapsed[-1]).total_seconds() >= debounce_seconds:
            collapsed.append(ts)
    return collapsed


def _evaluate_punched_day(
    *,
    first_in: datetime,
    last_out: datetime | None,
    is_half_day_leave: bool,
    work_start: time,
    grace_minutes: int,
    full_day_minutes: int,
    late_marking_enabled: bool,
    biz_tz: ZoneInfo,
) -> tuple[int, str]:
    """Evaluate worked minutes and status for a working day with >= 1 debounced punch.

    Status is determined strictly by punch count (and optional late marking), never
    by worked-hour thresholds:
    - One punch only (or `first_in == last_out` after debounce): `incomplete` (`worked_minutes=0`).
    - Two or more distinct punches: `present` (or `late` when `late_marking_enabled` is True
      and `first_in` exceeds `work_start + grace_minutes`), with `worked_minutes` always
      computed regardless of duration.
    - `full_day_minutes` is retained as reference (halved when `is_half_day_leave` is True).
    """
    _reference_minutes = full_day_minutes // 2 if is_half_day_leave else full_day_minutes
    if last_out is None or last_out <= first_in:
        return 0, AttendanceStatus.INCOMPLETE

    worked_minutes = max(0, int((last_out - first_in).total_seconds() // 60))

    if late_marking_enabled:
        local_in = first_in.astimezone(biz_tz)
        grace_deadline = datetime.combine(local_in.date(), work_start, tzinfo=biz_tz) + timedelta(
            minutes=grace_minutes
        )
        if local_in > grace_deadline:
            return worked_minutes, AttendanceStatus.LATE

    return worked_minutes, AttendanceStatus.PRESENT


@transaction.atomic
def recompute_attendance(
    *,
    user_ids: Iterable[UUID] | None,
    date_from: date,
    date_to: date,
    target_pairs: set[tuple[UUID, date]] | None = None,
    now_override: datetime | None = None,
) -> dict[str, int]:
    """Build or update AttendanceDay rows in a fixed O(1) number of database queries.

    Status rules:
    - Future dates (> today in Asia/Kathmandu) never create AttendanceDay rows.
    - Holiday or weekly off day: `present` (with `first_in`, `last_out`, `worked_minutes`)
      if any punches exist; otherwise `holiday` / `weekly_off`.
    - Approved full-day leave: `on_leave`.
    - Approved half-day leave: `absent` if no punches (subject to today's absent cutoff),
      or evaluated by punch count (`incomplete` for 1 punch, `present`/`late` for >=2 punches).
    - Normal working day: no row yet on today before `ATTENDANCE_ABSENT_CUTOFF_TIME` when
      unpunched; `absent` after cutoff or on past days; `incomplete` if only one punch
      (or `first_in == last_out`); `present` (or `late` if `ATTENDANCE_LATE_MARKING_ENABLED`)
      if two or more distinct punches, with `worked_minutes` always populated.
    - Latest `AttendanceCorrection` always supersedes computed fields.
    """
    biz_tz = business_timezone()
    now_biz = now_override.astimezone(biz_tz) if now_override is not None else datetime.now(biz_tz)
    today = now_biz.date() if now_override is not None else business_today()
    effective_end = min(date_to, today)

    if date_from > effective_end:
        return {"created": 0, "updated": 0, "deleted": 0}

    tracked_roles = set(
        getattr(settings, "ATTENDANCE_TRACKED_ROLES", ["admin", "employee", "intern", "student"])
    )
    weekly_off = set(getattr(settings, "LEAVE_WEEKLY_OFF_DAYS", [5, 6]))
    work_start = parse_hhmm(getattr(settings, "ATTENDANCE_WORK_START_TIME", "10:00"), time(10, 0))
    grace_minutes = int(getattr(settings, "ATTENDANCE_GRACE_MINUTES", 15))
    full_day_minutes = int(getattr(settings, "ATTENDANCE_FULL_DAY_MINUTES", 300))
    late_marking_enabled = bool(getattr(settings, "ATTENDANCE_LATE_MARKING_ENABLED", False))
    debounce_seconds = int(getattr(settings, "ATTENDANCE_DEBOUNCE_SECONDS", 120))
    absent_cutoff = parse_hhmm(
        getattr(settings, "ATTENDANCE_ABSENT_CUTOFF_TIME", "12:00"), time(12, 0)
    )

    # 1. Fetch target users with profiles (1 query)
    if user_ids is not None:
        users = list(User.objects.filter(id__in=list(user_ids)).select_related("profile"))
    else:
        users = list(User.objects.filter(role__in=tracked_roles).select_related("profile"))

    if not users:
        return {"created": 0, "updated": 0, "deleted": 0}

    resolved_user_ids = [u.id for u in users]

    # 2. Fetch holidays once (1 query)
    holidays = set(
        Holiday.objects.filter(date__gte=date_from, date__lte=effective_end).values_list(
            "date", flat=True
        )
    )

    # 3. Fetch approved leave once (1 query)
    approved_leaves = LeaveRequest.objects.filter(
        requester_id__in=resolved_user_ids,
        status=LeaveRequestStatus.APPROVED,
        start_date__lte=effective_end,
        end_date__gte=date_from,
    ).values_list("requester_id", "start_date", "end_date", "is_half_day")

    full_leave_dates: dict[UUID, set[date]] = defaultdict(set)
    half_leave_dates: dict[UUID, set[date]] = defaultdict(set)
    one_day = timedelta(days=1)
    for req_id, l_start, l_end, is_half in approved_leaves:
        cur = max(l_start, date_from)
        stop = min(l_end, effective_end)
        target_set = half_leave_dates[req_id] if is_half else full_leave_dates[req_id]
        while cur <= stop:
            target_set.add(cur)
            cur += one_day

    # 4. Fetch device mappings once (1 query)
    mappings = list(
        DeviceUserMapping.objects.filter(
            user_id__in=resolved_user_ids,
            start_date__lte=effective_end,
        )
        .filter(Q(end_date__isnull=True) | Q(end_date__gte=date_from))
        .select_related("device")
    )

    # 5. Fetch raw punches once for mapped devices/pins with +/-1 day UTC buffer (1 query)
    punches_by_user_day: dict[tuple[UUID, date], list[datetime]] = defaultdict(list)
    if mappings:
        mapping_by_dev_pin: dict[tuple[UUID, str], list[DeviceUserMapping]] = defaultdict(list)
        device_ids = set()
        pins = set()
        for m in mappings:
            mapping_by_dev_pin[(m.device_id, m.pin)].append(m)
            device_ids.add(m.device_id)
            pins.add(m.pin)

        tz_cache: dict[str, ZoneInfo] = {}
        utc_start = datetime.combine(date_from - one_day, time.min, tzinfo=ZoneInfo("UTC"))
        utc_end = datetime.combine(effective_end + one_day, time.max, tzinfo=ZoneInfo("UTC"))

        raw_punches = RawPunch.objects.filter(
            device_id__in=device_ids,
            pin__in=pins,
            punched_at__gte=utc_start,
            punched_at__lte=utc_end,
        ).select_related("device")

        for punch in raw_punches:
            dev_tz_name = punch.device.timezone or "Asia/Kathmandu"
            if dev_tz_name not in tz_cache:
                tz_cache[dev_tz_name] = ZoneInfo(dev_tz_name)
            local_date = punch.punched_at.astimezone(tz_cache[dev_tz_name]).date()
            if local_date < date_from or local_date > effective_end:
                continue
            for m in mapping_by_dev_pin.get((punch.device_id, punch.pin), ()):
                if _in_interval(local_date, m.start_date, m.end_date):
                    punches_by_user_day[(m.user_id, local_date)].append(punch.punched_at)

    # 6. Fetch latest corrections once (1 query)
    latest_correction: dict[tuple[UUID, date], AttendanceCorrection] = {}
    for corr in AttendanceCorrection.objects.filter(
        user_id__in=resolved_user_ids,
        date__gte=date_from,
        date__lte=effective_end,
    ).order_by("created_at", "id"):
        latest_correction[(corr.user_id, corr.date)] = corr

    # 7. Fetch existing AttendanceDay rows once (1 query)
    existing_days: dict[tuple[UUID, date], AttendanceDay] = {
        (row.user_id, row.date): row
        for row in AttendanceDay.objects.filter(
            user_id__in=resolved_user_ids,
            date__gte=date_from,
            date__lte=effective_end,
        )
    }

    # Build day list
    all_days: list[date] = []
    cur = date_from
    while cur <= effective_end:
        all_days.append(cur)
        cur += one_day

    to_create: list[AttendanceDay] = []
    to_update: list[AttendanceDay] = []
    to_delete_ids: list[UUID] = []

    for user in users:
        emp_start, emp_end = get_employment_window(user)
        is_tracked_role = user.role in tracked_roles

        for day in all_days:
            if target_pairs is not None and (user.id, day) not in target_pairs:
                continue

            corr = latest_correction.get((user.id, day))
            raw_list = punches_by_user_day.get((user.id, day), [])
            collapsed = _collapse_debounced_punches(raw_list, debounce_seconds)

            in_employment = _in_interval(day, emp_start, emp_end)
            if not in_employment and corr is None:
                if (user.id, day) in existing_days:
                    to_delete_ids.append(existing_days[(user.id, day)].id)
                continue

            # Determine base computed values
            first_in: datetime | None = collapsed[0] if collapsed else None
            last_out: datetime | None = (
                collapsed[-1] if len(collapsed) >= 2 and collapsed[-1] > collapsed[0] else None
            )
            worked_minutes = 0
            status_val: str | None = None
            source_val = "computed"

            is_holiday = day in holidays
            is_weekly_off = day.weekday() in weekly_off

            if is_holiday or is_weekly_off:
                if collapsed:
                    if last_out is not None:
                        worked_minutes = max(0, int((last_out - first_in).total_seconds() // 60))
                    status_val = AttendanceStatus.PRESENT
                else:
                    if is_tracked_role or corr is not None:
                        status_val = (
                            AttendanceStatus.HOLIDAY if is_holiday else AttendanceStatus.WEEKLY_OFF
                        )
            elif day in full_leave_dates[user.id]:
                if collapsed and last_out is not None:
                    worked_minutes = max(0, int((last_out - first_in).total_seconds() // 60))
                status_val = AttendanceStatus.ON_LEAVE
            else:
                # Working day (possibly half-day approved leave)
                is_half_leave = day in half_leave_dates[user.id]
                if not collapsed:
                    if day == today and now_biz.time() < absent_cutoff:
                        status_val = None  # No row yet before cutoff
                    elif is_tracked_role:
                        status_val = AttendanceStatus.ABSENT
                else:
                    worked_minutes, status_val = _evaluate_punched_day(
                        first_in=first_in,
                        last_out=last_out,
                        is_half_day_leave=is_half_leave,
                        work_start=work_start,
                        grace_minutes=grace_minutes,
                        full_day_minutes=full_day_minutes,
                        late_marking_enabled=late_marking_enabled,
                        biz_tz=biz_tz,
                    )

            # Apply latest AttendanceCorrection if present
            is_corrected = False
            if corr is not None:
                is_corrected = True
                source_val = "correction"
                if corr.corrected_first_in is not None:
                    first_in = corr.corrected_first_in
                if corr.corrected_last_out is not None:
                    last_out = corr.corrected_last_out

                if first_in is not None and last_out is not None and last_out > first_in:
                    worked_minutes = int((last_out - first_in).total_seconds() // 60)
                else:
                    worked_minutes = 0

                if corr.status_override is not None:
                    status_val = corr.status_override
                elif first_in is not None:
                    worked_minutes, status_val = _evaluate_punched_day(
                        first_in=first_in,
                        last_out=last_out,
                        is_half_day_leave=(day in half_leave_dates[user.id]),
                        work_start=work_start,
                        grace_minutes=grace_minutes,
                        full_day_minutes=full_day_minutes,
                        late_marking_enabled=late_marking_enabled,
                        biz_tz=biz_tz,
                    )
                elif status_val is None:
                    status_val = AttendanceStatus.ABSENT

            if status_val is None:
                if (user.id, day) in existing_days:
                    to_delete_ids.append(existing_days[(user.id, day)].id)
                continue

            existing = existing_days.get((user.id, day))
            if existing is None:
                to_create.append(
                    AttendanceDay(
                        user_id=user.id,
                        date=day,
                        first_in=first_in,
                        last_out=last_out,
                        worked_minutes=worked_minutes,
                        status=status_val,
                        is_corrected=is_corrected,
                        source=source_val,
                    )
                )
            else:
                changed = (
                    existing.first_in != first_in
                    or existing.last_out != last_out
                    or existing.worked_minutes != worked_minutes
                    or existing.status != status_val
                    or existing.is_corrected != is_corrected
                    or existing.source != source_val
                )
                if changed:
                    existing.first_in = first_in
                    existing.last_out = last_out
                    existing.worked_minutes = worked_minutes
                    existing.status = status_val
                    existing.is_corrected = is_corrected
                    existing.source = source_val
                    to_update.append(existing)

    if to_create:
        AttendanceDay.objects.bulk_create(to_create, ignore_conflicts=True)
    if to_update:
        AttendanceDay.objects.bulk_update(
            to_update,
            [
                "first_in",
                "last_out",
                "worked_minutes",
                "status",
                "is_corrected",
                "source",
                "updated_at",
            ],
        )
    if to_delete_ids:
        AttendanceDay.objects.filter(id__in=to_delete_ids).delete()

    return {
        "created": len(to_create),
        "updated": len(to_update),
        "deleted": len(to_delete_ids),
    }
