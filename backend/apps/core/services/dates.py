from datetime import date, datetime
from zoneinfo import ZoneInfo

from django.conf import settings


def business_timezone() -> ZoneInfo:
    """Return the configured business timezone (Asia/Kathmandu by default)."""
    tz_name = getattr(settings, "BUSINESS_TIMEZONE", "Asia/Kathmandu")
    return ZoneInfo(tz_name)


def business_today() -> date:
    """Return the current calendar date in the business timezone."""
    return datetime.now(business_timezone()).date()
