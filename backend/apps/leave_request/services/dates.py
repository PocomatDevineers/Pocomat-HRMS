from datetime import date, timedelta
from decimal import Decimal

from django.conf import settings

from core.api.exceptions import ValidationAppError
from core.services import business_today
from leave_request.models import Holiday


def get_leave_year(target_date: date | None = None) -> int:
    """Compute the leave year for `target_date` using `LEAVE_YEAR_START_MONTH` (default 1)."""
    resolved = target_date or business_today()
    start_month = int(getattr(settings, "LEAVE_YEAR_START_MONTH", 1))
    if not 1 <= start_month <= 12:
        start_month = 1
    return resolved.year if resolved.month >= start_month else resolved.year - 1


def get_working_dates(start_date: date, end_date: date) -> list[date]:
    """Return ordered working dates in `[start_date, end_date]`.

    Excludes configured `LEAVE_WEEKLY_OFF_DAYS` (default `[5, 6]`) and `Holiday` rows
    fetched in a single range query. Returns `[]` if `end_date < start_date` or no
    working days fall in the range.
    """
    if end_date < start_date:
        return []

    weekly_off = set(getattr(settings, "LEAVE_WEEKLY_OFF_DAYS", [5, 6]))
    holidays = set(
        Holiday.objects.filter(date__gte=start_date, date__lte=end_date).values_list(
            "date", flat=True
        )
    )

    working: list[date] = []
    cursor = start_date
    one_day = timedelta(days=1)
    while cursor <= end_date:
        if cursor.weekday() not in weekly_off and cursor not in holidays:
            working.append(cursor)
        cursor += one_day
    return working


def calculate_working_days(
    start_date: date,
    end_date: date,
    *,
    is_half_day: bool = False,
) -> Decimal:
    """Count working days in `[start_date, end_date]` excluding weekly off days and Holidays."""
    if end_date < start_date:
        raise ValidationAppError(
            "End date cannot be earlier than start date.",
            code="invalid_date_range",
            details={"end_date": ["End date must be on or after start date."]},
        )

    if is_half_day and start_date != end_date:
        raise ValidationAppError(
            "Half-day leave is only valid when start_date equals end_date.",
            code="invalid_half_day",
            details={"is_half_day": ["Half-day leave requires start_date == end_date."]},
        )

    working_days = len(get_working_dates(start_date, end_date))
    if working_days == 0:
        raise ValidationAppError(
            "Selected date range contains zero working days.",
            code="zero_working_days",
        )

    if is_half_day:
        return Decimal("0.5")
    return Decimal(working_days).quantize(Decimal("0.1"))
