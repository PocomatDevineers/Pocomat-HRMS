from datetime import date

import pytest
from django.db import IntegrityError, transaction

from accounts.models import UserRole
from core.models import AuditLog
from organization.models import Department, DepartmentMembership
from organization.services import (
    can_manage_user,
    get_managed_department_ids,
    get_visible_user_ids,
)
from tests.factories import (
    create_admin,
    create_department,
    create_membership,
    create_user,
)


@pytest.mark.django_db
class TestRoleScoping:
    def test_queryset_scoping_for_employee_manager_and_admin(self, auth_client):
        admin = create_admin()
        eng = create_department(name="Engineering", code="ENG")
        prd = create_department(name="Product", code="PRD")
        ops = create_department(name="Operations", code="OPS")

        manager = create_user(role=UserRole.EMPLOYEE, first_name="Maya")
        eng_emp = create_user(role=UserRole.EMPLOYEE, first_name="Bikash")
        prd_intern = create_user(role=UserRole.INTERN, first_name="Prisha")
        ops_student = create_user(role=UserRole.STUDENT, first_name="Kiran")

        # Manager manages ENG and PRD, NOT OPS
        create_membership(user=manager, department=eng, is_manager=True)
        create_membership(user=manager, department=prd, is_manager=True)
        create_membership(user=eng_emp, department=eng, is_manager=False)
        create_membership(user=prd_intern, department=prd, is_manager=False)
        create_membership(user=ops_student, department=ops, is_manager=False)

        # 1. Service-level checks
        assert set(get_managed_department_ids(manager)) == {eng.id, prd.id}
        assert set(get_visible_user_ids(manager)) == {manager.id, eng_emp.id, prd_intern.id}
        assert set(get_visible_user_ids(eng_emp)) == {eng_emp.id}
        assert set(get_visible_user_ids(prd_intern)) == {prd_intern.id}
        assert set(get_visible_user_ids(ops_student)) == {ops_student.id}
        assert set(get_visible_user_ids(admin)) == {
            admin.id,
            manager.id,
            eng_emp.id,
            prd_intern.id,
            ops_student.id,
        }

        assert can_manage_user(admin, ops_student) is True
        assert can_manage_user(manager, eng_emp) is True
        assert can_manage_user(manager, prd_intern) is True
        assert can_manage_user(manager, ops_student) is False
        assert can_manage_user(eng_emp, prd_intern) is False

        # 2. API queryset scoping: Employee sees self only
        emp_client = auth_client(eng_emp)
        emp_list = emp_client.get("/api/v1/users")
        assert emp_list.status_code == 200
        assert [u["id"] for u in emp_list.json()["results"]] == [str(eng_emp.id)]
        assert emp_client.get(f"/api/v1/users/{ops_student.id}").status_code == 404
        assert emp_client.post("/api/v1/users", {}, format="json").status_code == 403

        # 3. API queryset scoping: Manager sees members of managed departments only
        mgr_client = auth_client(manager)
        mgr_list = mgr_client.get("/api/v1/users")
        assert mgr_list.status_code == 200
        assert {u["id"] for u in mgr_list.json()["results"]} == {
            str(manager.id),
            str(eng_emp.id),
            str(prd_intern.id),
        }
        assert mgr_client.get(f"/api/v1/users/{eng_emp.id}").status_code == 200
        assert mgr_client.get(f"/api/v1/users/{ops_student.id}").status_code == 404
        # Manager cannot create accounts or manage departments
        assert mgr_client.post("/api/v1/users", {}, format="json").status_code == 403
        assert mgr_client.post("/api/v1/departments", {}, format="json").status_code == 403

        # 4. API queryset scoping: Admin sees all
        admin_client = auth_client(admin)
        admin_list = admin_client.get("/api/v1/users")
        assert admin_list.status_code == 200
        assert admin_list.json()["count"] == 5

        # 5. Department members scoping:
        # - manager sees all in ENG
        # - manager (not a member of OPS) gets 403 on OPS
        # - employee sees own membership in ENG, gets 403 on OPS (non-member)
        eng_members_as_mgr = mgr_client.get(f"/api/v1/departments/{eng.id}/members")
        assert eng_members_as_mgr.status_code == 200
        assert eng_members_as_mgr.json()["count"] == 2

        ops_members_as_mgr = mgr_client.get(f"/api/v1/departments/{ops.id}/members")
        assert ops_members_as_mgr.status_code == 403
        assert ops_members_as_mgr.json()["error"]["code"] == "permission_denied"

        eng_members_as_emp = emp_client.get(f"/api/v1/departments/{eng.id}/members")
        assert eng_members_as_emp.status_code == 200
        assert eng_members_as_emp.json()["count"] == 1
        assert eng_members_as_emp.json()["results"][0]["user"]["id"] == str(eng_emp.id)

        ops_members_as_emp = emp_client.get(f"/api/v1/departments/{ops.id}/members")
        assert ops_members_as_emp.status_code == 403
        assert ops_members_as_emp.json()["error"]["code"] == "permission_denied"


@pytest.mark.django_db
class TestDepartmentsAndMemberships:
    def test_multi_department_user_and_multiple_managers_per_department(self, auth_client):
        admin = create_admin()
        eng = create_department(name="Engineering", code="ENG")
        prd = create_department(name="Product", code="PRD")

        mgr_one = create_user(first_name="ManagerOne")
        mgr_two = create_user(first_name="ManagerTwo")
        shared_dev = create_user(first_name="SharedDev")

        admin_client = auth_client(admin)

        # Two managers in the same department
        r1 = admin_client.post(
            f"/api/v1/departments/{eng.id}/members",
            {"user_id": str(mgr_one.id), "is_manager": True},
            format="json",
        )
        r2 = admin_client.post(
            f"/api/v1/departments/{eng.id}/members",
            {"user_id": str(mgr_two.id), "is_manager": True},
            format="json",
        )
        assert r1.status_code == 201
        assert r2.status_code == 201

        # One user in two departments simultaneously
        r3 = admin_client.post(
            f"/api/v1/departments/{eng.id}/members",
            {"user_id": str(shared_dev.id), "is_manager": False},
            format="json",
        )
        r4 = admin_client.post(
            f"/api/v1/departments/{prd.id}/members",
            {"user_id": str(shared_dev.id), "is_manager": False},
            format="json",
        )
        assert r3.status_code == 201
        assert r4.status_code == 201

        assert can_manage_user(mgr_one, shared_dev) is True
        assert can_manage_user(mgr_two, shared_dev) is True
        assert (
            DepartmentMembership.objects.filter(user=shared_dev, end_date__isnull=True).count() == 2
        )

    def test_open_membership_partial_unique_constraint_close_and_audit(self, auth_client):
        admin = create_admin()
        eng = create_department(name="Engineering", code="ENG")
        emp = create_user()
        admin_client = auth_client(admin)

        # Add open membership
        create_resp = admin_client.post(
            f"/api/v1/departments/{eng.id}/members",
            {"user_id": str(emp.id), "is_manager": False, "start_date": "2026-01-01"},
            format="json",
        )
        assert create_resp.status_code == 201
        membership_id = create_resp.json()["id"]
        assert AuditLog.objects.filter(
            action="membership.created", target_id=membership_id, actor=admin
        ).exists()

        # Duplicate open membership rejected by API (409) and DB (IntegrityError)
        dup_resp = admin_client.post(
            f"/api/v1/departments/{eng.id}/members",
            {"user_id": str(emp.id), "is_manager": False},
            format="json",
        )
        assert dup_resp.status_code == 409
        assert dup_resp.json()["error"]["code"] == "membership_already_open"

        with pytest.raises(IntegrityError), transaction.atomic():
            DepartmentMembership.objects.create(
                user=emp,
                department=eng,
                is_manager=False,
                start_date=date(2026, 2, 1),
                end_date=None,
            )

        # Promote to manager via PATCH -> audits membership.manager_changed
        patch_resp = admin_client.patch(
            f"/api/v1/departments/{eng.id}/members/{membership_id}",
            {"is_manager": True, "reason": "Promoted to lead"},
            format="json",
        )
        assert patch_resp.status_code == 200
        assert patch_resp.json()["is_manager"] is True
        mgr_audit = AuditLog.objects.get(
            action="membership.manager_changed", target_id=membership_id
        )
        assert mgr_audit.before["is_manager"] is False
        assert mgr_audit.after["is_manager"] is True

        # DELETE closes membership by setting end_date (never hard-deletes!)
        close_resp = admin_client.delete(
            f"/api/v1/departments/{eng.id}/members/{membership_id}",
            {"end_date": "2026-06-30", "reason": "Rotated teams"},
            format="json",
        )
        assert close_resp.status_code == 200
        assert close_resp.json()["end_date"] == "2026-06-30"
        assert DepartmentMembership.objects.filter(pk=membership_id).exists()
        assert AuditLog.objects.filter(
            action="membership.closed", target_id=membership_id, actor=admin
        ).exists()

        # Re-adding the same user after closing succeeds (partial unique index allows history)
        readd_resp = admin_client.post(
            f"/api/v1/departments/{eng.id}/members",
            {"user_id": str(emp.id), "is_manager": False, "start_date": "2026-07-01"},
            format="json",
        )
        assert readd_resp.status_code == 201
        assert DepartmentMembership.objects.filter(user=emp, department=eng).count() == 2

    def test_department_crud_and_archive(self, auth_client):
        admin = create_admin()
        emp = create_user()
        admin_client = auth_client(admin)

        create_resp = admin_client.post(
            "/api/v1/departments",
            {"name": "Design", "code": "des", "description": "Design team"},
            format="json",
        )
        assert create_resp.status_code == 201
        dept_id = create_resp.json()["id"]
        assert create_resp.json()["code"] == "DES"

        patch_resp = admin_client.patch(
            f"/api/v1/departments/{dept_id}",
            {"description": "Product Design"},
            format="json",
        )
        assert patch_resp.status_code == 200
        assert patch_resp.json()["description"] == "Product Design"

        archive_resp = admin_client.post(
            f"/api/v1/departments/{dept_id}/archive",
            {"reason": "Consolidated into Product"},
            format="json",
        )
        assert archive_resp.status_code == 200
        assert archive_resp.json()["is_active"] is False
        assert archive_resp.json()["archived_at"] is not None
        assert Department.objects.filter(pk=dept_id).exists()

        # Cannot add member to an archived department
        add_resp = admin_client.post(
            f"/api/v1/departments/{dept_id}/members",
            {"user_id": str(emp.id), "is_manager": False},
            format="json",
        )
        assert add_resp.status_code == 400
        assert add_resp.json()["error"]["code"] == "department_archived"
