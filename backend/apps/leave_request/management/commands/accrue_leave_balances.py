from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from core.api.exceptions import ValidationAppError
from leave_request.services import bulk_allocate_balances, month_start, parse_month_param


class Command(BaseCommand):
    help = (
        "Idempotently accrue monthly leave balances (with carry-over) up to --month YYYY-MM "
        "(defaults to the current month in Asia/Kathmandu business time)."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--month",
            type=str,
            default=None,
            help="Target month in YYYY-MM format (default: current month in business time).",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            default=False,
            help="Compute and report counts without persisting database changes.",
        )

    def handle(self, *args, **options):
        raw_month = options.get("month")
        dry_run = bool(options.get("dry_run"))
        try:
            target_month = (
                parse_month_param(raw_month, default_today=False)
                if raw_month is not None
                else month_start()
            )
        except ValidationAppError as exc:
            raise CommandError(exc.message) from exc

        with transaction.atomic():
            result = bulk_allocate_balances(
                actor=None,
                month=target_month,
                record_audit_log=False,
            )
            if dry_run:
                transaction.set_rollback(True)

        prefix = "[DRY RUN] " if dry_run else ""
        self.stdout.write(
            self.style.SUCCESS(
                f"{prefix}Accrued leave balances for {result['month']}: "
                f"created={result['created_count']}, skipped={result['skipped_count']}"
            )
        )
