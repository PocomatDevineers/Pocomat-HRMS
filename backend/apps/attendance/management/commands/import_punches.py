import csv
from datetime import datetime
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from attendance.models import Device, PunchSource
from attendance.services import ingest_punches


class Command(BaseCommand):
    help = "Import raw punches from a CSV file (columns: pin, punched_at) via ingest_punches()."

    def add_arguments(self, parser):
        parser.add_argument("--file", required=True, help="Path to CSV file with pin,punched_at.")
        parser.add_argument(
            "--device-serial",
            required=True,
            help="Serial number of the target Device.",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Validate CSV and report row count without inserting or recomputing.",
        )

    def handle(self, *args, **options):
        csv_path = Path(options["file"])
        if not csv_path.exists():
            raise CommandError(f"CSV file not found: {csv_path}")

        serial = options["device_serial"].strip()
        device = Device.objects.filter(serial_number__iexact=serial).first()
        if device is None:
            raise CommandError(f"Device with serial_number={serial!r} not found.")

        rows: list[dict] = []
        with csv_path.open("r", encoding="utf-8-sig", newline="") as fh:
            reader = csv.DictReader(fh)
            if (
                not reader.fieldnames
                or "pin" not in reader.fieldnames
                or "punched_at" not in reader.fieldnames
            ):
                raise CommandError("CSV must contain 'pin' and 'punched_at' header columns.")

            for line_num, raw in enumerate(reader, start=2):
                pin = (raw.get("pin") or "").strip()
                punched_raw = (raw.get("punched_at") or "").strip()
                if not pin or not punched_raw:
                    raise CommandError(f"Line {line_num}: missing pin or punched_at.")
                try:
                    punched_at = datetime.fromisoformat(punched_raw)
                except ValueError as exc:
                    raise CommandError(
                        f"Line {line_num}: invalid ISO datetime {punched_raw!r}."
                    ) from exc

                rows.append(
                    {
                        "pin": pin,
                        "punched_at": punched_at,
                        "status_code": (raw.get("status_code") or "").strip() or None,
                        "verify_type": (raw.get("verify_type") or "").strip() or None,
                        "raw_line": f"{pin},{punched_raw}",
                    }
                )

        if options["dry_run"]:
            self.stdout.write(
                f"[dry-run] Validated {len(rows)} punch row(s) for device {device.serial_number}."
            )
            return

        result = ingest_punches(device=device, rows=rows, source=PunchSource.IMPORT)
        self.stdout.write(
            self.style.SUCCESS(
                f"Imported punches for {device.serial_number}: "
                f"received={result['received']} inserted={result['inserted']} "
                f"duplicates={result['duplicates']} unmapped={result['unmapped']}"
            )
        )
