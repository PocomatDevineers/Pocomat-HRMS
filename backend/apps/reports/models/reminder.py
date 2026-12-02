from django.conf import settings
from django.db import models

from core.models import UUIDTimestampedModel


class ReportReminderLog(UUIDTimestampedModel):
    """Per-user, per-date log for missing daily report reminders.

    Ensures at most one reminder email is ever sent per `(user, report_date)` while
    allowing automatic retries on subsequent runs when `email_error` is set and
    `email_sent_at` is still null.
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="report_reminder_logs",
    )
    report_date = models.DateField(db_index=True)
    notification_created = models.BooleanField(default=False)
    email_sent_at = models.DateTimeField(null=True, blank=True)
    email_error = models.CharField(max_length=255, null=True, blank=True)

    class Meta:
        db_table = "reports_report_reminder_log"
        ordering = ["-report_date", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "report_date"],
                name="uq_reports_reminder_log_user_date",
            ),
        ]
        indexes = [
            models.Index(fields=["report_date", "email_sent_at"], name="idx_rep_rem_date_sent"),
        ]

    def __str__(self) -> str:
        status = "sent" if self.email_sent_at else ("failed" if self.email_error else "pending")
        return f"ReportReminderLog({self.user_id} {self.report_date}) [{status}]"
