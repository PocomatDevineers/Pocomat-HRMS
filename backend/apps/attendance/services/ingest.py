from collections import defaultdict
from collections.abc import Iterable
from datetime import date, datetime
from uuid import UUID
from zoneinfo import ZoneInfo

from django.db import transaction
from django.utils import timezone

from attendance.models import Device, DeviceUserMapping, PunchSource, RawPunch
from attendance.services.recompute import recompute_attendance
from core.api.exceptions import ValidationAppError


def _in_interval(day: date, start: date, end: date | None) -> bool:
    if day < start:
        return False
    return end is None or day <= end


@transaction.atomic
def ingest_punches(
    *,
    device: Device,
    rows: Iterable[dict],
    source: str = PunchSource.IMPORT,
) -> dict[str, int]:
    """Idempotently bulk-insert RawPunch rows using ON CONFLICT DO NOTHING semantics.

    - Stores unmapped punches as well (so they appear in `/unmapped-punches`).
    - Updates `device.last_seen_at`.
    - Triggers `recompute_attendance` ONLY for affected `(user_id, local_date)` pairs.
    - Uses a fixed O(1) number of queries even for thousands of rows.
    """
    if source not in PunchSource.values:
        raise ValidationAppError(
            "Invalid punch source.",
            code="invalid_punch_source",
            details={"source": [f"Source must be one of: {', '.join(PunchSource.values)}."]},
        )

    dev_tz = ZoneInfo(device.timezone or "Asia/Kathmandu")
    now = timezone.now()
    row_list = list(rows)
    received = len(row_list)

    if received == 0:
        device.last_seen_at = now
        device.save(update_fields=["last_seen_at", "updated_at"])
        return {"received": 0, "inserted": 0, "duplicates": 0, "unmapped": 0}

    punch_objects: list[RawPunch] = []
    unique_pins: set[str] = set()
    parsed_items: list[tuple[str, date]] = []

    for row in row_list:
        pin = str(row.get("pin", "")).strip()
        punched_at = row.get("punched_at")
        if not pin:
            raise ValidationAppError("Punch row missing pin.", code="validation_error")
        if isinstance(punched_at, str):
            punched_at = datetime.fromisoformat(punched_at.strip())
        if not isinstance(punched_at, datetime):
            raise ValidationAppError("Punch row missing valid punched_at.", code="validation_error")
        if timezone.is_naive(punched_at):
            punched_at = punched_at.replace(tzinfo=dev_tz)

        local_date = punched_at.astimezone(dev_tz).date()
        unique_pins.add(pin)
        parsed_items.append((pin, local_date))
        punch_objects.append(
            RawPunch(
                device=device,
                pin=pin,
                punched_at=punched_at,
                status_code=row.get("status_code"),
                verify_type=row.get("verify_type"),
                source=source,
                raw_line=str(row.get("raw_line", "")),
                received_at=now,
            )
        )

    before_count = RawPunch.objects.filter(device=device).count()
    RawPunch.objects.bulk_create(punch_objects, ignore_conflicts=True, batch_size=1000)
    after_count = RawPunch.objects.filter(device=device).count()

    inserted = after_count - before_count
    duplicates = received - inserted

    device.last_seen_at = now
    device.save(update_fields=["last_seen_at", "updated_at"])

    # Resolve mappings in ONE query
    mappings = DeviceUserMapping.objects.filter(device=device, pin__in=unique_pins)
    mappings_by_pin: dict[str, list[DeviceUserMapping]] = defaultdict(list)
    for m in mappings:
        mappings_by_pin[m.pin].append(m)

    affected_pairs: set[tuple[UUID, date]] = set()
    unmapped = 0
    for pin, local_date in parsed_items:
        matched = False
        for m in mappings_by_pin.get(pin, ()):
            if _in_interval(local_date, m.start_date, m.end_date):
                affected_pairs.add((m.user_id, local_date))
                matched = True
        if not matched:
            unmapped += 1

    if affected_pairs:
        affected_user_ids = {uid for uid, _ in affected_pairs}
        min_date = min(d for _, d in affected_pairs)
        max_date = max(d for _, d in affected_pairs)
        recompute_attendance(
            user_ids=affected_user_ids,
            date_from=min_date,
            date_to=max_date,
            target_pairs=affected_pairs,
        )

    return {
        "received": received,
        "inserted": inserted,
        "duplicates": duplicates,
        "unmapped": unmapped,
    }
