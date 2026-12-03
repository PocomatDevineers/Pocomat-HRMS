"""Centralized plain-text notification title and message templates.

Keep all wording here so copy can be updated in one place.
Never include sensitive content (e.g., leave reasons are intentionally excluded).
"""

from datetime import date

MAX_COMMENT_EXCERPT_LEN = 120


def _display_name(user) -> str:
    profile = getattr(user, "profile", None)
    if profile is not None:
        full = f"{profile.first_name} {profile.last_name}".strip()
        if full:
            return full
    return user.email


def _format_date_range(start_date: date, end_date: date) -> str:
    if start_date == end_date:
        return start_date.isoformat()
    return f"{start_date.isoformat()} to {end_date.isoformat()}"


def _excerpt(text: str, max_len: int = MAX_COMMENT_EXCERPT_LEN) -> str:
    cleaned = " ".join((text or "").split())
    if len(cleaned) <= max_len:
        return cleaned
    return f"{cleaned[: max_len - 3].rstrip()}..."


def render_report_submitted(*, author, report_date: date) -> tuple[str, str]:
    name = _display_name(author)
    title = "Daily report submitted"
    message = f"{name} submitted a daily report for {report_date.isoformat()}."
    return title, message


def render_report_reviewed(*, reviewer, report_date: date, status: str) -> tuple[str, str]:
    name = _display_name(reviewer)
    status_label = "approved" if status == "approved" else "needs_changes"
    title = "Daily report reviewed"
    message = (
        f"{name} reviewed your daily report for {report_date.isoformat()} (status: {status_label})."
    )
    return title, message


def render_report_reminder(*, report_date: date) -> tuple[str, str]:
    date_str = report_date.isoformat()
    title = "Daily report reminder"
    message = (
        f"Reminder: please submit your daily report for {date_str} before midnight today. "
        "It can still be edited until the end of tomorrow."
    )
    return title, message


def render_leave_requested(
    *, requester, leave_type_name: str, start_date: date, end_date: date
) -> tuple[str, str]:
    name = _display_name(requester)
    dates = _format_date_range(start_date, end_date)
    title = "New leave request"
    message = f"{name} requested {leave_type_name} for {dates}."
    return title, message


def render_leave_decided(
    *,
    decider,
    leave_type_name: str,
    start_date: date,
    end_date: date,
    decision: str,
    comment: str = "",
) -> tuple[str, str]:
    name = _display_name(decider)
    dates = _format_date_range(start_date, end_date)
    title = f"Leave request {decision}"
    message = f"{name} {decision} your {leave_type_name} request for {dates}."
    short_comment = _excerpt(comment)
    if short_comment:
        message = f"{message} Note: {short_comment}"
    return title, message


def render_leave_cancelled(
    *, requester, leave_type_name: str, start_date: date, end_date: date
) -> tuple[str, str]:
    name = _display_name(requester)
    dates = _format_date_range(start_date, end_date)
    title = "Leave request cancelled"
    message = f"{name} cancelled their {leave_type_name} request for {dates}."
    return title, message


def render_leave_reverted_by_admin(
    *, admin, leave_type_name: str, start_date: date, end_date: date
) -> tuple[str, str]:
    name = _display_name(admin)
    dates = _format_date_range(start_date, end_date)
    title = "Approved leave reverted"
    message = f"{name} reverted your approved {leave_type_name} request for {dates}."
    return title, message


def render_project_member_added(*, project_name: str, role_in_project: str) -> tuple[str, str]:
    title = "Added to project"
    message = f"You were added to project '{project_name}' as {role_in_project}."
    return title, message


def render_project_member_removed(*, project_name: str) -> tuple[str, str]:
    title = "Removed from project"
    message = f"You were removed from project '{project_name}'."
    return title, message


def render_attendance_corrected(*, actor, attendance_date: date, status: str) -> tuple[str, str]:
    name = _display_name(actor)
    title = "Attendance updated"
    message = (
        f"{name} corrected your attendance for {attendance_date.isoformat()} (status: {status})."
    )
    return title, message
