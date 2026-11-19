from typing import Any

from django.db import IntegrityError, transaction
from django.utils import timezone

from accounts.models import User
from core.api.exceptions import ConflictAppError
from core.services import record_audit
from organization.models import Department


@transaction.atomic
def create_department(
    *,
    actor: User,
    name: str,
    code: str,
    description: str = "",
    ip_address: str | None = None,
) -> Department:
    """Create a new active department."""
    cleaned_name = name.strip()
    cleaned_code = code.strip().upper()

    if Department.objects.filter(name__iexact=cleaned_name).exists():
        raise ConflictAppError(
            "A department with this name already exists.",
            code="department_name_exists",
            details={"name": ["A department with this name already exists."]},
        )
    if Department.objects.filter(code__iexact=cleaned_code).exists():
        raise ConflictAppError(
            "A department with this code already exists.",
            code="department_code_exists",
            details={"code": ["A department with this code already exists."]},
        )

    try:
        department = Department.objects.create(
            name=cleaned_name,
            code=cleaned_code,
            description=description or "",
            is_active=True,
        )
    except IntegrityError as exc:
        raise ConflictAppError(
            "Department could not be created due to a uniqueness conflict.",
            code="department_conflict",
        ) from exc

    record_audit(
        actor=actor,
        action="department.created",
        target_type="Department",
        target_id=department.id,
        before=None,
        after={
            "name": department.name,
            "code": department.code,
            "is_active": department.is_active,
        },
        ip_address=ip_address,
    )
    return department


@transaction.atomic
def update_department(
    *,
    actor: User,
    department: Department,
    data: dict[str, Any],
    ip_address: str | None = None,
) -> Department:
    """Partially update department fields."""
    before = {
        "name": department.name,
        "code": department.code,
        "description": department.description,
    }

    if "name" in data and data["name"] is not None:
        cleaned_name = data["name"].strip()
        if (
            Department.objects.filter(name__iexact=cleaned_name)
            .exclude(pk=department.pk)
            .exists()
        ):
            raise ConflictAppError(
                "A department with this name already exists.",
                code="department_name_exists",
                details={"name": ["A department with this name already exists."]},
            )
        department.name = cleaned_name

    if "code" in data and data["code"] is not None:
        cleaned_code = data["code"].strip().upper()
        if (
            Department.objects.filter(code__iexact=cleaned_code)
            .exclude(pk=department.pk)
            .exists()
        ):
            raise ConflictAppError(
                "A department with this code already exists.",
                code="department_code_exists",
                details={"code": ["A department with this code already exists."]},
            )
        department.code = cleaned_code

    if "description" in data and data["description"] is not None:
        department.description = data["description"]

    department.save()

    after = {
        "name": department.name,
        "code": department.code,
        "description": department.description,
    }
    if before != after:
        record_audit(
            actor=actor,
            action="department.updated",
            target_type="Department",
            target_id=department.id,
            before=before,
            after=after,
            ip_address=ip_address,
        )
    return department


@transaction.atomic
def archive_department(
    *,
    actor: User,
    department: Department,
    reason: str = "",
    ip_address: str | None = None,
) -> Department:
    """Archive a department (never hard-delete)."""
    before_active = department.is_active
    department.is_active = False
    department.archived_at = timezone.now()
    department.save(update_fields=["is_active", "archived_at", "updated_at"])

    record_audit(
        actor=actor,
        action="department.archived",
        target_type="Department",
        target_id=department.id,
        before={"is_active": before_active},
        after={
            "is_active": False,
            "archived_at": department.archived_at.isoformat(),
        },
        reason=reason,
        ip_address=ip_address,
    )
    return department
