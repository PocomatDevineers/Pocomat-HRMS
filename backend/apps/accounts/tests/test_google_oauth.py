import io
import json
import time
from unittest.mock import patch
from urllib import error as urllib_error

import pytest
from django.test import override_settings

from accounts.models import User, UserRole
from tests.factories import create_user

TEST_GOOGLE_CLIENT_ID = "1234567890-testclient.apps.googleusercontent.com"


class _FakeHTTPResponse:
    def __init__(self, payload: dict):
        self._body = json.dumps(payload).encode("utf-8")

    def read(self) -> bytes:
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


def _valid_google_claims(email: str, **overrides) -> dict:
    claims = {
        "aud": TEST_GOOGLE_CLIENT_ID,
        "iss": "https://accounts.google.com",
        "email": email,
        "email_verified": "true",
        "sub": "google-sub-123456",
        "exp": str(int(time.time()) + 3600),
    }
    claims.update(overrides)
    return claims


@pytest.mark.django_db
class TestGoogleOAuth:
    @override_settings(GOOGLE_OAUTH_CLIENT_ID=TEST_GOOGLE_CLIENT_ID)
    def test_google_config_returns_enabled_and_client_id(self, api_client):
        resp = api_client.get("/api/v1/auth/google/config")
        assert resp.status_code == 200
        assert resp.json() == {
            "enabled": True,
            "client_id": TEST_GOOGLE_CLIENT_ID,
        }

    @override_settings(GOOGLE_OAUTH_CLIENT_ID="")
    def test_google_config_returns_disabled_when_missing(self, api_client):
        resp = api_client.get("/api/v1/auth/google/config")
        assert resp.status_code == 200
        assert resp.json() == {"enabled": False, "client_id": ""}

    @override_settings(GOOGLE_OAUTH_CLIENT_ID=TEST_GOOGLE_CLIENT_ID)
    def test_registered_active_user_can_login_with_google(self, api_client):
        user = create_user(
            email="pocomat.adityakarki@gmail.com",
            role=UserRole.EMPLOYEE,
            must_change_password=True,
        )

        claims = _valid_google_claims("Pocomat.AdityaKarki@gmail.com")
        with patch(
            "accounts.services.auth.urllib_request.urlopen",
            return_value=_FakeHTTPResponse(claims),
        ):
            resp = api_client.post(
                "/api/v1/auth/google",
                {"credential": "fake-valid-google-id-token"},
                format="json",
            )

        assert resp.status_code == 200
        data = resp.json()
        assert data["access"]
        assert data["refresh"]
        assert data["must_change_password"] is False
        assert data["user"]["id"] == str(user.id)
        assert data["user"]["email"] == "pocomat.adityakarki@gmail.com"

        user.refresh_from_db()
        assert user.must_change_password is False
        assert user.last_login is not None

        # Issued JWT works immediately on protected endpoints
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {data['access']}")
        me_resp = api_client.get("/api/v1/me")
        assert me_resp.status_code == 200
        assert me_resp.json()["email"] == "pocomat.adityakarki@gmail.com"

    @override_settings(GOOGLE_OAUTH_CLIENT_ID=TEST_GOOGLE_CLIENT_ID)
    def test_unregistered_email_is_rejected_and_not_created(self, api_client):
        create_user(email="pocomat.adityakarki@gmail.com")
        initial_count = User.objects.count()

        claims = _valid_google_claims("pocomat.outsider@gmail.com")
        with patch(
            "accounts.services.auth.urllib_request.urlopen",
            return_value=_FakeHTTPResponse(claims),
        ):
            resp = api_client.post(
                "/api/v1/auth/google",
                {"credential": "fake-valid-google-id-token"},
                format="json",
            )

        assert resp.status_code == 403
        assert resp.json()["error"]["code"] == "email_not_registered"
        assert User.objects.count() == initial_count

    @override_settings(GOOGLE_OAUTH_CLIENT_ID=TEST_GOOGLE_CLIENT_ID)
    def test_inactive_registered_user_is_rejected(self, api_client):
        create_user(email="pocomat.former@gmail.com", is_active=False)

        claims = _valid_google_claims("pocomat.former@gmail.com")
        with patch(
            "accounts.services.auth.urllib_request.urlopen",
            return_value=_FakeHTTPResponse(claims),
        ):
            resp = api_client.post(
                "/api/v1/auth/google",
                {"credential": "fake-valid-google-id-token"},
                format="json",
            )

        assert resp.status_code == 401
        assert resp.json()["error"]["code"] == "account_inactive"

    @override_settings(GOOGLE_OAUTH_CLIENT_ID=TEST_GOOGLE_CLIENT_ID)
    @pytest.mark.parametrize(
        ("override_claims", "expected_code"),
        [
            ({"aud": "wrong-client-id.apps.googleusercontent.com"}, "invalid_google_token"),
            ({"iss": "https://evil.example.com"}, "invalid_google_token"),
            ({"exp": "1"}, "invalid_google_token"),
            ({"email_verified": "false"}, "google_email_unverified"),
        ],
    )
    def test_invalid_google_token_claims_rejected(
        self, api_client, override_claims, expected_code
    ):
        create_user(email="pocomat.adityakarki@gmail.com")
        claims = _valid_google_claims("pocomat.adityakarki@gmail.com", **override_claims)

        with patch(
            "accounts.services.auth.urllib_request.urlopen",
            return_value=_FakeHTTPResponse(claims),
        ):
            resp = api_client.post(
                "/api/v1/auth/google",
                {"credential": "bad-claims-token"},
                format="json",
            )

        assert resp.status_code == 401
        assert resp.json()["error"]["code"] == expected_code

    @override_settings(GOOGLE_OAUTH_CLIENT_ID=TEST_GOOGLE_CLIENT_ID)
    def test_google_tokeninfo_http_error_returns_401(self, api_client):
        http_err = urllib_error.HTTPError(
            url="https://oauth2.googleapis.com/tokeninfo",
            code=400,
            msg="Bad Request",
            hdrs=None,
            fp=io.BytesIO(b'{"error_description":"Invalid Value"}'),
        )
        with patch("accounts.services.auth.urllib_request.urlopen", side_effect=http_err):
            resp = api_client.post(
                "/api/v1/auth/google",
                {"credential": "tampered-token"},
                format="json",
            )

        assert resp.status_code == 401
        assert resp.json()["error"]["code"] == "invalid_google_token"

    @override_settings(GOOGLE_OAUTH_CLIENT_ID="")
    def test_google_login_returns_503_when_not_configured(self, api_client):
        resp = api_client.post(
            "/api/v1/auth/google",
            {"credential": "any-token"},
            format="json",
        )
        assert resp.status_code == 503
        assert resp.json()["error"]["code"] == "google_oauth_not_configured"
