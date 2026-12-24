import logging
from dataclasses import dataclass, field
from datetime import date, datetime, time

from django.conf import settings
from django.core.mail import EmailMultiAlternatives, mailers
from django.utils import timezone
from django.utils.html import escape

from accounts.models import User
from analytics.services.expected_reports import get_expected_report_users_for_date
from core.services import business_timezone
from notifications.models import NotificationType
from notifications.services import notify_many, render_report_reminder
from reports.models import DailyReport, ReportReminderLog, ReportStatus

logger = logging.getLogger(__name__)

MAX_EMAIL_ERROR_LENGTH = 255


@dataclass
class ReportReminderSummary:
    report_date: date
    is_working_day: bool
    sent: int = 0
    already_sent: int = 0
    failed: int = 0
    skipped: int = 0
    would_remind_emails: list[str] = field(default_factory=list)


def parse_reminder_time(raw_value: str | None = None) -> time:
    """Parse `HH:MM` reminder cutoff time (defaults to `settings.REPORT_REMINDER_TIME` / `20:00`)."""
    text = (
        raw_value
        if raw_value is not None
        else str(getattr(settings, "REPORT_REMINDER_TIME", "20:00"))
    ).strip()
    parts = text.split(":")
    if len(parts) != 2:
        raise ValueError(f"Invalid REPORT_REMINDER_TIME {text!r}; expected HH:MM.")
    hour, minute = int(parts[0]), int(parts[1])
    return time(hour=hour, minute=minute)


def _recipient_greeting(user: User) -> str:
    profile = getattr(user, "profile", None)
    if profile is not None and profile.first_name and profile.first_name.strip():
        return f"Hi {profile.first_name.strip()},"
    return "Hi,"


def build_report_reminder_email(
    *,
    user: User,
    report_date: date,
) -> EmailMultiAlternatives:
    """Build plain-text + HTML daily report reminder email for `user` on `report_date`.

    Never includes report content, leave details, or information about other people.
    """
    date_str = report_date.isoformat()
    greeting = _recipient_greeting(user)
    frontend_base_url = str(getattr(settings, "FRONTEND_BASE_URL", "") or "").strip().rstrip("/")

    subject = f"Daily report reminder for {date_str}"
    text_lines = [
        greeting,
        "",
        f"This is a friendly reminder to submit your daily report for {date_str}.",
        "Your daily report can be submitted before midnight today, and it can still be edited until the end of tomorrow.",
    ]
    if frontend_base_url:
        text_lines.extend(["", f"Open HRMS: {frontend_base_url}"])
    text_body = "\n".join(text_lines)

    escaped_greeting = escape(greeting)
    escaped_date = escape(date_str)
    html_parts = [
        f"<p>{escaped_greeting}</p>",
        (
            f"<p>This is a friendly reminder to submit your daily report for "
            f"<strong>{escaped_date}</strong>.</p>"
        ),
        (
            "<p>Your daily report can be submitted before midnight today, and it can "
            "still be edited until the end of tomorrow.</p>"
        ),
    ]
    if frontend_base_url:
        escaped_url = escape(frontend_base_url)
        html_parts.append(f'<p><a href="{escaped_url}">{escaped_url}</a></p>')
    html_body = "\n".join(html_parts)

    msg = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@pocomat.com"),
        to=[user.email],
    )
    msg.attach_alternative(html_body, "text/html")
    return msg


def _sanitize_email_error(exc: Exception) -> str:
    """Format a short error summary while stripping any configured secrets."""
    raw = " ".join(str(exc).split())
    secrets_to_redact: list[str] = []

    secret_key = getattr(settings, "SECRET_KEY", "")
    if secret_key:
        secrets_to_redact.append(str(secret_key))

    mailers_cfg = getattr(settings, "MAILERS", {})
    if isinstance(mailers_cfg, dict):
        default_cfg = mailers_cfg.get("default", {})
        if isinstance(default_cfg, dict):
            opts = default_cfg.get("OPTIONS", {})
            if isinstance(opts, dict) and opts.get("password"):
                secrets_to_redact.append(str(opts["password"]))

    for secret in secrets_to_redact:
        if secret and secret in raw:
            raw = raw.replace(secret, "[REDACTED]")

    summary = f"{type(exc).__name__}: {raw}" if raw else type(exc).__name__
    return summary[:MAX_EMAIL_ERROR_LENGTH]


def send_missing_report_reminders(
    report_date: date | None = None,
    now: datetime | None = None,
    dry_run: bool = False,
) -> ReportReminderSummary:
    """Find users missing a submitted daily report for `report_date` and send reminders.

    Executes in a strictly bounded O(1) number of SQL queries regardless of user count:
    - Uses shared `get_expected_report_users_for_date` (working day, not holiday, active user,
      expected role, within employment window, not on approved full-day leave).
    - Draft reports do NOT count as submitted (`status=ReportStatus.SUBMITTED` required).
    - Creates `ReportReminderLog` if missing, creates one `report_reminder` in-app notification,
      and sends at most one email per `(user, report_date)`.
    - Rows with `email_sent_at` set are final and never re-sent; rows with `email_error` and
      `email_sent_at is None` are retried on the next run without duplicating notifications.
    """
    effective_now = now if now is not None else timezone.now()
    biz_tz = business_timezone()
    target_date = (
        report_date if report_date is not None else effective_now.astimezone(biz_tz).date()
    )

    is_working_day, expected_users = get_expected_report_users_for_date(
        target_date,
        active_only=True,
    )
    if not is_working_day or not expected_users:
        return ReportReminderSummary(
            report_date=target_date,
            is_working_day=is_working_day,
        )

    expected_user_ids = [u.id for u in expected_users]
    submitted_user_ids = set(
        DailyReport.objects.filter(
            author_id__in=expected_user_ids,
            report_date=target_date,
            status=ReportStatus.SUBMITTED,
        ).values_list("author_id", flat=True)
    )

    submitted_skip_count = len(submitted_user_ids)
    missing_users = [u for u in expected_users if u.id not in submitted_user_ids]
    if not missing_users:
        return ReportReminderSummary(
            report_date=target_date,
            is_working_day=True,
            skipped=submitted_skip_count,
        )

    missing_user_ids = [u.id for u in missing_users]
    existing_logs = {
        log.user_id: log
        for log in ReportReminderLog.objects.filter(
            user_id__in=missing_user_ids,
            report_date=target_date,
        )
    }

    already_sent_count = 0
    actionable_users: list[User] = []
    for user in missing_users:
        existing = existing_logs.get(user.id)
        if existing is not None and existing.email_sent_at is not None:
            already_sent_count += 1
        else:
            actionable_users.append(user)

    if dry_run or not actionable_users:
        return ReportReminderSummary(
            report_date=target_date,
            is_working_day=True,
            sent=0,
            already_sent=already_sent_count,
            failed=0,
            skipped=submitted_skip_count,
            would_remind_emails=[u.email for u in actionable_users] if dry_run else [],
        )

    # Create missing ReportReminderLog rows in 1 bulk query
    new_log_objs = [
        ReportReminderLog(
            user_id=user.id,
            report_date=target_date,
            notification_created=False,
        )
        for user in actionable_users
        if user.id not in existing_logs
    ]
    if new_log_objs:
        ReportReminderLog.objects.bulk_create(new_log_objs, ignore_conflicts=True)
        actionable_ids = [u.id for u in actionable_users]
        logs_by_user_id = {
            log.user_id: log
            for log in ReportReminderLog.objects.filter(
                user_id__in=actionable_ids,
                report_date=target_date,
            )
        }
    else:
        logs_by_user_id = existing_logs

    # Re-check email_sent_at in case a concurrent worker completed while bulk_create ran
    users_to_send: list[User] = []
    users_needing_notif: list[User] = []
    notif_log_ids = []
    for user in actionable_users:
        log = logs_by_user_id[user.id]
        if log.email_sent_at is not None:
            already_sent_count += 1
            continue
        users_to_send.append(user)
        if not log.notification_created:
            users_needing_notif.append(user)
            notif_log_ids.append(log.id)

    if not users_to_send:
        return ReportReminderSummary(
            report_date=target_date,
            is_working_day=True,
            sent=0,
            already_sent=already_sent_count,
            failed=0,
            skipped=submitted_skip_count,
        )

    # Create in-app notifications in 1 bulk query (never rolled back if a later email fails)
    if users_needing_notif:
        notif_title, notif_message = render_report_reminder(report_date=target_date)
        notify_many(
            recipients=users_needing_notif,
            notification_type=NotificationType.REPORT_REMINDER,
            title=notif_title,
            message=notif_message,
            actor=None,
            related_object_type="daily_report",
            related_object_id=None,
        )
        ReportReminderLog.objects.filter(id__in=notif_log_ids).update(
            notification_created=True,
            updated_at=effective_now,
        )
        for user in users_needing_notif:
            logs_by_user_id[user.id].notification_created = True

    # Send emails per user without failing the run or rolling back other users
    sent_count = 0
    failed_count = 0
    logs_to_update: list[ReportReminderLog] = []

    connection = mailers.default
    try:
        try:
            connection.open()
        except Exception:
            pass

        for user in users_to_send:
            log = logs_by_user_id[user.id]
            try:
                msg = build_report_reminder_email(user=user, report_date=target_date)
                delivered = connection.send_messages([msg])
                if not delivered:
                    raise RuntimeError("Email backend reported 0 messages delivered.")
                log.email_sent_at = effective_now
                log.email_error = None
                log.updated_at = effective_now
                sent_count += 1
            except Exception as exc:
                sanitized_error = _sanitize_email_error(exc)
                log.email_error = sanitized_error
                log.updated_at = effective_now
                failed_count += 1
                logger.warning(
                    "Failed to send daily report reminder email for user_id=%s on %s: %s",
                    user.id,
                    target_date.isoformat(),
                    sanitized_error,
                )
                try:
                    connection.close()
                except Exception:
                    pass
            logs_to_update.append(log)
    finally:
        try:
            connection.close()
        except Exception:
            pass

    if logs_to_update:
        ReportReminderLog.objects.bulk_update(
            logs_to_update,
            ["email_sent_at", "email_error", "updated_at"],
        )

    return ReportReminderSummary(
        report_date=target_date,
        is_working_day=True,
        sent=sent_count,
        already_sent=already_sent_count,
        failed=failed_count,
        skipped=submitted_skip_count,
    )
