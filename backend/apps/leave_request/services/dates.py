import re
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal

from django.conf import settings

from core.api.exceptions import ValidationAppError
from core.services import business_today
from leave_request.models import Holiday

_MONTH_RE = re.compile(r"^(\d{4})-(\d{2})$")


def month_start(target_date: date | None = None) -> date:
    """Return the first day of the month for `target_date` (defaults to `business_today()`)."""
    resolved = target_date or business_today()
    return resolved.replace(day=1)


def add_months(period_start: date, months: int) -> date:
    """Shift `period_start` by `months` calendar months, returning the 1st of that month."""
    total = (period_start.year * 12 + (period_start.month - 1)) + months
    year, month_zero = divmod(total, 12)
    return date(year, month_zero + 1, 1)


def format_month(period_start: date) -> str:
    """Format a date as `YYYY-MM`."""
    return f"{period_start.year:04d}-{period_start.month:02d}"


def parse_month_param(
    raw: str | date | None,
    *,
    default_today: bool = True,
    field_name: str = "month",
) -> date:
    """Parse a `YYYY-MM` string (or first-of-month `date`) into `date(YYYY, MM, 1)`."""
    if raw is None or (isinstance(raw, str) and not raw.strip()):
        if default_today:
            return month_start()
        raise ValidationAppError(
            f"{field_name} is required in YYYY-MM format.",
            code="validation_error",
            details={field_name: ["Expected YYYY-MM format."]},
        )

    if isinstance(raw, date):
        if raw.day != 1:
            raise ValidationAppError(
                f"{field_name} must be the first day of a month.",
                code="validation_error",
                details={field_name: ["Expected first day of month (YYYY-MM-01)."]},
            )
        return raw

    text = str(raw).strip()
    match = _MONTH_RE.match(text)
    if not match:
        raise ValidationAppError(
            f"Invalid {field_name} format. Expected YYYY-MM.",
            code="validation_error",
            details={field_name: ["Expected YYYY-MM format."]},
        )

    year, month = int(match.group(1)), int(match.group(2))
    if not (2000 <= year <= 2100 and 1 <= month <= 12):
        raise ValidationAppError(
            f"Invalid {field_name} value.",
            code="validation_error",
            details={field_name: ["Month must be between 01 and 12 (years 2000..2100)."]},
        )
    return date(year, month, 1)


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


def split_working_days_by_month(
    start_date: date,
    end_date: date,
    *,
    is_half_day: bool = False,
) -> tuple[Decimal, dict[date, Decimal]]:
    """Compute total working days and `{period_start: days}` split across calendar months."""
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

    working_dates = get_working_dates(start_date, end_date)
    if not working_dates:
        raise ValidationAppError(
            "Selected date range contains zero working days.",
            code="zero_working_days",
        )

    if is_half_day:
        p_start = working_dates[0].replace(day=1)
        return Decimal("0.5"), {p_start: Decimal("0.5")}

    by_month: dict[date, Decimal] = defaultdict(lambda: Decimal("0.0"))
    for d in working_dates:
        by_month[d.replace(day=1)] += Decimal("1.0")

    total = Decimal(len(working_dates)).quantize(Decimal("0.1"))
    return total, {m: by_month[m].quantize(Decimal("0.1")) for m in sorted(by_month)}


def calculate_working_days(
    start_date: date,
    end_date: date,
    *,
    is_half_day: bool = False,
) -> Decimal:
    """Count working days in `[start_date, end_date]` excluding weekly off days and Holidays."""
    total, _ = split_working_days_by_month(start_date, end_date, is_half_day=is_half_day)
    return total
