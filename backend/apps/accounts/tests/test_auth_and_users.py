import re

import pytest
from django.core import mail
from django.db import IntegrityError
from django.test import override_settings

from accounts.models import User, UserRole
from core.models import AuditLog
from tests.factories import create_admin, create_department, create_user


@pytest.mark.django_db
class TestFirstLoginFlow:
    def test_admin_create_first_login_block_and_password_change_end_to_end(
        self, api_client, auth_client
    ):
        admin = create_admin()
        create_department(name="Engineering", code="ENG")
        admin_client = auth_client(admin)

        # 1. Admin creates account without explicit email or employee_id
        create_resp = admin_client.post(
            "/api/v1/users",
            {
                "first_name": "Aarav",
                "last_name": "Sharma",
                "role": UserRole.EMPLOYEE,
                "designation": "Backend Engineer",
            },
            format="json",
        )
        assert create_resp.status_code == 201
        data = create_resp.json()
        temp_password = data["temporary_password"]
        created_user = data["user"]
        assert temp_password
        assert created_user["email"] == "aarav.sharma@pocomat.com"
        assert created_user["employee_id"].startswith("EMP-")
        assert created_user["must_change_password"] is True

        # Audit entry recorded for account creation
        assert AuditLog.objects.filter(
            action="account.created",
            target_type="User",
            target_id=created_user["id"],
            actor=admin,
        ).exists()

        # 2. New user logs in with temporary password (case-insensitive email)
        login_resp = api_client.post(
            "/api/v1/auth/login",
            {"email": "AARAV.SHARMA@POCOMAT.COM", "password": temp_password},
            format="json",
        )
        assert login_resp.status_code == 200
        login_data = login_resp.json()
        assert login_data["must_change_password"] is True
        first_access = login_data["access"]
        first_refresh = login_data["refresh"]

        # 3. Server-side first-login enforcement blocks normal endpoints
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {first_access}")
        for blocked_url in ("/api/v1/users", "/api/v1/departments"):
            blocked = api_client.get(blocked_url)
            assert blocked.status_code == 403
            assert blocked.json()["error"]["code"] == "password_change_required"

        # 4. Allowed endpoints while must_change_password=True: /me works
        me_resp = api_client.get("/api/v1/me")
        assert me_resp.status_code == 200
        assert me_resp.json()["must_change_password"] is True

        # 5. Change password rejects wrong current password and weak new password
        wrong_current = api_client.post(
            "/api/v1/auth/password/change",
            {"current_password": "WrongPassword!1", "new_password": "MyNewStrongPassword!999"},
            format="json",
        )
        assert wrong_current.status_code == 400
        assert wrong_current.json()["error"]["code"] == "invalid_current_password"

        weak_new = api_client.post(
            "/api/v1/auth/password/change",
            {"current_password": temp_password, "new_password": "123"},
            format="json",
        )
        assert weak_new.status_code == 400
        assert weak_new.json()["error"]["code"] == "invalid_password"

        # 6. Valid change password clears flag, sets password_changed_at, and rotates tokens
        change_resp = api_client.post(
            "/api/v1/auth/password/change",
            {"current_password": temp_password, "new_password": "MyNewStrongPassword!999"},
            format="json",
        )
        assert change_resp.status_code == 200
        new_tokens = change_resp.json()
        assert new_tokens["must_change_password"] is False
        assert new_tokens["access"] != first_access
        assert new_tokens["refresh"] != first_refresh

        user_obj = User.objects.get(pk=created_user["id"])
        assert user_obj.must_change_password is False
        assert user_obj.password_changed_at is not None

        # Old refresh token was blacklisted
        old_refresh_resp = api_client.post(
            "/api/v1/auth/refresh",
            {"refresh": first_refresh},
            format="json",
        )
        assert old_refresh_resp.status_code == 401
        assert old_refresh_resp.json()["error"]["code"] == "invalid_token"

        # 7. Normal access now succeeds with new token
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {new_tokens['access']}")
        assert api_client.get("/api/v1/users").status_code == 200
        assert api_client.get("/api/v1/departments").status_code == 200

    def test_logout_allowed_during_must_change_password(self, api_client):
        user = create_user(password="TempPass!1234", must_change_password=True)
        login_resp = api_client.post(
            "/api/v1/auth/login",
            {"email": user.email, "password": "TempPass!1234"},
            format="json",
        )
        assert login_resp.status_code == 200
        tokens = login_resp.json()

        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        logout_resp = api_client.post(
            "/api/v1/auth/logout",
            {"refresh": tokens["refresh"]},
            format="json",
        )
        assert logout_resp.status_code == 204


@pytest.mark.django_db
class TestDeactivationAndTokens:
    def test_deactivated_user_cannot_login_refresh_or_reuse_access_token(
        self, api_client, auth_client
    ):
        admin = create_admin()
        emp = create_user(password="StrongPass!1234", must_change_password=False)

        # Employee logs in and gets valid tokens
        login_resp = api_client.post(
            "/api/v1/auth/login",
            {"email": emp.email, "password": "StrongPass!1234"},
            format="json",
        )
        assert login_resp.status_code == 200
        access = login_resp.json()["access"]
        refresh = login_resp.json()["refresh"]

        # Verify access token works before deactivation
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        assert api_client.get("/api/v1/me").status_code == 200

        # Admin deactivates employee
        admin_client = auth_client(admin)
        deact_resp = admin_client.post(
            f"/api/v1/users/{emp.id}/deactivate",
            {"reason": "Offboarded"},
            format="json",
        )
        assert deact_resp.status_code == 200
        assert deact_resp.json()["is_active"] is False

        assert AuditLog.objects.filter(
            action="account.deactivated",
            target_id=str(emp.id),
            actor=admin,
            reason="Offboarded",
        ).exists()

        # Existing access token immediately fails on the next request
        me_after = api_client.get("/api/v1/me")
        assert me_after.status_code == 401
        assert me_after.json()["error"]["code"] == "account_inactive"

        # Refresh token fails
        api_client.credentials()
        refresh_after = api_client.post(
            "/api/v1/auth/refresh",
            {"refresh": refresh},
            format="json",
        )
        assert refresh_after.status_code == 401
        assert refresh_after.json()["error"]["code"] in ("account_inactive", "invalid_token")

        # Login fails
        login_after = api_client.post(
            "/api/v1/auth/login",
            {"email": emp.email, "password": "StrongPass!1234"},
            format="json",
        )
        assert login_after.status_code == 401
        assert login_after.json()["error"]["code"] == "account_inactive"

        # Admin reactivates employee -> login succeeds again + audit recorded
        act_resp = admin_client.post(
            f"/api/v1/users/{emp.id}/activate",
            {"reason": "Rehired"},
            format="json",
        )
        assert act_resp.status_code == 200
        assert act_resp.json()["is_active"] is True
        assert AuditLog.objects.filter(action="account.activated", target_id=str(emp.id)).exists()

        login_reactivated = api_client.post(
            "/api/v1/auth/login",
            {"email": emp.email, "password": "StrongPass!1234"},
            format="json",
        )
        assert login_reactivated.status_code == 200

    def test_refresh_token_rotates_and_blacklists_old_token(self, api_client):
        user = create_user(password="StrongPass!1234", must_change_password=False)
        login_resp = api_client.post(
            "/api/v1/auth/login",
            {"email": user.email, "password": "StrongPass!1234"},
            format="json",
        )
        old_refresh = login_resp.json()["refresh"]

        rot_resp = api_client.post("/api/v1/auth/refresh", {"refresh": old_refresh}, format="json")
        assert rot_resp.status_code == 200
        new_refresh = rot_resp.json()["refresh"]
        assert new_refresh != old_refresh

        # Replaying the old refresh token fails
        replay = api_client.post("/api/v1/auth/refresh", {"refresh": old_refresh}, format="json")
        assert replay.status_code == 401
        assert replay.json()["error"]["code"] == "invalid_token"


@pytest.mark.django_db
class TestAdminAccountActions:
    def test_admin_reset_password_and_role_change_audit(self, api_client, auth_client):
        admin = create_admin()
        intern = create_user(role=UserRole.INTERN, password="OldPassword!123")
        admin_client = auth_client(admin)

        # Role change
        patch_resp = admin_client.patch(
            f"/api/v1/users/{intern.id}",
            {"role": UserRole.EMPLOYEE, "reason": "Full-time conversion"},
            format="json",
        )
        assert patch_resp.status_code == 200
        assert patch_resp.json()["role"] == UserRole.EMPLOYEE
        role_audit = AuditLog.objects.get(action="account.role_changed", target_id=str(intern.id))
        assert role_audit.before == {"role": UserRole.INTERN}
        assert role_audit.after == {"role": UserRole.EMPLOYEE}

        # Admin password reset
        reset_resp = admin_client.post(
            f"/api/v1/users/{intern.id}/reset-password",
            {"reason": "Forgot password"},
            format="json",
        )
        assert reset_resp.status_code == 200
        new_temp = reset_resp.json()["temporary_password"]
        assert reset_resp.json()["user"]["must_change_password"] is True
        assert AuditLog.objects.filter(
            action="account.password_reset_by_admin",
            target_id=str(intern.id),
            actor=admin,
        ).exists()

        # Can log in with new temporary password, flagged must_change_password=True
        login_resp = api_client.post(
            "/api/v1/auth/login",
            {"email": intern.email, "password": new_temp},
            format="json",
        )
        assert login_resp.status_code == 200
        assert login_resp.json()["must_change_password"] is True

    def test_case_insensitive_email_uniqueness_constraint(self):
        create_user(email="unique.person@pocomat.com")
        with pytest.raises(IntegrityError):
            User.objects.create(
                email="UNIQUE.PERSON@POCOMAT.COM",
                employee_id="EMP-9999",
                role=UserRole.EMPLOYEE,
            )

    def test_last_active_admin_cannot_be_demoted_or_deactivated(self, auth_client):
        from accounts.services import deactivate_user, update_user
        from core.api.exceptions import ConflictAppError

        sole_admin = create_admin()
        other_user = create_user()

        # Cannot demote the last active admin (even via service call from another actor)
        with pytest.raises(ConflictAppError) as demote_exc:
            update_user(actor=other_user, target=sole_admin, data={"role": UserRole.EMPLOYEE})
        assert demote_exc.value.code == "last_active_admin"

        # Cannot deactivate the last active admin (even via service call from another actor)
        with pytest.raises(ConflictAppError) as deact_exc:
            deactivate_user(actor=other_user, target=sole_admin)
        assert deact_exc.value.code == "last_active_admin"

        # Once a second active admin exists, deactivating or demoting the other admin succeeds
        second_admin = create_admin()
        admin_client = auth_client(sole_admin)
        deact_second = admin_client.post(
            f"/api/v1/users/{second_admin.id}/deactivate",
            {"reason": "Offboarded"},
            format="json",
        )
        assert deact_second.status_code == 200
        assert deact_second.json()["is_active"] is False

    def test_admin_cannot_deactivate_self_or_change_own_role(self, auth_client):
        admin_one = create_admin()
        create_admin()  # Ensure another active admin exists so self-guards are tested directly
        admin_client = auth_client(admin_one)

        # Self-deactivation is blocked with 400 cannot_deactivate_self
        self_deact = admin_client.post(
            f"/api/v1/users/{admin_one.id}/deactivate",
            {"reason": "Testing self-deactivation"},
            format="json",
        )
        assert self_deact.status_code == 400
        assert self_deact.json()["error"]["code"] == "cannot_deactivate_self"

        # Self role change is blocked with 400 cannot_change_own_role
        self_role = admin_client.patch(
            f"/api/v1/users/{admin_one.id}",
            {"role": UserRole.EMPLOYEE},
            format="json",
        )
        assert self_role.status_code == 400
        assert self_role.json()["error"]["code"] == "cannot_change_own_role"


@pytest.mark.django_db
class TestPasswordResetFlow:
    def _extract_uid_and_token(self, body: str) -> tuple[str, str]:
        match = re.search(r"uid=([^&\s]+)&token=([^\s]+)", body)
        assert match is not None, f"Reset link not found in email body: {body}"
        return match.group(1), match.group(2)

    def test_password_reset_happy_path_and_single_use(self, api_client):
        create_user(email="reset.me@pocomat.com", password="OldPassword!123")
        mail.outbox.clear()

        req_resp = api_client.post(
            "/api/v1/auth/password/reset/request",
            {"email": "reset.me@pocomat.com"},
            format="json",
        )
        assert req_resp.status_code == 200
        assert len(mail.outbox) == 1
        uid, token = self._extract_uid_and_token(mail.outbox[0].body)

        # Confirm reset succeeds
        confirm_resp = api_client.post(
            "/api/v1/auth/password/reset/confirm",
            {"uid": uid, "token": token, "new_password": "BrandNewPassword!789"},
            format="json",
        )
        assert confirm_resp.status_code == 200

        # Login with new password succeeds
        login_resp = api_client.post(
            "/api/v1/auth/login",
            {"email": "reset.me@pocomat.com", "password": "BrandNewPassword!789"},
            format="json",
        )
        assert login_resp.status_code == 200

        # Reusing the same token fails
        reuse_resp = api_client.post(
            "/api/v1/auth/password/reset/confirm",
            {"uid": uid, "token": token, "new_password": "AnotherPassword!789"},
            format="json",
        )
        assert reuse_resp.status_code == 400
        assert reuse_resp.json()["error"]["code"] == "invalid_reset_token"

    def test_password_reset_does_not_reveal_nonexistent_email(self, api_client):
        mail.outbox.clear()
        resp = api_client.post(
            "/api/v1/auth/password/reset/request",
            {"email": "nobody@pocomat.com"},
            format="json",
        )
        assert resp.status_code == 200
        assert len(mail.outbox) == 0

    def test_password_reset_expired_token_rejected(self, api_client):
        create_user(email="expire.me@pocomat.com", password="OldPassword!123")
        mail.outbox.clear()

        api_client.post(
            "/api/v1/auth/password/reset/request",
            {"email": "expire.me@pocomat.com"},
            format="json",
        )
        uid, token = self._extract_uid_and_token(mail.outbox[0].body)

        with override_settings(PASSWORD_RESET_TIMEOUT=-1):
            resp = api_client.post(
                "/api/v1/auth/password/reset/confirm",
                {"uid": uid, "token": token, "new_password": "ExpiredAttempt!789"},
                format="json",
            )
        assert resp.status_code == 400
        assert resp.json()["error"]["code"] == "invalid_reset_token"

    def test_password_reset_smtp_failure_returns_same_200_and_logs_without_secrets(
        self, api_client, monkeypatch, caplog
    ):
        import logging

        create_user(email="smtp.fail@gmail.com", password="OldPassword!123")
        nonexistent_resp = api_client.post(
            "/api/v1/auth/password/reset/request",
            {"email": "missing.user@gmail.com"},
            format="json",
        )
        assert nonexistent_resp.status_code == 200

        def _failing_send_mail(*args, **kwargs):
            raise ConnectionError("SMTP auth rejected for super-secret-app-password-9999")

        monkeypatch.setattr("accounts.services.auth.send_mail", _failing_send_mail)

        with caplog.at_level(logging.ERROR, logger="accounts.services.auth"):
            resp = api_client.post(
                "/api/v1/auth/password/reset/request",
                {"email": "smtp.fail@gmail.com"},
                format="json",
            )

        assert resp.status_code == 200
        assert resp.json() == nonexistent_resp.json()
        assert any("ConnectionError" in rec.getMessage() for rec in caplog.records)
        combined_logs = " ".join(rec.getMessage() for rec in caplog.records)
        assert "super-secret-app-password-9999" not in combined_logs
        assert "token=" not in combined_logs
        assert "reset-password" not in combined_logs

    def test_password_reset_async_dispatch_does_not_block_request(self, api_client, monkeypatch):
        import threading
        import time

        create_user(email="async.reset@gmail.com", password="OldPassword!123")
        called = threading.Event()
        captured: dict[str, object] = {}

        def _slow_send_mail(*args, **kwargs):
            time.sleep(0.35)
            captured["recipient_list"] = kwargs.get("recipient_list")
            called.set()
            return 1

        monkeypatch.setattr("accounts.services.auth.send_mail", _slow_send_mail)

        with override_settings(EMAIL_SEND_ASYNC=True):
            started = time.monotonic()
            resp = api_client.post(
                "/api/v1/auth/password/reset/request",
                {"email": "async.reset@gmail.com"},
                format="json",
            )
            elapsed = time.monotonic() - started

        assert resp.status_code == 200
        assert elapsed < 0.25, f"Expected async dispatch to return quickly, took {elapsed:.3f}s"
        assert called.wait(timeout=2.0), "Background email send did not run"
        assert captured["recipient_list"] == ["async.reset@gmail.com"]


@pytest.mark.django_db
class TestRateLimiting:
    def test_login_rate_limiting(self, api_client):
        # Default login throttle is 10/min; send 11 requests and expect 429 on the 11th
        statuses = []
        for _ in range(11):
            resp = api_client.post(
                "/api/v1/auth/login",
                {"email": "nobody@pocomat.com", "password": "wrong"},
                format="json",
            )
            statuses.append(resp.status_code)
            if resp.status_code == 429:
                assert resp.json()["error"]["code"] == "rate_limit_exceeded"

        assert 429 in statuses

    def test_password_reset_rate_limiting(self, api_client):
        # Default password_reset throttle is 5/min; send 6 requests and expect 429
        statuses = []
        for _ in range(6):
            resp = api_client.post(
                "/api/v1/auth/password/reset/request",
                {"email": "nobody@pocomat.com"},
                format="json",
            )
            statuses.append(resp.status_code)
            if resp.status_code == 429:
                assert resp.json()["error"]["code"] == "rate_limit_exceeded"

        assert 429 in statuses

    def test_fail_open_throttle_logs_warning_with_exception_type(
        self, api_client, monkeypatch, caplog
    ):
        import logging

        from accounts.api.throttles import LoginRateThrottle

        def _broken_cache_get(*args, **kwargs):
            raise ConnectionError("redis unreachable")

        monkeypatch.setattr(LoginRateThrottle.cache, "get", _broken_cache_get)
        with caplog.at_level(logging.WARNING, logger="accounts.api.throttles"):
            resp = api_client.post(
                "/api/v1/auth/login",
                {"email": "nobody@pocomat.com", "password": "wrong"},
                format="json",
            )
        assert resp.status_code == 401
        assert any(
            rec.levelno == logging.WARNING and "ConnectionError" in rec.getMessage()
            for rec in caplog.records
        )


@pytest.mark.django_db
class TestSelfProfileUpdate:
    def test_patch_me_updates_own_profile_and_audits(self, auth_client):
        user = create_user(first_name="Old", last_name="Name", phone="111", designation="Dev")
        client = auth_client(user)

        resp = client.patch(
            "/api/v1/me",
            {"first_name": "New", "last_name": "Person", "phone": "+977-9800000099"},
            format="json",
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["profile"]["first_name"] == "New"
        assert body["profile"]["last_name"] == "Person"
        assert body["profile"]["phone"] == "+977-9800000099"
        assert body["profile"]["designation"] == "Dev"
        assert AuditLog.objects.filter(
            action="account.profile_updated",
            target_type="User",
            target_id=str(user.id),
            actor=user,
        ).exists()

    def test_patch_me_blocked_while_must_change_password(self, auth_client):
        user = create_user(must_change_password=True)
        client = auth_client(user)
        resp = client.patch("/api/v1/me", {"first_name": "Blocked"}, format="json")
        assert resp.status_code == 403
        assert resp.json()["error"]["code"] == "password_change_required"
