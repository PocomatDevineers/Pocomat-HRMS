from datetime import date, datetime, time, timedelta
from typing import Any

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from accounts.models import User
from core.api.exceptions import (
    ConflictAppError,
    PermissionDeniedAppError,
    ValidationAppError,
)
from core.services import business_timezone, business_today, record_audit
from notifications.models import NotificationType
from notifications.services import (
    create_notification,
    notify_many,
    render_report_reviewed,
    render_report_submitted,
)
from projects.models import Project
from projects.services import is_active_project_member
from reports.models import DailyReport, ReportReview, ReportReviewStatus, ReportStatus
from reports.services.scope import can_review_report, get_report_reviewers


def get_latest_review(report: DailyReport) -> ReportReview | None:
    """Return the most recent review for `report` (uses prefetched list if present)."""
    prefetched = getattr(report, "ordered_reviews", None)
    if prefetched is not None:
        return prefetched[0] if prefetched else None
    return report.reviews.order_by("-reviewed_at", "-created_at").first()


def compute_review_status(report: DailyReport) -> str | None:
    """Compute effective review state for `report`.

    - `None` if report is still a draft and has never been reviewed.
    - `"pending"` if submitted and either never reviewed OR resubmitted after `needs_changes`.
    - `"approved"` / `"needs_changes"` matching the latest review otherwise.
    """
    latest = get_latest_review(report)
    if latest is None:
        return "pending" if report.status == ReportStatus.SUBMITTED else None

    if (
        report.status == ReportStatus.SUBMITTED
        and report.submitted_at is not None
        and report.submitted_at > latest.reviewed_at
    ):
        return "pending"

    return latest.status


def _validate_report_date_for_create(report_date: date) -> None:
    today = business_today()
    if report_date > today:
        raise ValidationAppError(
            "Reports cannot be created for future dates.",
            code="future_report_date",
            details={"report_date": ["Report date cannot be in the future."]},
        )

    backfill_days = int(getattr(settings, "REPORT_BACKFILL_WINDOW_DAYS", 1))
    if (today - report_date).days > backfill_days:
        raise ValidationAppError(
            f"Reports cannot be backfilled more than {backfill_days} days in the past.",
            code="report_backfill_window_exceeded",
            details={"report_date": [f"Report date must be within the last {backfill_days} days."]},
        )


def _validate_project_membership(author: User, project: Project | None) -> None:
    if project is not None and not is_active_project_member(author, project):
        raise ValidationAppError(
            "You must be an active member of the selected project.",
            code="not_project_member",
            details={"project_id": ["Author is not an active member of this project."]},
        )


def get_report_edit_deadline(report: DailyReport) -> datetime:
    """Return the end-of-day edit cutoff datetime in business timezone (Asia/Kathmandu)."""
    cutoff_days = int(getattr(settings, "REPORT_EDIT_CUTOFF_DAYS", 1))
    deadline_date = report.report_date + timedelta(days=cutoff_days)
    return datetime.combine(deadline_date, time(23, 59, 59), tzinfo=business_timezone())


def is_report_editable(report: DailyReport, *, today: date | None = None) -> bool:
    """Return True if `report` is not approved and still within the edit cutoff."""
    latest = get_latest_review(report)
    if latest is not None and latest.status == ReportReviewStatus.APPROVED:
        return False

    current_day = today if today is not None else business_today()
    deadline_date = get_report_edit_deadline(report).astimezone(business_timezone()).date()
    return current_day <= deadline_date


def _ensure_report_editable(report: DailyReport) -> None:
    latest = get_latest_review(report)
    if latest is not None and latest.status == ReportReviewStatus.APPROVED:
        raise ConflictAppError(
            "Approved reports cannot be edited.",
            code="report_already_approved",
        )

    if not is_report_editable(report):
        cutoff_days = int(getattr(settings, "REPORT_EDIT_CUTOFF_DAYS", 1))
        raise ValidationAppError(
            f"Reports can only be edited within {cutoff_days} days of the report date.",
            code="report_edit_cutoff_exceeded",
        )


@transaction.atomic
def create_report(
    *,
    actor: User,
    report_date: date,
    content: str,
    project: Project | None = None,
    status: str = ReportStatus.DRAFT,
    ip_address: str | None = None,
) -> DailyReport:
    """Create a daily report (draft or directly submitted)."""
    _validate_report_date_for_create(report_date)

    cleaned_content = (content or "").strip()
    if not cleaned_content:
        raise ValidationAppError(
            "Report content cannot be empty.",
            code="validation_error",
            details={"content": ["Report content cannot be empty."]},
        )

    if status not in ReportStatus.values:
        raise ValidationAppError(
            "Invalid report status.",
            code="invalid_report_status",
            details={"status": [f"Status must be one of: {', '.join(ReportStatus.values)}."]},
        )

    _validate_project_membership(actor, project)

    if DailyReport.objects.filter(author=actor, report_date=report_date).exists():
        raise ConflictAppError(
            "You already have a report for this date.",
            code="report_already_exists",
            details={"report_date": ["A report for this date already exists."]},
        )

    submitted_at = timezone.now() if status == ReportStatus.SUBMITTED else None
    try:
        report = DailyReport.objects.create(
            author=actor,
            report_date=report_date,
            content=cleaned_content,
            project=project,
            status=status,
            submitted_at=submitted_at,
        )
    except IntegrityError as exc:
        raise ConflictAppError(
            "You already have a report for this date.",
            code="report_already_exists",
        ) from exc

    if report.status == ReportStatus.SUBMITTED:
        record_audit(
            actor=actor,
            action="report.submitted",
            target_type="DailyReport",
            target_id=report.id,
            before=None,
            after={
                "report_date": report.report_date.isoformat(),
                "project_id": str(report.project_id) if report.project_id else None,
                "status": report.status,
                "submitted_at": report.submitted_at.isoformat() if report.submitted_at else None,
            },
            ip_address=ip_address,
        )
        title, message = render_report_submitted(author=actor, report_date=report.report_date)
        notify_many(
            recipients=get_report_reviewers(report),
            notification_type=NotificationType.REPORT_SUBMITTED,
            title=title,
            message=message,
            actor=actor,
            related_object_type="daily_report",
            related_object_id=report.id,
        )

    return report


@transaction.atomic
def update_report(
    *,
    actor: User,
    report: DailyReport,
    data: dict[str, Any],
    ip_address: str | None = None,
) -> DailyReport:
    """Update an author's daily report while editable (not approved and within cutoff)."""
    if report.author_id != actor.pk:
        raise PermissionDeniedAppError(
            "Only the report author may edit this report.",
            code="not_report_author",
        )

    _ensure_report_editable(report)

    if "content" in data and data["content"] is not None:
        cleaned_content = data["content"].strip()
        if not cleaned_content:
            raise ValidationAppError(
                "Report content cannot be empty.",
                code="validation_error",
                details={"content": ["Report content cannot be empty."]},
            )
        report.content = cleaned_content

    if "project" in data:
        new_project = data["project"]
        _validate_project_membership(actor, new_project)
        report.project = new_project

    report.save()
    return report


@transaction.atomic
def submit_report(
    *,
    actor: User,
    report: DailyReport,
    ip_address: str | None = None,
) -> DailyReport:
    """Submit a draft report or resubmit a report after `needs_changes`."""
    if report.author_id != actor.pk:
        raise PermissionDeniedAppError(
            "Only the report author may submit this report.",
            code="not_report_author",
        )

    _ensure_report_editable(report)
    _validate_project_membership(actor, report.project)

    current_review_status = compute_review_status(report)
    if report.status == ReportStatus.SUBMITTED and current_review_status == "pending":
        raise ConflictAppError(
            "This report is already submitted and awaiting review.",
            code="report_already_submitted",
        )

    before = {
        "status": report.status,
        "submitted_at": report.submitted_at.isoformat() if report.submitted_at else None,
    }
    report.status = ReportStatus.SUBMITTED
    report.submitted_at = timezone.now()
    report.save(update_fields=["status", "submitted_at", "updated_at"])

    record_audit(
        actor=actor,
        action="report.submitted",
        target_type="DailyReport",
        target_id=report.id,
        before=before,
        after={
            "status": report.status,
            "submitted_at": report.submitted_at.isoformat(),
            "report_date": report.report_date.isoformat(),
            "project_id": str(report.project_id) if report.project_id else None,
        },
        ip_address=ip_address,
    )
    title, message = render_report_submitted(author=actor, report_date=report.report_date)
    notify_many(
        recipients=get_report_reviewers(report),
        notification_type=NotificationType.REPORT_SUBMITTED,
        title=title,
        message=message,
        actor=actor,
        related_object_type="daily_report",
        related_object_id=report.id,
    )
    return report


@transaction.atomic
def review_report(
    *,
    actor: User,
    report: DailyReport,
    status: str,
    comment: str = "",
    ip_address: str | None = None,
) -> ReportReview:
    """Create a historical ReportReview (`approved` or `needs_changes`) and audit it."""
    if not can_review_report(actor, report):
        raise PermissionDeniedAppError(
            "You are not authorized to review this report.",
            code="cannot_review_report",
        )

    if report.status != ReportStatus.SUBMITTED:
        raise ValidationAppError(
            "Only submitted reports can be reviewed.",
            code="report_not_submitted",
        )

    if status not in ReportReviewStatus.values:
        raise ValidationAppError(
            "Invalid review status.",
            code="invalid_review_status",
            details={"status": [f"Status must be one of: {', '.join(ReportReviewStatus.values)}."]},
        )

    latest = get_latest_review(report)
    if latest is not None and latest.status == ReportReviewStatus.APPROVED:
        raise ConflictAppError(
            "This report has already been approved.",
            code="report_already_approved",
        )

    review = ReportReview.objects.create(
        report=report,
        reviewer=actor,
        status=status,
        comment=(comment or "").strip(),
        reviewed_at=timezone.now(),
    )

    record_audit(
        actor=actor,
        action="report.reviewed",
        target_type="DailyReport",
        target_id=report.id,
        before={"previous_review_status": latest.status if latest else None},
        after={
            "review_id": str(review.id),
            "status": review.status,
            "reviewer_id": str(actor.id),
            "reviewed_at": review.reviewed_at.isoformat(),
        },
        reason=review.comment,
        ip_address=ip_address,
    )
    title, message = render_report_reviewed(
        reviewer=actor,
        report_date=report.report_date,
        status=review.status,
    )
    create_notification(
        recipient=report.author,
        notification_type=NotificationType.REPORT_REVIEWED,
        title=title,
        message=message,
        actor=actor,
        related_object_type="daily_report",
        related_object_id=report.id,
    )
    return review
