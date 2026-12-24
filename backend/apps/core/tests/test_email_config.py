import os
import smtplib
import subprocess
import sys
from io import StringIO
from pathlib import Path

import pytest
from django.core import mail
from django.core.management import CommandError, call_command
from django.test import override_settings

from accounts.services.users import create_account
from core.api.exceptions import ValidationAppError
from tests.factories import create_admin

BACKEND_DIR = Path(__file__).resolve().parents[3]


class TestEmailSettingsConfig:
    def test_development_default_uses_console_backend_without_credentials(self):
        from config.settings.email_config import build_email_settings

        cfg = build_email_settings({})
        assert cfg["backend"] == "django.core.mail.backends.console.EmailBackend"
        assert cfg["mailers"]["default"] == {
            "BACKEND": "django.core.mail.backends.console.EmailBackend"
        }
        assert cfg["timeout"] == 10

    def test_gmail_smtp_defaults_and_timeout_from_env(self):
        from config.settings.email_config import build_email_settings

        cfg = build_email_settings(
            {
                "EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
                "SMTP_GMAIL": "pocomat.hrms@gmail.com",
                "SMTP_APP_PASSWORD": "abcd efgh ijkl mnop",
            }
        )
        opts = cfg["mailers"]["default"]["OPTIONS"]
        assert cfg["mailers"]["default"]["BACKEND"] == "django.core.mail.backends.smtp.EmailBackend"
        assert opts["host"] == "smtp.gmail.com"
        assert opts["port"] == 587
        assert opts["use_tls"] is True
        assert opts["use_ssl"] is False
        assert opts["username"] == "pocomat.hrms@gmail.com"
        assert opts["password"] == "abcdefghijklmnop"
        assert opts["timeout"] == 10
        assert cfg["default_from_email"] == "Pocomat HRMS <pocomat.hrms@gmail.com>"

    def test_standard_email_env_vars_and_custom_timeout(self):
        from config.settings.email_config import build_email_settings

        cfg = build_email_settings(
            {
                "EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
                "EMAIL_HOST": "smtp.gmail.com",
                "EMAIL_PORT": "587",
                "EMAIL_USE_TLS": "True",
                "EMAIL_USE_SSL": "False",
                "EMAIL_HOST_USER": "hr.pocomat@gmail.com",
                "EMAIL_HOST_PASSWORD": " qwer tyui opas dfgh ",
                "EMAIL_TIMEOUT": "15",
                "DEFAULT_FROM_EMAIL": "Pocomat HR <hr.pocomat@gmail.com>",
            }
        )
        opts = cfg["mailers"]["default"]["OPTIONS"]
        assert opts["username"] == "hr.pocomat@gmail.com"
        assert opts["password"] == "qwertyuiopasdfgh"
        assert opts["timeout"] == 15
        assert cfg["default_from_email"] == "Pocomat HR <hr.pocomat@gmail.com>"

    def test_default_from_email_uses_authenticated_gmail_address(self):
        from config.settings.email_config import build_email_settings

        # Mismatched sender gets rewritten to authenticated Gmail address with display name
        cfg = build_email_settings(
            {
                "EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
                "SMTP_GMAIL": "pocomat.hrms@gmail.com",
                "SMTP_APP_PASSWORD": "abcdefghijklmnop",
                "DEFAULT_FROM_EMAIL": "noreply@pocomat.com",
            }
        )
        assert cfg["default_from_email"] == "Pocomat HRMS <pocomat.hrms@gmail.com>"

        # Bare matching Gmail address gets display name added
        cfg_bare = build_email_settings(
            {
                "EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
                "SMTP_GMAIL": "pocomat.hrms@gmail.com",
                "SMTP_APP_PASSWORD": "abcdefghijklmnop",
                "DEFAULT_FROM_EMAIL": "pocomat.hrms@gmail.com",
            }
        )
        assert cfg_bare["default_from_email"] == "Pocomat HRMS <pocomat.hrms@gmail.com>"

    def test_production_validation_rejects_console_locmem_and_missing_creds(self):
        from config.settings.email_config import (
            build_email_settings,
            validate_production_email_settings,
        )

        # Default (console) rejected
        with pytest.raises(RuntimeError, match="EMAIL_BACKEND"):
            validate_production_email_settings(build_email_settings({}))

        # Explicit locmem rejected
        with pytest.raises(RuntimeError, match="EMAIL_BACKEND"):
            validate_production_email_settings(
                build_email_settings(
                    {
                        "EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend",
                        "EMAIL_HOST_USER": "pocomat.hrms@gmail.com",
                        "EMAIL_HOST_PASSWORD": "abcdefghijklmnop",
                    }
                )
            )

        # Missing user rejected
        with pytest.raises(RuntimeError, match="EMAIL_HOST_USER"):
            validate_production_email_settings(
                build_email_settings(
                    {
                        "EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
                        "EMAIL_HOST_PASSWORD": "abcdefghijklmnop",
                    }
                )
            )

        # Missing password rejected
        with pytest.raises(RuntimeError, match="EMAIL_HOST_PASSWORD"):
            validate_production_email_settings(
                build_email_settings(
                    {
                        "EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
                        "EMAIL_HOST_USER": "pocomat.hrms@gmail.com",
                    }
                )
            )

        # Valid SMTP config passes
        validate_production_email_settings(
            build_email_settings(
                {
                    "EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
                    "SMTP_GMAIL": "pocomat.hrms@gmail.com",
                    "SMTP_APP_PASSWORD": "abcd efgh ijkl mnop",
                }
            )
        )

    def test_production_module_loads_without_company_email_domain_and_rejects_console(self):
        """Importing config.settings.production fails loudly for console backend,
        and succeeds without COMPANY_EMAIL_DOMAIN when SMTP + credentials are set."""
        base_env = {
            "PATH": os.environ.get("PATH", ""),
            "SYSTEMROOT": os.environ.get("SYSTEMROOT", ""),
            "SECRET_KEY": "test-only-production-key-" + "x" * 40,
            "COMPANY_EMAIL_DOMAIN": "",
        }

        # Console backend must fail loudly at startup
        bad_env = {
            **base_env,
            "EMAIL_BACKEND": "django.core.mail.backends.console.EmailBackend",
            "EMAIL_HOST_USER": "pocomat.hrms@gmail.com",
            "EMAIL_HOST_PASSWORD": "abcdefghijklmnop",
        }
        bad_proc = subprocess.run(
            [sys.executable, "-c", "import config.settings.production"],
            cwd=str(BACKEND_DIR),
            env=bad_env,
            capture_output=True,
            text=True,
            check=False,
        )
        assert bad_proc.returncode != 0
        assert "EMAIL_BACKEND" in bad_proc.stderr

        # Valid SMTP without COMPANY_EMAIL_DOMAIN must succeed
        good_env = {
            **base_env,
            "EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
            "EMAIL_HOST_USER": "pocomat.hrms@gmail.com",
            "EMAIL_HOST_PASSWORD": "abcd efgh ijkl mnop",
        }
        good_proc = subprocess.run(
            [
                sys.executable,
                "-c",
                (
                    "import config.settings.production as p; "
                    "assert p.MAILERS['default']['OPTIONS']['timeout'] == 10; "
                    "assert p.DEFAULT_FROM_EMAIL == 'Pocomat HRMS <pocomat.hrms@gmail.com>'"
                ),
            ],
            cwd=str(BACKEND_DIR),
            env=good_env,
            capture_output=True,
            text=True,
            check=False,
        )
        assert good_proc.returncode == 0, good_proc.stderr


@pytest.mark.django_db
class TestCompanyEmailDomainRemoved:
    def test_create_account_requires_email_when_company_domain_unset(self):
        admin = create_admin()
        with override_settings(COMPANY_EMAIL_DOMAIN=""):
            with pytest.raises(ValidationAppError) as exc_info:
                create_account(
                    actor=admin,
                    first_name="Sita",
                    last_name="Gurung",
                    email=None,
                )
        assert exc_info.value.code == "email_required"


@pytest.mark.django_db
class TestSendTestEmailCommand:
    def test_send_test_email_success_prints_only_success_and_no_credentials(self):
        mail.outbox.clear()
        out = StringIO()
        err = StringIO()
        call_command("send_test_email", "--to", "recipient@gmail.com", stdout=out, stderr=err)

        assert len(mail.outbox) == 1
        sent = mail.outbox[0]
        assert sent.to == ["recipient@gmail.com"]
        assert not getattr(sent, "alternatives", None)
        output = out.getvalue()
        assert "success" in output.lower()
        assert err.getvalue() == ""

    def test_send_test_email_failure_prints_only_error_type_never_credentials(self, monkeypatch):
        mail.outbox.clear()

        def _failing_send_mail(*args, **kwargs):
            raise smtplib.SMTPAuthenticationError(
                535,
                b"5.7.8 Username and Password not accepted: secret-user@gmail.com / secret-pass-1234",
            )

        monkeypatch.setattr(
            "core.management.commands.send_test_email.send_mail",
            _failing_send_mail,
        )

        out = StringIO()
        err = StringIO()
        with pytest.raises(CommandError) as exc_info:
            call_command("send_test_email", "--to", "recipient@gmail.com", stdout=out, stderr=err)

        msg = str(exc_info.value)
        assert "SMTPAuthenticationError" in msg
        assert "secret-user@gmail.com" not in msg
        assert "secret-pass-1234" not in msg
        assert "secret-user@gmail.com" not in out.getvalue()
        assert "secret-pass-1234" not in out.getvalue()

    def test_send_test_email_rejects_invalid_email_address(self):
        mail.outbox.clear()
        with pytest.raises(CommandError):
            call_command("send_test_email", "--to", "not-a-valid-email")
        assert len(mail.outbox) == 0
