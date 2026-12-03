from datetime import date

import pytest
from django.core.management import CommandError, call_command
from django.db import IntegrityError

from accounts.models import User
from config.settings import base as base_settings
from core.models import AuditLog, AuditLogImmutableError
from core.services import get_policy_value, record_audit
from organization.models import Department, DepartmentMembership
from tests.factories import create_admin, create_policy


@pytest.mark.django_db
class TestAuditLog:
    def test_record_audit_and_immutability(self):
        admin = create_admin()
        entry = record_audit(
            actor=admin,
            action="test.action",
            target_type="User",
            target_id=admin.id,
            before={"a": 1},
            after={"a": 2},
            reason="unit test",
            ip_address="127.0.0.1",
        )
        assert AuditLog.objects.filter(pk=entry.pk).exists()

        # Direct create is forbidden
        with pytest.raises(AuditLogImmutableError):
            AuditLog.objects.create(
                actor=admin,
                action="bypass.attempt",
                target_type="User",
                target_id=str(admin.id),
            )

        # Updating an existing entry is forbidden
        entry.reason = "tampered"
        with pytest.raises(AuditLogImmutableError):
            entry.save(_via_service=True)

        # QuerySet update and delete are forbidden
        with pytest.raises(AuditLogImmutableError):
            AuditLog.objects.filter(pk=entry.pk).update(reason="tampered")

        with pytest.raises(AuditLogImmutableError):
            AuditLog.objects.filter(pk=entry.pk).delete()

        # Instance delete is forbidden
        with pytest.raises(AuditLogImmutableError):
            entry.delete()


@pytest.mark.django_db
class TestPolicySetting:
    def test_get_policy_value_effective_on_date(self):
        admin = create_admin()
        create_policy(
            key="work_week",
            value={"days": ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri"]},
            effective_from=date(2025, 1, 1),
            created_by=admin,
        )
        create_policy(
            key="work_week",
            value={"days": ["Mon", "Tue", "Wed", "Thu", "Fri"]},
            effective_from=date(2026, 6, 1),
            created_by=admin,
        )

        assert get_policy_value("work_week", on_date=date(2024, 12, 31), default="none") == "none"
        assert get_policy_value("work_week", on_date=date(2025, 1, 1)) == {
            "days": ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri"]
        }
        assert get_policy_value("work_week", on_date=date(2026, 5, 31)) == {
            "days": ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri"]
        }
        assert get_policy_value("work_week", on_date=date(2026, 6, 1)) == {
            "days": ["Mon", "Tue", "Wed", "Thu", "Fri"]
        }
        assert get_policy_value("work_week", on_date=date(2027, 1, 1)) == {
            "days": ["Mon", "Tue", "Wed", "Thu", "Fri"]
        }

    def test_policy_setting_unique_key_effective_from_constraint(self):
        create_policy(key="leave_cap", value={"max": 12}, effective_from=date(2026, 1, 1))
        with pytest.raises(IntegrityError):
            create_policy(key="leave_cap", value={"max": 15}, effective_from=date(2026, 1, 1))


@pytest.mark.django_db
class TestFoundationBasics:
    def test_argon2_is_primary_hasher_in_base_settings(self):
        assert (
            base_settings.PASSWORD_HASHERS[0] == "django.contrib.auth.hashers.Argon2PasswordHasher"
        )

    def test_openapi_schema_and_swagger_ui(self, api_client):
        schema_resp = api_client.get("/api/schema/?format=json")
        assert schema_resp.status_code == 200
        paths = schema_resp.json()["paths"]
        expected_paths = [
            "/api/v1/auth/login",
            "/api/v1/auth/refresh",
            "/api/v1/auth/logout",
            "/api/v1/auth/password/change",
            "/api/v1/auth/password/reset/request",
            "/api/v1/auth/password/reset/confirm",
            "/api/v1/me",
            "/api/v1/users",
            "/api/v1/users/{id}",
            "/api/v1/users/{id}/deactivate",
            "/api/v1/users/{id}/activate",
            "/api/v1/users/{id}/reset-password",
            "/api/v1/departments",
            "/api/v1/departments/{id}",
            "/api/v1/departments/{id}/archive",
            "/api/v1/departments/{id}/members",
            "/api/v1/departments/{id}/members/{membership_id}",
        ]
        for expected in expected_paths:
            assert expected in paths, f"Missing OpenAPI path: {expected}"

        docs_resp = api_client.get("/api/docs/")
        assert docs_resp.status_code == 200

    def test_seed_dev_data_command_is_idempotent(self):
        call_command("seed_dev_data")
        first_users = User.objects.count()
        first_depts = Department.objects.count()
        first_memberships = DepartmentMembership.objects.count()

        assert first_users == 8
        assert first_depts == 3
        assert first_memberships == 10

        # Re-running does not create duplicates
        call_command("seed_dev_data")
        assert User.objects.count() == first_users
        assert Department.objects.count() == first_depts
        assert DepartmentMembership.objects.count() == first_memberships

    def test_seed_dev_data_refuses_production_settings(self, monkeypatch):
        monkeypatch.setenv("DJANGO_SETTINGS_MODULE", "config.settings.production")
        with pytest.raises(CommandError):
            call_command("seed_dev_data")


@pytest.mark.django_db
class TestCoreEndpoints:
    def test_audit_logs_and_settings_require_admin_and_work(self, auth_client):
        from tests.factories import create_user

        admin = create_admin()
        employee = create_user()

        record_audit(
            actor=admin,
            action="account.created",
            target_type="User",
            target_id=employee.id,
            reason="seed check",
        )

        emp_client = auth_client(employee)
        assert emp_client.get("/api/v1/audit-logs").status_code == 403
        assert emp_client.get("/api/v1/settings").status_code == 403
        assert emp_client.patch("/api/v1/settings", {}, format="json").status_code == 403

        admin_client = auth_client(admin)
        audit_resp = admin_client.get("/api/v1/audit-logs?action=account")
        assert audit_resp.status_code == 200
        assert audit_resp.json()["count"] >= 1

        get_settings_resp = admin_client.get("/api/v1/settings")
        assert get_settings_resp.status_code == 200
        assert "general" in get_settings_resp.json()

        patch_resp = admin_client.patch(
            "/api/v1/settings",
            {"general": {"companyName": "Pocomat Updated"}},
            format="json",
        )
        assert patch_resp.status_code == 200
        assert patch_resp.json()["general"]["companyName"] == "Pocomat Updated"
        assert (
            admin_client.get("/api/v1/settings").json()["general"]["companyName"]
            == "Pocomat Updated"
        )


@pytest.mark.django_db
class TestPolicyEndpoint:
    def test_policy_endpoint_access_values_and_no_secrets(self, api_client, auth_client):
        from django.conf import settings as django_settings
        from django.test import override_settings

        from accounts.models import UserRole
        from leave_request.services import setup_company_leave_types
        from tests.factories import create_department, create_membership, create_user

        # Unauthenticated request gets 401
        assert api_client.get("/api/v1/policy").status_code == 401

        setup_company_leave_types()

        admin = create_admin()
        dept = create_department(name="PolicyEng", code="POLENG")
        mgr = create_user(role=UserRole.EMPLOYEE)
        emp = create_user(role=UserRole.EMPLOYEE)
        intern = create_user(role=UserRole.INTERN)
        student = create_user(role=UserRole.STUDENT)
        create_membership(user=mgr, department=dept, is_manager=True)
        create_membership(user=emp, department=dept, is_manager=False)

        for actor in (emp, intern, student, mgr, admin):
            resp = auth_client(actor).get("/api/v1/policy")
            assert resp.status_code == 200
            data = resp.json()
            assert data["business_timezone"] == django_settings.BUSINESS_TIMEZONE
            assert data["working_days"] == ["monday", "tuesday", "wednesday", "thursday", "friday"]
            assert data["working_day_numbers"] == [0, 1, 2, 3, 4]
            assert data["weekly_off_days"] == ["saturday", "sunday"]
            assert data["weekly_off_day_numbers"] == list(django_settings.LEAVE_WEEKLY_OFF_DAYS)

            att = data["attendance"]
            assert att["work_start_time"] == django_settings.ATTENDANCE_WORK_START_TIME
            assert att["work_end_time"] == django_settings.ATTENDANCE_WORK_END_TIME
            assert att["full_day_minutes"] == django_settings.ATTENDANCE_FULL_DAY_MINUTES
            assert (
                att["correction_window_days"] == django_settings.ATTENDANCE_CORRECTION_WINDOW_DAYS
            )
            assert att["tracked_roles"] == list(django_settings.ATTENDANCE_TRACKED_ROLES)

            leave = data["leave"]
            assert leave["revert_window_hours"] == django_settings.LEAVE_REVERT_WINDOW_HOURS
            assert leave["reason_min_length"] == django_settings.LEAVE_REASON_MIN_LENGTH
            assert leave["proof_required_categories"] == list(
                django_settings.LEAVE_PROOF_REQUIRED_CATEGORIES
            )
            assert (
                leave["travel_proof_window_days"] == django_settings.LEAVE_TRAVEL_PROOF_WINDOW_DAYS
            )
            assert leave["casual_carry_over"] == {"carries_over": True, "max_days": "1.0"}
            by_code = {item["code"]: item for item in leave["monthly_allowance_by_type"]}
            assert by_code["CAS"]["monthly_allowance"] == "1.0"
            assert by_code["CAS"]["carries_over"] is True
            assert by_code["CAS"]["carry_over_max_days"] == "1.0"
            assert by_code["PER"]["monthly_allowance"] == "1.0"
            assert by_code["PER"]["carries_over"] is False
            assert by_code["PRD"]["monthly_allowance"] == "1.0"
            assert by_code["PRD"]["carries_over"] is False

            reports_pol = data["daily_reports"]
            assert reports_pol["edit_cutoff_days"] == django_settings.REPORT_EDIT_CUTOFF_DAYS
            assert (
                reports_pol["backfill_window_days"] == django_settings.REPORT_BACKFILL_WINDOW_DAYS
            )

            # Never return secrets, credentials, or internal URLs
            raw_text = str(data).lower()
            for forbidden in (
                "secret_key",
                "password",
                "postgres",
                "redis",
                "broker",
                "http://",
                "https://",
                "private_media",
            ):
                assert forbidden not in raw_text

        # Values come dynamically from Django settings
        with override_settings(
            ATTENDANCE_WORK_START_TIME="09:30",
            ATTENDANCE_WORK_END_TIME="16:30",
            ATTENDANCE_FULL_DAY_MINUTES=360,
            ATTENDANCE_CORRECTION_WINDOW_DAYS=5,
            LEAVE_REVERT_WINDOW_HOURS=48,
            LEAVE_REASON_MIN_LENGTH=15,
            LEAVE_TRAVEL_PROOF_WINDOW_DAYS=2,
            REPORT_EDIT_CUTOFF_DAYS=2,
            REPORT_BACKFILL_WINDOW_DAYS=3,
        ):
            overridden = auth_client(emp).get("/api/v1/policy").json()
            assert overridden["attendance"]["work_start_time"] == "09:30"
            assert overridden["attendance"]["work_end_time"] == "16:30"
            assert overridden["attendance"]["full_day_minutes"] == 360
            assert overridden["attendance"]["correction_window_days"] == 5
            assert overridden["leave"]["revert_window_hours"] == 48
            assert overridden["leave"]["reason_min_length"] == 15
            assert overridden["leave"]["travel_proof_window_days"] == 2
            assert overridden["daily_reports"]["edit_cutoff_days"] == 2
            assert overridden["daily_reports"]["backfill_window_days"] == 3

        # OpenAPI schema includes /api/v1/policy
        schema = api_client.get("/api/schema/?format=json").json()["paths"]
        assert "/api/v1/policy" in schema
        assert "get" in schema["/api/v1/policy"]

    def test_settings_patch_openapi_documents_unused_policy_setting(self, api_client):
        from core.api.views import SystemSettingsView

        patch_doc = (SystemSettingsView.patch.__doc__ or "").lower()
        assert "not yet used by" in patch_doc

        schema = api_client.get("/api/schema/?format=json").json()["paths"]
        patch_desc = schema["/api/v1/settings"]["patch"].get("description", "").lower()
        assert "not yet used by" in patch_desc
