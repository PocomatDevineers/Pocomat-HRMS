from datetime import date
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.db import IntegrityError, transaction

from accounts.models import User
from attendance.models import Device, DeviceUserMapping
from core.api.exceptions import ConflictAppError, ValidationAppError
from core.services import business_today, record_audit


def _validate_timezone(tz_name: str) -> str:
    cleaned = (tz_name or "").strip()
    try:
        ZoneInfo(cleaned)
    except (ZoneInfoNotFoundError, KeyError, ValueError) as exc:
        raise ValidationAppError(
            f"Invalid timezone '{cleaned}'.",
            code="invalid_timezone",
            details={"timezone": [f"Unknown IANA timezone: {cleaned}."]},
        ) from exc
    return cleaned


@transaction.atomic
def create_device(
    *,
    actor: User,
    serial_number: str,
    name: str,
    location: str = "",
    timezone_name: str = "Asia/Kathmandu",
    is_active: bool = True,
    ip_address: str | None = None,
) -> Device:
    cleaned_sn = (serial_number or "").strip()
    cleaned_name = (name or "").strip()
    if not cleaned_sn:
        raise ValidationAppError("Serial number cannot be empty.", code="validation_error")
    if not cleaned_name:
        raise ValidationAppError("Device name cannot be empty.", code="validation_error")
    valid_tz = _validate_timezone(timezone_name)

    if Device.objects.filter(serial_number__iexact=cleaned_sn).exists():
        raise ConflictAppError(
            "A device with this serial number already exists.",
            code="device_serial_exists",
            details={"serial_number": ["A device with this serial number already exists."]},
        )

    try:
        device = Device.objects.create(
            serial_number=cleaned_sn,
            name=cleaned_name,
            location=(location or "").strip(),
            timezone=valid_tz,
            is_active=is_active,
        )
    except IntegrityError as exc:
        raise ConflictAppError(
            "A device with this serial number already exists.",
            code="device_serial_exists",
        ) from exc

    record_audit(
        actor=actor,
        action="attendance.device_created",
        target_type="Device",
        target_id=device.id,
        after={
            "serial_number": device.serial_number,
            "name": device.name,
            "timezone": device.timezone,
            "is_active": device.is_active,
        },
        ip_address=ip_address,
    )
    return device


@transaction.atomic
def update_device(
    *,
    actor: User,
    device: Device,
    data: dict[str, Any],
    ip_address: str | None = None,
) -> Device:
    before = {
        "serial_number": device.serial_number,
        "name": device.name,
        "location": device.location,
        "timezone": device.timezone,
        "is_active": device.is_active,
    }

    if "serial_number" in data and data["serial_number"] is not None:
        cleaned_sn = data["serial_number"].strip()
        if Device.objects.filter(serial_number__iexact=cleaned_sn).exclude(pk=device.pk).exists():
            raise ConflictAppError(
                "A device with this serial number already exists.",
                code="device_serial_exists",
            )
        device.serial_number = cleaned_sn

    if "name" in data and data["name"] is not None:
        device.name = data["name"].strip()
    if "location" in data and data["location"] is not None:
        device.location = data["location"].strip()
    if "timezone" in data and data["timezone"] is not None:
        device.timezone = _validate_timezone(data["timezone"])
    if "is_active" in data and data["is_active"] is not None:
        device.is_active = data["is_active"]

    device.save()
    after = {
        "serial_number": device.serial_number,
        "name": device.name,
        "location": device.location,
        "timezone": device.timezone,
        "is_active": device.is_active,
    }
    if before != after:
        record_audit(
            actor=actor,
            action="attendance.device_updated",
            target_type="Device",
            target_id=device.id,
            before=before,
            after=after,
            ip_address=ip_address,
        )
    return device


@transaction.atomic
def create_device_mapping(
    *,
    actor: User,
    device: Device,
    pin: str,
    user: User,
    start_date: date | None = None,
    end_date: date | None = None,
    ip_address: str | None = None,
) -> DeviceUserMapping:
    cleaned_pin = (pin or "").strip()
    if not cleaned_pin:
        raise ValidationAppError("PIN cannot be empty.", code="validation_error")

    resolved_start = start_date or business_today()
    if end_date is not None and end_date < resolved_start:
        raise ValidationAppError(
            "End date cannot be earlier than start date.",
            code="invalid_date_range",
        )

    if end_date is None:
        if DeviceUserMapping.objects.filter(
            device=device, pin=cleaned_pin, end_date__isnull=True
        ).exists():
            raise ConflictAppError(
                "An active mapping already exists for this device and PIN.",
                code="device_pin_mapping_exists",
            )
        if DeviceUserMapping.objects.filter(
            device=device, user=user, end_date__isnull=True
        ).exists():
            raise ConflictAppError(
                "An active mapping already exists for this device and user.",
                code="device_user_mapping_exists",
            )

    try:
        mapping = DeviceUserMapping.objects.create(
            device=device,
            pin=cleaned_pin,
            user=user,
            start_date=resolved_start,
            end_date=end_date,
        )
    except IntegrityError as exc:
        raise ConflictAppError(
            "Active device user mapping conflict.",
            code="device_mapping_conflict",
        ) from exc

    record_audit(
        actor=actor,
        action="attendance.device_mapping_created",
        target_type="DeviceUserMapping",
        target_id=mapping.id,
        after={
            "device_id": str(device.id),
            "pin": mapping.pin,
            "user_id": str(user.id),
            "start_date": mapping.start_date.isoformat(),
            "end_date": mapping.end_date.isoformat() if mapping.end_date else None,
        },
        ip_address=ip_address,
    )
    return mapping


@transaction.atomic
def update_device_mapping(
    *,
    actor: User,
    mapping: DeviceUserMapping,
    data: dict[str, Any],
    ip_address: str | None = None,
) -> DeviceUserMapping:
    before = {
        "pin": mapping.pin,
        "start_date": mapping.start_date.isoformat(),
        "end_date": mapping.end_date.isoformat() if mapping.end_date else None,
    }

    if "pin" in data and data["pin"] is not None:
        mapping.pin = data["pin"].strip()
    if "start_date" in data and data["start_date"] is not None:
        mapping.start_date = data["start_date"]
    if "end_date" in data:
        mapping.end_date = data["end_date"]

    if mapping.end_date is not None and mapping.end_date < mapping.start_date:
        raise ValidationAppError(
            "End date cannot be earlier than start date.",
            code="invalid_date_range",
        )

    try:
        mapping.save()
    except IntegrityError as exc:
        raise ConflictAppError(
            "Active device user mapping conflict.",
            code="device_mapping_conflict",
        ) from exc

    after = {
        "pin": mapping.pin,
        "start_date": mapping.start_date.isoformat(),
        "end_date": mapping.end_date.isoformat() if mapping.end_date else None,
    }
    if before != after:
        record_audit(
            actor=actor,
            action="attendance.device_mapping_updated",
            target_type="DeviceUserMapping",
            target_id=mapping.id,
            before=before,
            after=after,
            ip_address=ip_address,
        )
    return mapping
