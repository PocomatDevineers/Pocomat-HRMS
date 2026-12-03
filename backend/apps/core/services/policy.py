from datetime import date
from decimal import Decimal
from typing import Any

from django.conf import settings

from core.models import PolicySetting
from core.services.dates import business_today

_WEEKDAY_NAMES = {
    0: "monday",
    1: "tuesday",
    2: "wednesday",
    3: "thursday",
    4: "friday",
    5: "saturday",
    6: "sunday",
}


def get_policy_value(
    key: str,
    *,
    on_date: date | None = None,
    default: Any = None,
) -> Any:
    """Fetch the policy value effective on the given business date.

    If `on_date` is omitted, defaults to today in the configured business timezone.
    Returns `default` if no policy entry is effective on or before `on_date`.
    """
    lookup_date = on_date or business_today()
    setting = (
        PolicySetting.objects.filter(key=key, effective_from__lte=lookup_date)
        .order_by("-effective_from")
        .first()
    )
    if setting is None:
        return default
    return setting.value


def set_policy_value(
    *,
    key: str,
    value: Any,
    effective_from: date,
    created_by: Any = None,
) -> PolicySetting:
    """Create or update a policy setting for a specific effective date."""
    setting, _ = PolicySetting.objects.update_or_create(
        key=key,
        effective_from=effective_from,
        defaults={
            "value": value,
            "created_by": created_by,
        },
    )
    return setting


def get_active_policy_snapshot() -> dict[str, Any]:
    """Return the active, non-sensitive HRMS policy values read from Django settings and active leave types."""
    from leave_request.models import LeaveType
    from leave_request.services.types_holidays import COMPANY_LEAVE_TYPES_SPEC

    weekly_off_nums = sorted(
        {
            int(day)
            for day in getattr(settings, "LEAVE_WEEKLY_OFF_DAYS", [5, 6])
            if 0 <= int(day) <= 6
        }
    )
    working_nums = [day for day in range(7) if day not in weekly_off_nums]

    active_types = list(LeaveType.objects.filter(is_active=True).order_by("code"))
    if active_types:
        leave_type_items = [
            {
                "code": lt.code,
                "name": lt.name,
                "monthly_allowance": f"{Decimal(lt.monthly_allowance):.1f}",
                "carries_over": bool(lt.carries_over),
                "carry_over_max_days": f"{Decimal(lt.carry_over_max_days):.1f}",
            }
            for lt in active_types
        ]
    else:
        leave_type_items = [
            {
                "code": spec["code"],
                "name": spec["name"],
                "monthly_allowance": f"{Decimal(spec['monthly_allowance']):.1f}",
                "carries_over": bool(spec["carries_over"]),
                "carry_over_max_days": f"{Decimal(spec['carry_over_max_days']):.1f}",
            }
            for spec in COMPANY_LEAVE_TYPES_SPEC
        ]

    casual_item = next((item for item in leave_type_items if item["code"].upper() == "CAS"), None)
    casual_carry_over = (
        {
            "carries_over": casual_item["carries_over"],
            "max_days": casual_item["carry_over_max_days"],
        }
        if casual_item is not None
        else {"carries_over": True, "max_days": "1.0"}
    )

    raw_proof_cats = getattr(settings, "LEAVE_PROOF_REQUIRED_CATEGORIES", ["sick", "travel"])
    if isinstance(raw_proof_cats, str):
        proof_categories = [c.strip().lower() for c in raw_proof_cats.split(",") if c.strip()]
    else:
        proof_categories = [str(c).strip().lower() for c in raw_proof_cats if str(c).strip()]

    return {
        "business_timezone": str(getattr(settings, "BUSINESS_TIMEZONE", "Asia/Kathmandu")),
        "working_days": [_WEEKDAY_NAMES[d] for d in working_nums],
        "working_day_numbers": working_nums,
        "weekly_off_days": [_WEEKDAY_NAMES[d] for d in weekly_off_nums],
        "weekly_off_day_numbers": weekly_off_nums,
        "attendance": {
            "work_start_time": str(getattr(settings, "ATTENDANCE_WORK_START_TIME", "10:00")),
            "work_end_time": str(getattr(settings, "ATTENDANCE_WORK_END_TIME", "15:00")),
            "full_day_minutes": int(getattr(settings, "ATTENDANCE_FULL_DAY_MINUTES", 300)),
            "correction_window_days": int(
                getattr(settings, "ATTENDANCE_CORRECTION_WINDOW_DAYS", 3)
            ),
            "tracked_roles": list(
                getattr(
                    settings, "ATTENDANCE_TRACKED_ROLES", ["admin", "employee", "intern", "student"]
                )
            ),
        },
        "leave": {
            "monthly_allowance_by_type": leave_type_items,
            "casual_carry_over": casual_carry_over,
            "revert_window_hours": int(getattr(settings, "LEAVE_REVERT_WINDOW_HOURS", 24)),
            "reason_min_length": int(getattr(settings, "LEAVE_REASON_MIN_LENGTH", 10)),
            "proof_required_categories": proof_categories,
            "travel_proof_window_days": int(getattr(settings, "LEAVE_TRAVEL_PROOF_WINDOW_DAYS", 0)),
        },
        "daily_reports": {
            "edit_cutoff_days": int(getattr(settings, "REPORT_EDIT_CUTOFF_DAYS", 1)),
            "backfill_window_days": int(getattr(settings, "REPORT_BACKFILL_WINDOW_DAYS", 1)),
        },
    }
