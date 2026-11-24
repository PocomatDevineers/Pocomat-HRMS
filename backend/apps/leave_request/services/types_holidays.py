from datetime import date
from typing import Any

from django.db import IntegrityError, transaction

from accounts.models import User
from core.api.exceptions import ConflictAppError, ValidationAppError
from core.services import record_audit
from leave_request.models import Holiday, LeaveType


@transaction.atomic
def create_leave_type(
    *,
    actor: User,
    name: str,
    code: str,
    is_paid: bool = True,
    tracks_balance: bool = True,
    requires_approval: bool = True,
    ip_address: str | None = None,
) -> LeaveType:
    cleaned_name = (name or "").strip()
    cleaned_code = (code or "").strip().upper()
    if not cleaned_name:
        raise ValidationAppError("Leave type name cannot be empty.", code="validation_error")
    if not cleaned_code:
        raise ValidationAppError("Leave type code cannot be empty.", code="validation_error")

    if LeaveType.objects.filter(code__iexact=cleaned_code).exists():
        raise ConflictAppError(
            "A leave type with this code already exists.",
            code="leave_type_code_exists",
            details={"code": ["A leave type with this code already exists."]},
        )

    try:
        leave_type = LeaveType.objects.create(
            name=cleaned_name,
            code=cleaned_code,
            is_paid=is_paid,
            tracks_balance=tracks_balance,
            requires_approval=requires_approval,
            is_active=True,
        )
    except IntegrityError as exc:
        raise ConflictAppError(
            "A leave type with this code already exists.",
            code="leave_type_code_exists",
        ) from exc

    record_audit(
        actor=actor,
        action="leave_type.created",
        target_type="LeaveType",
        target_id=leave_type.id,
        after={
            "name": leave_type.name,
            "code": leave_type.code,
            "is_paid": leave_type.is_paid,
            "tracks_balance": leave_type.tracks_balance,
            "requires_approval": leave_type.requires_approval,
            "is_active": leave_type.is_active,
        },
        ip_address=ip_address,
    )
    return leave_type


@transaction.atomic
def update_leave_type(
    *,
    actor: User,
    leave_type: LeaveType,
    data: dict[str, Any],
    ip_address: str | None = None,
) -> LeaveType:
    before = {
        "name": leave_type.name,
        "code": leave_type.code,
        "is_paid": leave_type.is_paid,
        "tracks_balance": leave_type.tracks_balance,
        "requires_approval": leave_type.requires_approval,
        "is_active": leave_type.is_active,
    }

    if "code" in data and data["code"] is not None:
        cleaned_code = data["code"].strip().upper()
        if LeaveType.objects.filter(code__iexact=cleaned_code).exclude(pk=leave_type.pk).exists():
            raise ConflictAppError(
                "A leave type with this code already exists.",
                code="leave_type_code_exists",
                details={"code": ["A leave type with this code already exists."]},
            )
        leave_type.code = cleaned_code

    for field in ("name", "is_paid", "tracks_balance", "requires_approval", "is_active"):
        if field in data and data[field] is not None:
            setattr(leave_type, field, data[field])

    leave_type.save()

    after = {
        "name": leave_type.name,
        "code": leave_type.code,
        "is_paid": leave_type.is_paid,
        "tracks_balance": leave_type.tracks_balance,
        "requires_approval": leave_type.requires_approval,
        "is_active": leave_type.is_active,
    }
    if before != after:
        record_audit(
            actor=actor,
            action="leave_type.updated",
            target_type="LeaveType",
            target_id=leave_type.id,
            before=before,
            after=after,
            ip_address=ip_address,
        )
    return leave_type


@transaction.atomic
def create_holiday(
    *,
    actor: User,
    holiday_date: date,
    name: str,
    ip_address: str | None = None,
) -> Holiday:
    cleaned_name = (name or "").strip()
    if not cleaned_name:
        raise ValidationAppError("Holiday name cannot be empty.", code="validation_error")

    if Holiday.objects.filter(date=holiday_date).exists():
        raise ConflictAppError(
            "A holiday already exists for this date.",
            code="holiday_date_exists",
            details={"date": ["A holiday already exists for this date."]},
        )

    try:
        holiday = Holiday.objects.create(date=holiday_date, name=cleaned_name)
    except IntegrityError as exc:
        raise ConflictAppError(
            "A holiday already exists for this date.",
            code="holiday_date_exists",
        ) from exc

    record_audit(
        actor=actor,
        action="holiday.created",
        target_type="Holiday",
        target_id=holiday.id,
        after={"date": holiday.date.isoformat(), "name": holiday.name},
        ip_address=ip_address,
    )
    from attendance.services import recompute_attendance

    recompute_attendance(user_ids=None, date_from=holiday.date, date_to=holiday.date)
    return holiday


@transaction.atomic
def delete_holiday(
    *,
    actor: User,
    holiday: Holiday,
    ip_address: str | None = None,
) -> None:
    before = {"date": holiday.date.isoformat(), "name": holiday.name}
    holiday_date = holiday.date
    holiday_id = holiday.id
    holiday.delete()
    record_audit(
        actor=actor,
        action="holiday.deleted",
        target_type="Holiday",
        target_id=holiday_id,
        before=before,
        after=None,
        ip_address=ip_address,
    )
    from attendance.services import recompute_attendance

    recompute_attendance(user_ids=None, date_from=holiday_date, date_to=holiday_date)
