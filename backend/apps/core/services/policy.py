from datetime import date
from typing import Any

from core.models import PolicySetting
from core.services.dates import business_today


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
