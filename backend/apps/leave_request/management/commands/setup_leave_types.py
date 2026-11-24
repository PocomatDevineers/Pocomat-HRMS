from django.core.management.base import BaseCommand

from leave_request.services import setup_company_leave_types


class Command(BaseCommand):
    help = (
        "Idempotently create or update the company's canonical leave types "
        "(Casual [CAS], Personal [PER], Period [PRD]) without touching other leave types."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            default=False,
            help="Preview create/update counts without persisting database changes.",
        )

    def handle(self, *args, **options):
        dry_run = bool(options.get("dry_run"))
        result = setup_company_leave_types(dry_run=dry_run)
        prefix = "[DRY RUN] " if dry_run else ""
        self.stdout.write(
            self.style.SUCCESS(
                f"{prefix}Configured company leave types (CAS, PER, PRD): "
                f"created={result['created_count']}, "
                f"updated={result['updated_count']}, "
                f"unchanged={result['unchanged_count']}"
            )
        )
