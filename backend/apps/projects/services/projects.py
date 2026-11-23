from datetime import date
from typing import Any

from django.db import transaction

from accounts.models import User, UserRole
from core.api.exceptions import PermissionDeniedAppError, ValidationAppError
from core.services import business_today, record_audit
from organization.models import Department
from organization.services import get_managed_department_ids
from projects.models import Project, ProjectStatus
from projects.services.scope import (
    can_archive_project,
    can_create_project,
    can_manage_project,
)


@transaction.atomic
def create_project(
    *,
    actor: User,
    name: str,
    description: str = "",
    status: str = ProjectStatus.PLANNING,
    start_date: date | None = None,
    end_date: date | None = None,
    department: Department | None = None,
    ip_address: str | None = None,
) -> Project:
    """Create a new project after verifying caller authorization and constraints."""
    if not can_create_project(actor, department):
        raise PermissionDeniedAppError(
            "You do not have permission to create a project for this department.",
            code="permission_denied",
        )

    cleaned_name = (name or "").strip()
    if not cleaned_name:
        raise ValidationAppError(
            "Project name cannot be empty.",
            code="validation_error",
            details={"name": ["Project name cannot be empty."]},
        )

    if status not in ProjectStatus.values:
        raise ValidationAppError(
            "Invalid project status.",
            code="invalid_project_status",
            details={"status": [f"Status must be one of: {', '.join(ProjectStatus.values)}."]},
        )

    if department is not None and not department.is_active:
        raise ValidationAppError(
            "Cannot assign a project to an archived department.",
            code="department_archived",
        )

    resolved_start_date = start_date or business_today()
    if end_date is not None and end_date < resolved_start_date:
        raise ValidationAppError(
            "End date cannot be earlier than start date.",
            code="invalid_date_range",
            details={"end_date": ["End date must be on or after start date."]},
        )

    project = Project.objects.create(
        name=cleaned_name,
        description=description or "",
        status=status,
        start_date=resolved_start_date,
        end_date=end_date,
        department=department,
        created_by=actor,
    )

    record_audit(
        actor=actor,
        action="project.created",
        target_type="Project",
        target_id=project.id,
        before=None,
        after={
            "name": project.name,
            "status": project.status,
            "department_id": str(project.department_id) if project.department_id else None,
            "start_date": project.start_date.isoformat(),
            "end_date": project.end_date.isoformat() if project.end_date else None,
        },
        ip_address=ip_address,
    )
    return project


@transaction.atomic
def update_project(
    *,
    actor: User,
    project: Project,
    data: dict[str, Any],
    ip_address: str | None = None,
) -> Project:
    """Partially update project details, enforcing lead/manager/admin boundaries."""
    if not can_manage_project(actor, project):
        raise PermissionDeniedAppError(
            "You do not have permission to edit this project.",
            code="permission_denied",
        )

    before = {
        "name": project.name,
        "description": project.description,
        "status": project.status,
        "start_date": project.start_date.isoformat(),
        "end_date": project.end_date.isoformat() if project.end_date else None,
        "department_id": str(project.department_id) if project.department_id else None,
    }

    if "name" in data and data["name"] is not None:
        cleaned_name = data["name"].strip()
        if not cleaned_name:
            raise ValidationAppError(
                "Project name cannot be empty.",
                code="validation_error",
                details={"name": ["Project name cannot be empty."]},
            )
        project.name = cleaned_name

    if "description" in data and data["description"] is not None:
        project.description = data["description"]

    if "status" in data and data["status"] is not None:
        new_status = data["status"]
        if new_status not in ProjectStatus.values:
            raise ValidationAppError(
                "Invalid project status.",
                code="invalid_project_status",
                details={"status": [f"Status must be one of: {', '.join(ProjectStatus.values)}."]},
            )
        if new_status == ProjectStatus.ARCHIVED and not can_archive_project(actor, project):
            raise PermissionDeniedAppError(
                "Only an admin or the department manager may archive this project.",
                code="permission_denied",
            )
        project.status = new_status

    if "department" in data:
        new_dept = data["department"]
        if new_dept != project.department:
            if actor.role != UserRole.ADMIN:
                if (
                    new_dept is None
                    or not get_managed_department_ids(actor)
                    .filter(department_id=new_dept.id)
                    .exists()
                ):
                    raise PermissionDeniedAppError(
                        "You do not have permission to move this project to the target department.",
                        code="permission_denied",
                    )
            if new_dept is not None and not new_dept.is_active:
                raise ValidationAppError(
                    "Cannot assign a project to an archived department.",
                    code="department_archived",
                )
            project.department = new_dept

    if "start_date" in data and data["start_date"] is not None:
        project.start_date = data["start_date"]

    if "end_date" in data:
        project.end_date = data["end_date"]

    if project.end_date is not None and project.end_date < project.start_date:
        raise ValidationAppError(
            "End date cannot be earlier than start date.",
            code="invalid_date_range",
            details={"end_date": ["End date must be on or after start date."]},
        )

    project.save()

    after = {
        "name": project.name,
        "description": project.description,
        "status": project.status,
        "start_date": project.start_date.isoformat(),
        "end_date": project.end_date.isoformat() if project.end_date else None,
        "department_id": str(project.department_id) if project.department_id else None,
    }
    if before != after:
        action = (
            "project.archived"
            if project.status == ProjectStatus.ARCHIVED
            and before["status"] != ProjectStatus.ARCHIVED
            else "project.updated"
        )
        record_audit(
            actor=actor,
            action=action,
            target_type="Project",
            target_id=project.id,
            before=before,
            after=after,
            ip_address=ip_address,
        )

    return project
