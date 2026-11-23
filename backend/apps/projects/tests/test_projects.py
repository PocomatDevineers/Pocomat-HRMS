import pytest
from django.db import IntegrityError, transaction

from accounts.models import UserRole
from core.models import AuditLog
from projects.models import ProjectMember, ProjectMemberRole, ProjectStatus
from tests.factories import (
    create_admin,
    create_department,
    create_membership,
    create_project,
    create_project_member,
    create_user,
)


@pytest.mark.django_db
class TestProjectsPermissionsAndLifecycle:
    def test_admin_can_create_edit_archive_and_manage_members(self, auth_client):
        admin = create_admin()
        eng = create_department(name="Engineering", code="ENG")
        emp = create_user(role=UserRole.EMPLOYEE)
        admin_client = auth_client(admin)

        # Create project with department
        create_resp = admin_client.post(
            "/api/v1/projects",
            {
                "name": "Core Platform",
                "description": "Internal platform",
                "status": ProjectStatus.PLANNING,
                "start_date": "2026-11-01",
                "department_id": str(eng.id),
            },
            format="json",
        )
        assert create_resp.status_code == 201
        project_id = create_resp.json()["id"]
        assert create_resp.json()["department"]["code"] == "ENG"
        assert AuditLog.objects.filter(action="project.created", target_id=project_id).exists()

        # Admin can also create org-wide project without department
        org_proj = admin_client.post(
            "/api/v1/projects",
            {"name": "Company Retreat", "status": ProjectStatus.ACTIVE},
            format="json",
        )
        assert org_proj.status_code == 201
        assert org_proj.json()["department"] is None

        # Add member
        add_resp = admin_client.post(
            f"/api/v1/projects/{project_id}/members",
            {"user_id": str(emp.id), "role_in_project": ProjectMemberRole.MEMBER},
            format="json",
        )
        assert add_resp.status_code == 201
        assert add_resp.json()["is_active"] is True

        # Edit & archive project
        patch_resp = admin_client.patch(
            f"/api/v1/projects/{project_id}",
            {"status": ProjectStatus.ARCHIVED, "description": "Done and archived"},
            format="json",
        )
        assert patch_resp.status_code == 200
        assert patch_resp.json()["status"] == ProjectStatus.ARCHIVED
        assert AuditLog.objects.filter(action="project.archived", target_id=project_id).exists()

    def test_department_manager_scope_for_projects(self, auth_client):
        admin = create_admin()
        eng = create_department(name="Engineering", code="ENG")
        ops = create_department(name="Operations", code="OPS")
        mgr = create_user(role=UserRole.EMPLOYEE)
        emp = create_user(role=UserRole.EMPLOYEE)
        create_membership(user=mgr, department=eng, is_manager=True)

        ops_project = create_project(created_by=admin, name="Ops Audit", department=ops)
        mgr_client = auth_client(mgr)

        # Can create project in managed department ENG
        ok_create = mgr_client.post(
            "/api/v1/projects",
            {"name": "ENG Rebuild", "department_id": str(eng.id)},
            format="json",
        )
        assert ok_create.status_code == 201
        eng_proj_id = ok_create.json()["id"]

        # Cannot create project in unmanaged department OPS or without department
        bad_dept = mgr_client.post(
            "/api/v1/projects",
            {"name": "Unauthorized Ops", "department_id": str(ops.id)},
            format="json",
        )
        assert bad_dept.status_code == 403
        bad_none = mgr_client.post(
            "/api/v1/projects",
            {"name": "No Dept"},
            format="json",
        )
        assert bad_none.status_code == 403

        # Can manage members in ENG project
        add_member = mgr_client.post(
            f"/api/v1/projects/{eng_proj_id}/members",
            {"user_id": str(emp.id), "role_in_project": ProjectMemberRole.LEAD},
            format="json",
        )
        assert add_member.status_code == 201

        # Cannot see OPS project
        assert mgr_client.get(f"/api/v1/projects/{ops_project.id}").status_code == 404

    def test_project_lead_can_edit_and_manage_members_but_cannot_archive(self, auth_client):
        admin = create_admin()
        eng = create_department(name="Engineering", code="ENG")
        intern_lead = create_user(role=UserRole.INTERN)
        student_member = create_user(role=UserRole.STUDENT)

        project = create_project(created_by=admin, name="Intern Lab", department=eng)
        create_project_member(
            project=project, user=intern_lead, role_in_project=ProjectMemberRole.LEAD
        )

        lead_client = auth_client(intern_lead)

        # Lead can edit project details
        edit_resp = lead_client.patch(
            f"/api/v1/projects/{project.id}",
            {"description": "Updated by intern project lead", "status": ProjectStatus.ON_HOLD},
            format="json",
        )
        assert edit_resp.status_code == 200
        assert edit_resp.json()["status"] == ProjectStatus.ON_HOLD

        # Lead cannot archive project
        archive_resp = lead_client.patch(
            f"/api/v1/projects/{project.id}",
            {"status": ProjectStatus.ARCHIVED},
            format="json",
        )
        assert archive_resp.status_code == 403

        # Lead can add and soft-remove members
        add_resp = lead_client.post(
            f"/api/v1/projects/{project.id}/members",
            {"user_id": str(student_member.id), "role_in_project": ProjectMemberRole.MEMBER},
            format="json",
        )
        assert add_resp.status_code == 201

        rm_resp = lead_client.delete(f"/api/v1/projects/{project.id}/members/{student_member.id}")
        assert rm_resp.status_code == 200
        assert rm_resp.json()["left_at"] is not None
        assert rm_resp.json()["is_active"] is False

    @pytest.mark.parametrize("role", [UserRole.EMPLOYEE, UserRole.INTERN, UserRole.STUDENT])
    def test_non_lead_roles_are_read_only_and_scoped_to_active_memberships(self, auth_client, role):
        admin = create_admin()
        user = create_user(role=role)
        other_user = create_user(role=UserRole.EMPLOYEE)

        my_proj = create_project(created_by=admin, name="Visible Project")
        other_proj = create_project(created_by=admin, name="Hidden Project")
        create_project_member(project=my_proj, user=user, role_in_project=ProjectMemberRole.MEMBER)

        client = auth_client(user)

        # List returns only active member projects
        list_resp = client.get("/api/v1/projects")
        assert list_resp.status_code == 200
        assert [p["id"] for p in list_resp.json()["results"]] == [str(my_proj.id)]

        # /me/projects returns active member projects with role metadata
        me_resp = client.get("/api/v1/me/projects")
        assert me_resp.status_code == 200
        assert me_resp.json()["count"] == 1
        assert me_resp.json()["results"][0]["my_role_in_project"] == ProjectMemberRole.MEMBER

        # Hidden project is 404
        assert client.get(f"/api/v1/projects/{other_proj.id}").status_code == 404

        # Cannot create, edit, or manage members
        assert (
            client.post("/api/v1/projects", {"name": "Blocked"}, format="json").status_code == 403
        )
        assert (
            client.patch(
                f"/api/v1/projects/{my_proj.id}", {"name": "Hacked"}, format="json"
            ).status_code
            == 403
        )
        assert (
            client.post(
                f"/api/v1/projects/{my_proj.id}/members",
                {"user_id": str(other_user.id), "role_in_project": ProjectMemberRole.MEMBER},
                format="json",
            ).status_code
            == 403
        )
        assert client.delete(f"/api/v1/projects/{my_proj.id}/members/{user.id}").status_code == 403

    def test_partial_unique_active_member_constraint_and_readd_after_soft_delete(self, auth_client):
        admin = create_admin()
        emp = create_user()
        project = create_project(created_by=admin, name="Constraint Project")
        admin_client = auth_client(admin)

        first = admin_client.post(
            f"/api/v1/projects/{project.id}/members",
            {"user_id": str(emp.id), "role_in_project": ProjectMemberRole.MEMBER},
            format="json",
        )
        assert first.status_code == 201

        # Duplicate active membership blocked by API (409) and DB (IntegrityError)
        dup = admin_client.post(
            f"/api/v1/projects/{project.id}/members",
            {"user_id": str(emp.id), "role_in_project": ProjectMemberRole.LEAD},
            format="json",
        )
        assert dup.status_code == 409
        assert dup.json()["error"]["code"] == "project_member_already_active"

        with pytest.raises(IntegrityError), transaction.atomic():
            ProjectMember.objects.create(
                project=project,
                user=emp,
                role_in_project=ProjectMemberRole.MEMBER,
                left_at=None,
            )

        # Soft-remove sets left_at, preserves row, removes visibility for emp
        rm = admin_client.delete(f"/api/v1/projects/{project.id}/members/{emp.id}")
        assert rm.status_code == 200
        assert ProjectMember.objects.filter(project=project, user=emp).count() == 1
        assert auth_client(emp).get(f"/api/v1/projects/{project.id}").status_code == 404

        # Re-adding succeeds (partial unique index allows history + new active row)
        readd = admin_client.post(
            f"/api/v1/projects/{project.id}/members",
            {"user_id": str(emp.id), "role_in_project": ProjectMemberRole.LEAD},
            format="json",
        )
        assert readd.status_code == 201
        assert ProjectMember.objects.filter(project=project, user=emp).count() == 2

    def test_filtering_search_and_no_n_plus_one(self, auth_client, django_assert_max_num_queries):
        admin = create_admin()
        eng = create_department(name="Engineering", code="ENG")
        prd = create_department(name="Product", code="PRD")

        p1 = create_project(
            created_by=admin, name="Alpha Search API", status=ProjectStatus.ACTIVE, department=eng
        )
        p2 = create_project(
            created_by=admin, name="Beta Portal", status=ProjectStatus.ON_HOLD, department=prd
        )
        for _ in range(3):
            create_project_member(project=p1, user=create_user())
            create_project_member(project=p2, user=create_user())

        admin_client = auth_client(admin)

        # Filter by status, department, and name search
        by_status = admin_client.get(f"/api/v1/projects?status={ProjectStatus.ACTIVE}")
        assert [p["id"] for p in by_status.json()["results"]] == [str(p1.id)]

        by_dept = admin_client.get(f"/api/v1/projects?department={prd.id}")
        assert [p["id"] for p in by_dept.json()["results"]] == [str(p2.id)]

        by_search = admin_client.get("/api/v1/projects?search=alpha")
        assert [p["id"] for p in by_search.json()["results"]] == [str(p1.id)]

        # Bounded query count (auth + count + list query)
        with django_assert_max_num_queries(4):
            resp = admin_client.get("/api/v1/projects")
            assert resp.status_code == 200
            assert resp.json()["count"] == 2

    def test_project_lead_can_edit_only_own_project_and_removed_member_loses_all_access(
        self, auth_client
    ):
        admin = create_admin()
        lead = create_user(role=UserRole.EMPLOYEE)
        member = create_user(role=UserRole.EMPLOYEE)

        proj_a = create_project(created_by=admin, name="Project A")
        proj_b = create_project(created_by=admin, name="Project B")
        proj_c = create_project(created_by=admin, name="Project C")

        # `lead` is LEAD on Project A, regular MEMBER on Project B, not in Project C
        create_project_member(project=proj_a, user=lead, role_in_project=ProjectMemberRole.LEAD)
        create_project_member(project=proj_b, user=lead, role_in_project=ProjectMemberRole.MEMBER)
        create_project_member(project=proj_a, user=member, role_in_project=ProjectMemberRole.MEMBER)

        lead_client = auth_client(lead)
        # Can edit Project A
        assert (
            lead_client.patch(
                f"/api/v1/projects/{proj_a.id}", {"description": "Lead edit A"}, format="json"
            ).status_code
            == 200
        )
        # Cannot edit Project B (where they are only a member -> 403)
        assert (
            lead_client.patch(
                f"/api/v1/projects/{proj_b.id}", {"description": "Illegal edit B"}, format="json"
            ).status_code
            == 403
        )
        # Cannot see or edit Project C (not a member -> 404)
        assert (
            lead_client.patch(
                f"/api/v1/projects/{proj_c.id}", {"description": "Illegal edit C"}, format="json"
            ).status_code
            == 404
        )

        # Soft-removing `member` from Project A revokes list, detail, and /me/projects access
        member_client = auth_client(member)
        assert member_client.get(f"/api/v1/projects/{proj_a.id}").status_code == 200
        assert member_client.get("/api/v1/me/projects").json()["count"] == 1

        assert (
            lead_client.delete(f"/api/v1/projects/{proj_a.id}/members/{member.id}").status_code
            == 200
        )
        assert member_client.get(f"/api/v1/projects/{proj_a.id}").status_code == 404
        assert member_client.get("/api/v1/projects").json()["count"] == 0
        assert member_client.get("/api/v1/me/projects").json()["count"] == 0
