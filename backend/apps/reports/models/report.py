from django.conf import settings
from django.db import models

from core.models import UUIDTimestampedModel


class ReportStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    SUBMITTED = "submitted", "Submitted"


class DailyReport(UUIDTimestampedModel):
    """Free-text daily work report. Unique per (author, report_date)."""

    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="daily_reports",
    )
    report_date = models.DateField(db_index=True)
    content = models.TextField()
    project = models.ForeignKey(
        "projects.Project",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="daily_reports",
    )
    status = models.CharField(
        max_length=20,
        choices=ReportStatus.choices,
        default=ReportStatus.DRAFT,
        db_index=True,
    )
    submitted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "reports_daily_report"
        ordering = ["-report_date", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["author", "report_date"],
                name="uq_reports_daily_report_author_date",
            ),
            models.CheckConstraint(
                condition=models.Q(status__in=ReportStatus.values),
                name="ck_reports_daily_report_status_valid",
            ),
            models.CheckConstraint(
                condition=~models.Q(content=""),
                name="ck_reports_daily_report_content_non_empty",
            ),
        ]
        indexes = [
            models.Index(fields=["report_date", "status"], name="idx_rep_date_status"),
            models.Index(fields=["author", "status"], name="idx_rep_author_status"),
        ]

    def __str__(self) -> str:
        return f"Report {self.author_id} ({self.report_date}) [{self.status}]"
