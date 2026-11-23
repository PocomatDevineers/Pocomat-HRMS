from datetime import timedelta
from uuid import UUID

from django.core.management.base import BaseCommand, CommandError

from attendance.services import parse_attendance_date_range, recompute_attendance
from core.api.exceptions import ApplicationError
from core.services import business_today


class Command(BaseCommand):
    help = (
        "Recompute AttendanceDay rows for a date range, or for yesterday and today "
        "in Asia/Kathmandu when --daily is passed (or when no dates are given)."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--daily",
            action="store_true",
            help="Recompute yesterday and today in Asia/Kathmandu (recommended daily cron job).",
        )
        parser.add_argument("--date-from", default=None, help="Start date (YYYY-MM-DD).")
        parser.add_argument("--date-to", default=None, help="End date (YYYY-MM-DD).")
        parser.add_argument("--user-id", default=None, help="Optional single user UUID.")

    def handle(self, *args, **options):
        is_daily = options["daily"]
        raw_from = options["date_from"]
        raw_to = options["date_to"]

        if is_daily and (raw_from or raw_to):
            raise CommandError("Cannot combine --daily with --date-from or --date-to.")

        if is_daily or (raw_from is None and raw_to is None):
            today = business_today()
            date_from = today - timedelta(days=1)
            date_to = today
        else:
            if not raw_from or not raw_to:
                raise CommandError("Both --date-from and --date-to are required together.")
            try:
                date_from, date_to = parse_attendance_date_range(
                    date_from=raw_from,
                    date_to=raw_to,
                )
            except ApplicationError as exc:
                raise CommandError(exc.message) from exc

        user_ids = None
        if options["user_id"]:
            try:
                user_ids = [UUID(options["user_id"])]
            except ValueError as exc:
                raise CommandError("Invalid --user-id UUID.") from exc

        counts = recompute_attendance(
            user_ids=user_ids,
            date_from=date_from,
            date_to=date_to,
        )
        self.stdout.write(
            self.style.SUCCESS(
                f"Recomputed attendance {date_from}..{date_to}: "
                f"created={counts['created']} updated={counts['updated']} deleted={counts['deleted']}"
            )
        )
