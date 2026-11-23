from django.conf import settings
from django.db import models
from django.utils import timezone

from core.models import UUIDTimestampedModel
from reports.models.report import DailyReport


class ReportReviewStatus(models.TextChoices):
    APPROVED = "approved", "Approved"
    NEEDS_CHANGES = "needs_changes", "Needs Changes"


class ReportReview(UUIDTimestampedModel):
    """Historical review entry for a DailyReport.

    Every review is preserved as history; a report is locked for editing once its
    latest review has `status='approved'`.
    """

    report = models.ForeignKey(
        DailyReport,
        on_delete=models.PROTECT,
        related_name="reviews",
    )
    reviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="report_reviews",
    )
    status = models.CharField(
        max_length=20,
        choices=ReportReviewStatus.choices,
        db_index=True,
    )
    comment = models.TextField(blank=True, default="")
    reviewed_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        db_table = "reports_report_review"
        ordering = ["-reviewed_at", "-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(status__in=ReportReviewStatus.values),
                name="ck_reports_review_status_valid",
            ),
        ]
        indexes = [
            models.Index(fields=["report", "reviewed_at"], name="idx_rep_rev_report_at"),
        ]

    def __str__(self) -> str:
        return f"Review({self.status}) on {self.report_id} by {self.reviewer_id}"
