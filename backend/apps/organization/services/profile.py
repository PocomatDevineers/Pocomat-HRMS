from datetime import date

from accounts.models import User
from core.services import business_timezone


def get_employment_window(user: User) -> tuple[date, date | None]:
    """Return `(join_date, end_date)` from EmployeeProfile; fallback to `user.created_at` date.

    Used by both `analytics` and `attendance` so historical employment checks never
    rely on `User.is_active` or duplicate logic.
    """
    profile = getattr(user, "profile", None)
    if profile is not None and profile.join_date is not None:
        return profile.join_date, profile.end_date
    fallback_start = user.created_at.astimezone(business_timezone()).date()
    return fallback_start, profile.end_date if profile is not None else None
