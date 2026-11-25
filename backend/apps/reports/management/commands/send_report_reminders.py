from datetime import date

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from core.services import business_timezone
from reports.services import parse_reminder_time, send_missing_report_reminders


class Command(BaseCommand):
    help = (
        "Send in-app and email reminders to active expected users who have not yet "
        "submitted their daily report for the target date."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--date",
            dest="report_date",
            default=None,
            help="Target report date in YYYY-MM-DD format (defaults to today in business time).",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="List who would be reminded without creating logs, notifications, or sending emails.",
        )
        parser.add_argument(
            "--force",
            action="store_true",
            help="Ignore the REPORT_REMINDER_TIME check.",
        )

    def handle(self, *args, **options):
        now = timezone.now()
        biz_tz = business_timezone()
        now_biz = now.astimezone(biz_tz)

        raw_date = options.get("report_date")
        if raw_date:
            try:
                target_date = date.fromisoformat(str(raw_date).strip())
            except ValueError as exc:
                raise CommandError(
                    f"Invalid --date {raw_date!r}. Expected YYYY-MM-DD format."
                ) from exc
        else:
            target_date = now_biz.date()

        dry_run = bool(options.get("dry_run"))
        force = bool(options.get("force"))

        if not getattr(settings, "REPORT_REMINDER_ENABLED", True):
            self.stdout.write(
                "Skipping daily report reminders: REPORT_REMINDER_ENABLED is false. "
                "(sent=0, already_sent=0, failed=0, skipped=0)"
            )
            return

        try:
            reminder_time = parse_reminder_time()
        except ValueError as exc:
            raise CommandError(str(exc)) from exc

        if not force and now_biz.time() < reminder_time:
            self.stdout.write(
                f"Skipping daily report reminders for {target_date.isoformat()}: "
                f"current business time ({now_biz.strftime('%H:%M')} {biz_tz.key}) is before "
                f"REPORT_REMINDER_TIME ({reminder_time.strftime('%H:%M')}). "
                "Pass --force to override. (sent=0, already_sent=0, failed=0, skipped=0)"
            )
            return

        summary = send_missing_report_reminders(
            report_date=target_date,
            now=now,
            dry_run=dry_run,
        )

        if not summary.is_working_day:
            self.stdout.write(
                f"No reminders for {target_date.isoformat()}: non-working day (weekend or holiday). "
                "(sent=0, already_sent=0, failed=0, skipped=0)"
            )
            return

        if dry_run:
            if summary.would_remind_emails:
                self.stdout.write(
                    f"[DRY RUN] Would remind {len(summary.would_remind_emails)} user(s) for "
                    f"{target_date.isoformat()}: {', '.join(summary.would_remind_emails)}"
                )
            else:
                self.stdout.write(
                    f"[DRY RUN] No users need reminders for {target_date.isoformat()}."
                )
            self.stdout.write(
                f"[DRY RUN] Summary for {target_date.isoformat()}: "
                f"would_send={len(summary.would_remind_emails)}, "
                f"already_sent={summary.already_sent}, failed=0, skipped={summary.skipped}"
            )
            return

        self.stdout.write(
            f"Report reminders summary for {target_date.isoformat()}: "
            f"sent={summary.sent}, already_sent={summary.already_sent}, "
            f"failed={summary.failed}, skipped={summary.skipped}"
        )
