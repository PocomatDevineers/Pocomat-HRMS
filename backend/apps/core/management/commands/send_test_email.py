from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_email


class Command(BaseCommand):
    help = (
        "Send a single plain-text test email using the configured email backend. "
        "Prints only success or the error type; never prints credentials."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--to",
            dest="recipient",
            required=True,
            help="Destination email address for the test email.",
        )

    def handle(self, *args, **options):
        recipient = str(options["recipient"]).strip()
        try:
            validate_email(recipient)
        except ValidationError as exc:
            raise CommandError("Invalid --to email address.") from exc

        try:
            sent = send_mail(
                subject="Pocomat HRMS test email",
                message=(
                    "This is a plain-text test email from Pocomat HRMS to verify "
                    "email delivery configuration."
                ),
                from_email=getattr(settings, "DEFAULT_FROM_EMAIL", None),
                recipient_list=[recipient],
                fail_silently=False,
            )
        except Exception as exc:
            raise CommandError(f"Failed to send test email: {type(exc).__name__}") from None

        if not sent:
            raise CommandError("Failed to send test email: RuntimeError")

        self.stdout.write(self.style.SUCCESS("Test email sent successfully."))
