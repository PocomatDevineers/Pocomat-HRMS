from notifications.services.notifications import (
    create_notification,
    get_unread_count,
    mark_all_notifications_read,
    mark_notification_read,
    notify_many,
    prune_read_notifications,
)
from notifications.services.templates import (
    render_attendance_corrected,
    render_leave_cancelled,
    render_leave_decided,
    render_leave_requested,
    render_leave_reverted_by_admin,
    render_project_member_added,
    render_project_member_removed,
    render_report_reminder,
    render_report_reviewed,
    render_report_submitted,
)

__all__ = [
    "create_notification",
    "get_unread_count",
    "mark_all_notifications_read",
    "mark_notification_read",
    "notify_many",
    "prune_read_notifications",
    "render_attendance_corrected",
    "render_leave_cancelled",
    "render_leave_decided",
    "render_leave_requested",
    "render_leave_reverted_by_admin",
    "render_project_member_added",
    "render_project_member_removed",
    "render_report_reminder",
    "render_report_reviewed",
    "render_report_submitted",
]
