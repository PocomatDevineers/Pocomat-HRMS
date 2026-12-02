from datetime import date
from typing import Any

from django.db import IntegrityError, transaction

from accounts.models import User, UserRole
from accounts.services.auth import blacklist_user_refresh_tokens
from accounts.services.identity import (
    generate_employee_id,
    generate_temporary_password,
    suggest_company_email,
)
from core.api.exceptions import ConflictAppError, ValidationAppError
from core.services import business_today, record_audit


@transaction.atomic
def create_account(
    *,
    actor: User,
    first_name: str,
    last_name: str,
    role: str = UserRole.EMPLOYEE,
    email: str | None = None,
    employee_id: str | None = None,
    phone: str = "",
    designation: str = "",
    join_date: date | None = None,
    end_date: date | None = None,
    notes: str = "",
    ip_address: str | None = None,
) -> tuple[User, str]:
    """Create a user account and its EmployeeProfile, returning (user, temporary_password)."""
    from organization.models import EmployeeProfile

    if role not in UserRole.values:
        raise ValidationAppError(
            "Invalid role.",
            code="invalid_role",
            details={"role": [f"Role must be one of: {', '.join(UserRole.values)}."]},
        )

    resolved_join_date = join_date or business_today()
    if end_date is not None and end_date < resolved_join_date:
        raise ValidationAppError(
            "End date cannot be earlier than join date.",
            code="invalid_date_range",
            details={"end_date": ["End date must be on or after join date."]},
        )

    resolved_employee_id = (employee_id or "").strip() or generate_employee_id()
    resolved_email = (
        User.objects.normalize_email(email)
        if email
        else suggest_company_email(first_name, last_name, resolved_employee_id)
    )
    temporary_password = generate_temporary_password()

    if User.objects.filter(email__iexact=resolved_email).exists():
        raise ConflictAppError(
            "A user with this email already exists.",
            code="email_already_exists",
            details={"email": ["A user with this email already exists."]},
        )
    if User.objects.filter(employee_id=resolved_employee_id).exists():
        raise ConflictAppError(
            "A user with this employee_id already exists.",
            code="employee_id_already_exists",
            details={"employee_id": ["A user with this employee_id already exists."]},
        )

    try:
        user = User.objects.create_user(
            email=resolved_email,
            employee_id=resolved_employee_id,
            password=temporary_password,
            role=role,
            is_active=True,
            must_change_password=True,
        )
        EmployeeProfile.objects.create(
            user=user,
            first_name=first_name.strip(),
            last_name=last_name.strip(),
            phone=(phone or "").strip(),
            designation=(designation or "").strip(),
            join_date=resolved_join_date,
            end_date=end_date,
            notes=notes or "",
        )
    except IntegrityError as exc:
        raise ConflictAppError(
            "Account could not be created due to a uniqueness conflict.",
            code="account_conflict",
        ) from exc

    record_audit(
        actor=actor,
        action="account.created",
        target_type="User",
        target_id=user.id,
        before=None,
        after={
            "email": user.email,
            "employee_id": user.employee_id,
            "role": user.role,
            "is_active": user.is_active,
            "must_change_password": user.must_change_password,
        },
        ip_address=ip_address,
    )

    return user, temporary_password


def _ensure_not_last_active_admin(target: User) -> None:
    """Block removing admin privileges from or deactivating the last active admin."""
    if target.role == UserRole.ADMIN and target.is_active:
        has_other_active_admin = (
            User.objects.select_for_update()
            .filter(role=UserRole.ADMIN, is_active=True)
            .exclude(pk=target.pk)
            .exists()
        )
        if not has_other_active_admin:
            raise ConflictAppError(
                "Cannot deactivate or demote the last active admin.",
                code="last_active_admin",
            )


@transaction.atomic
def update_user(
    *,
    actor: User,
    target: User,
    data: dict[str, Any],
    reason: str = "",
    ip_address: str | None = None,
) -> User:
    """Update mutable user and profile fields; audit role changes."""
    from organization.models import EmployeeProfile

    previous_role = target.role
    user_fields_to_update: list[str] = []

    if "email" in data and data["email"] is not None:
        normalized_email = User.objects.normalize_email(data["email"])
        if (
            normalized_email != target.email
            and User.objects.filter(email__iexact=normalized_email).exclude(pk=target.pk).exists()
        ):
            raise ConflictAppError(
                "A user with this email already exists.",
                code="email_already_exists",
                details={"email": ["A user with this email already exists."]},
            )
        target.email = normalized_email
        user_fields_to_update.append("email")

    if "role" in data and data["role"] is not None:
        new_role = data["role"]
        if new_role not in UserRole.values:
            raise ValidationAppError(
                "Invalid role.",
                code="invalid_role",
                details={"role": [f"Role must be one of: {', '.join(UserRole.values)}."]},
            )
        if actor.pk == target.pk and new_role != target.role:
            raise ValidationAppError(
                "You cannot change your own role.",
                code="cannot_change_own_role",
            )
        if target.role == UserRole.ADMIN and new_role != UserRole.ADMIN:
            _ensure_not_last_active_admin(target)
        target.role = new_role
        user_fields_to_update.append("role")

    if user_fields_to_update:
        user_fields_to_update.append("updated_at")
        target.save(update_fields=user_fields_to_update)

    profile_fields = (
        "first_name",
        "last_name",
        "phone",
        "designation",
        "join_date",
        "end_date",
        "notes",
    )
    profile_updates = {k: data[k] for k in profile_fields if k in data}
    if profile_updates:
        profile, _ = EmployeeProfile.objects.get_or_create(
            user=target,
            defaults={
                "first_name": profile_updates.get("first_name", ""),
                "last_name": profile_updates.get("last_name", ""),
                "join_date": profile_updates.get("join_date") or business_today(),
            },
        )
        new_join_date = profile_updates.get("join_date", profile.join_date)
        new_end_date = profile_updates.get("end_date", profile.end_date)
        if new_end_date is not None and new_join_date is not None and new_end_date < new_join_date:
            raise ValidationAppError(
                "End date cannot be earlier than join date.",
                code="invalid_date_range",
                details={"end_date": ["End date must be on or after join date."]},
            )
        for field_name, field_value in profile_updates.items():
            setattr(profile, field_name, field_value)
        profile.save()

    if target.role != previous_role:
        record_audit(
            actor=actor,
            action="account.role_changed",
            target_type="User",
            target_id=target.id,
            before={"role": previous_role},
            after={"role": target.role},
            reason=reason,
            ip_address=ip_address,
        )

    return target


@transaction.atomic
def deactivate_user(
    *,
    actor: User,
    target: User,
    reason: str = "",
    ip_address: str | None = None,
) -> User:
    """Deactivate a user account and revoke all outstanding refresh tokens."""
    if actor.pk == target.pk:
        raise ValidationAppError(
            "You cannot deactivate your own account.",
            code="cannot_deactivate_self",
        )

    _ensure_not_last_active_admin(target)

    before_active = target.is_active
    target.is_active = False
    target.save(update_fields=["is_active", "updated_at"])
    blacklist_user_refresh_tokens(target)

    record_audit(
        actor=actor,
        action="account.deactivated",
        target_type="User",
        target_id=target.id,
        before={"is_active": before_active},
        after={"is_active": False},
        reason=reason,
        ip_address=ip_address,
    )
    return target


@transaction.atomic
def activate_user(
    *,
    actor: User,
    target: User,
    reason: str = "",
    ip_address: str | None = None,
) -> User:
    """Reactivate a previously deactivated user account."""
    before_active = target.is_active
    target.is_active = True
    target.save(update_fields=["is_active", "updated_at"])

    record_audit(
        actor=actor,
        action="account.activated",
        target_type="User",
        target_id=target.id,
        before={"is_active": before_active},
        after={"is_active": True},
        reason=reason,
        ip_address=ip_address,
    )
    return target


@transaction.atomic
def admin_reset_password(
    *,
    actor: User,
    target: User,
    reason: str = "",
    ip_address: str | None = None,
) -> tuple[User, str]:
    """Issue a new temporary password, force change on next login, and revoke sessions."""
    temporary_password = generate_temporary_password()
    target.set_password(temporary_password)
    target.must_change_password = True
    target.save(update_fields=["password", "must_change_password", "updated_at"])
    blacklist_user_refresh_tokens(target)

    record_audit(
        actor=actor,
        action="account.password_reset_by_admin",
        target_type="User",
        target_id=target.id,
        before=None,
        after={"must_change_password": True},
        reason=reason,
        ip_address=ip_address,
    )
    return target, temporary_password


@transaction.atomic
def update_own_profile(
    *,
    actor: User,
    data: dict[str, Any],
    ip_address: str | None = None,
) -> User:
    """Allow an authenticated user to update their own basic profile fields."""
    from organization.models import EmployeeProfile

    allowed_fields = ("first_name", "last_name", "phone")
    updates = {
        k: (data[k].strip() if isinstance(data[k], str) else data[k])
        for k in allowed_fields
        if k in data
    }
    if not updates:
        return actor

    profile, _ = EmployeeProfile.objects.get_or_create(
        user=actor,
        defaults={
            "first_name": updates.get("first_name", ""),
            "last_name": updates.get("last_name", ""),
            "join_date": business_today(),
        },
    )
    before = {k: getattr(profile, k, "") for k in updates}
    for field_name, field_value in updates.items():
        if field_name in ("first_name", "last_name") and not field_value:
            raise ValidationAppError(
                f"{field_name.replace('_', ' ').title()} cannot be blank.",
                code="validation_error",
                details={field_name: ["This field may not be blank."]},
            )
        setattr(profile, field_name, field_value)
    profile.save()

    record_audit(
        actor=actor,
        action="account.profile_updated",
        target_type="User",
        target_id=actor.id,
        before=before,
        after=updates,
        ip_address=ip_address,
    )
    return actor
