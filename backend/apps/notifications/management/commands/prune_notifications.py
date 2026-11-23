from django.conf import settings
from django.core.management.base import BaseCommand

from notifications.services import prune_read_notifications


class Command(BaseCommand):
    help = "Delete read notifications older than NOTIFICATION_RETENTION_DAYS (unread are never pruned)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--days",
            type=int,
            default=None,
            help="Override NOTIFICATION_RETENTION_DAYS.",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Report how many read notifications would be deleted without deleting them.",
        )

    def handle(self, *args, **options):
        retention_days = (
            options["days"]
            if options["days"] is not None
            else int(getattr(settings, "NOTIFICATION_RETENTION_DAYS", 90))
        )
        dry_run = bool(options["dry_run"])
        count = prune_read_notifications(retention_days=retention_days, dry_run=dry_run)
        if dry_run:
            self.stdout.write(
                f"[dry-run] Would delete {count} read notification(s) older than {retention_days} days."
            )
        else:
            self.stdout.write(
                self.style.SUCCESS(
                    f"Deleted {count} read notification(s) older than {retention_days} days."
                )
            )
