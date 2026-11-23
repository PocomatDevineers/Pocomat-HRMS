from datetime import date

from django.db import IntegrityError, transaction

from accounts.models import User
from core.api.exceptions import ConflictAppError, ValidationAppError
from core.services import business_today, record_audit
from organization.models import Department, DepartmentMembership


@transaction.atomic
def add_member(
    *,
    actor: User,
    department: Department,
    user: User,
    is_manager: bool = False,
    start_date: date | None = None,
    reason: str = "",
    ip_address: str | None = None,
) -> DepartmentMembership:
    """Add a user to a department as a member or manager."""
    if not department.is_active:
        raise ValidationAppError(
            "Cannot add members to an archived department.",
            code="department_archived",
        )

    if DepartmentMembership.objects.filter(
        user=user, department=department, end_date__isnull=True
    ).exists():
        raise ConflictAppError(
            "User already has an active membership in this department.",
            code="membership_already_open",
        )

    resolved_start_date = start_date or business_today()
    try:
        membership = DepartmentMembership.objects.create(
            user=user,
            department=department,
            is_manager=is_manager,
            start_date=resolved_start_date,
            end_date=None,
        )
    except IntegrityError as exc:
        raise ConflictAppError(
            "User already has an active membership in this department.",
            code="membership_already_open",
        ) from exc

    record_audit(
        actor=actor,
        action="membership.created",
        target_type="DepartmentMembership",
        target_id=membership.id,
        before=None,
        after={
            "user_id": str(user.id),
            "department_id": str(department.id),
            "is_manager": membership.is_manager,
            "start_date": membership.start_date.isoformat(),
            "end_date": None,
        },
        reason=reason,
        ip_address=ip_address,
    )
    return membership


@transaction.atomic
def update_membership(
    *,
    actor: User,
    membership: DepartmentMembership,
    is_manager: bool | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    end_date_provided: bool = False,
    reason: str = "",
    ip_address: str | None = None,
) -> DepartmentMembership:
    """Update a department membership (e.g. toggle `is_manager` or adjust dates)."""
    before = {
        "user_id": str(membership.user_id),
        "department_id": str(membership.department_id),
        "is_manager": membership.is_manager,
        "start_date": membership.start_date.isoformat(),
        "end_date": membership.end_date.isoformat() if membership.end_date else None,
    }

    manager_changed = False
    if is_manager is not None and is_manager != membership.is_manager:
        membership.is_manager = is_manager
        manager_changed = True

    if start_date is not None:
        membership.start_date = start_date

    if end_date_provided:
        membership.end_date = end_date

    if membership.end_date is not None and membership.end_date < membership.start_date:
        raise ValidationAppError(
            "End date cannot be earlier than start date.",
            code="invalid_date_range",
            details={"end_date": ["End date must be on or after start date."]},
        )

    try:
        membership.save()
    except IntegrityError as exc:
        raise ConflictAppError(
            "Another active membership already exists for this user and department.",
            code="membership_already_open",
        ) from exc

    after = {
        "user_id": str(membership.user_id),
        "department_id": str(membership.department_id),
        "is_manager": membership.is_manager,
        "start_date": membership.start_date.isoformat(),
        "end_date": membership.end_date.isoformat() if membership.end_date else None,
    }

    if before != after:
        action = "membership.manager_changed" if manager_changed else "membership.updated"
        record_audit(
            actor=actor,
            action=action,
            target_type="DepartmentMembership",
            target_id=membership.id,
            before=before,
            after=after,
            reason=reason,
            ip_address=ip_address,
        )
    return membership


@transaction.atomic
def close_membership(
    *,
    actor: User,
    membership: DepartmentMembership,
    end_date: date | None = None,
    reason: str = "",
    ip_address: str | None = None,
) -> DepartmentMembership:
    """Close an open membership by setting `end_date` (never hard-delete)."""
    if membership.end_date is not None:
        raise ConflictAppError(
            "This membership is already closed.",
            code="membership_already_closed",
        )

    resolved_end_date = end_date or business_today()
    if resolved_end_date < membership.start_date:
        resolved_end_date = membership.start_date

    before = {
        "user_id": str(membership.user_id),
        "department_id": str(membership.department_id),
        "is_manager": membership.is_manager,
        "start_date": membership.start_date.isoformat(),
        "end_date": None,
    }

    membership.end_date = resolved_end_date
    membership.save(update_fields=["end_date", "updated_at"])

    record_audit(
        actor=actor,
        action="membership.closed",
        target_type="DepartmentMembership",
        target_id=membership.id,
        before=before,
        after={
            **before,
            "end_date": membership.end_date.isoformat(),
        },
        reason=reason,
        ip_address=ip_address,
    )
    return membership
