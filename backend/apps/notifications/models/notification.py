from django.conf import settings
from django.db import models

from core.models import UUIDTimestampedModel


class NotificationType(models.TextChoices):
    REPORT_SUBMITTED = "report_submitted", "Report Submitted"
    REPORT_REVIEWED = "report_reviewed", "Report Reviewed"
    REPORT_REMINDER = "report_reminder", "Report Reminder"
    LEAVE_REQUESTED = "leave_requested", "Leave Requested"
    LEAVE_DECIDED = "leave_decided", "Leave Decided"
    LEAVE_CANCELLED = "leave_cancelled", "Leave Cancelled"
    PROJECT_MEMBER_ADDED = "project_member_added", "Project Member Added"
    PROJECT_MEMBER_REMOVED = "project_member_removed", "Project Member Removed"
    ATTENDANCE_CORRECTED = "attendance_corrected", "Attendance Corrected"


class Notification(UUIDTimestampedModel):
    """In-app notification for a single user.

    Uses a lightweight `(related_object_type, related_object_id)` reference instead of
    generic foreign keys.
    """

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="notifications",
    )
    type = models.CharField(
        max_length=40,
        choices=NotificationType.choices,
        db_index=True,
    )
    title = models.CharField(max_length=200)
    message = models.TextField()
    related_object_type = models.CharField(max_length=50, blank=True, default="")
    related_object_id = models.UUIDField(null=True, blank=True)
    is_read = models.BooleanField(default=False, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "notifications_notification"
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["recipient", "is_read", "created_at"],
                name="idx_notif_recip_read_created",
            ),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(type__in=NotificationType.values),
                name="ck_notifications_type_valid",
            ),
            models.CheckConstraint(
                condition=~models.Q(title=""),
                name="ck_notifications_title_non_empty",
            ),
            models.CheckConstraint(
                condition=~models.Q(message=""),
                name="ck_notifications_message_non_empty",
            ),
        ]

    def __str__(self) -> str:
        return f"Notification({self.type}) -> {self.recipient_id}"
