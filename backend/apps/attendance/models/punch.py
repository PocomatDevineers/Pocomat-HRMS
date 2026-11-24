from django.conf import settings
from django.db import models
from django.utils import timezone

from attendance.models.device import Device
from core.models import UUIDTimestampedModel
from core.services import business_today


class PunchSource(models.TextChoices):
    DEVICE = "device", "Device"
    IMPORT = "import", "Import"
    MANUAL = "manual", "Manual"


class RawPunchImmutableError(PermissionError):
    """Raised when attempting to update or delete an append-only RawPunch."""


class RawPunchQuerySet(models.QuerySet):
    def update(self, **kwargs):
        raise RawPunchImmutableError("RawPunch is append-only and cannot be updated.")

    def delete(self):
        raise RawPunchImmutableError("RawPunch is append-only and cannot be deleted.")


class RawPunchManager(models.Manager.from_queryset(RawPunchQuerySet)):
    pass


class RawPunch(UUIDTimestampedModel):
    """Append-only raw punch record ingested from a device or CSV import."""

    device = models.ForeignKey(
        Device,
        on_delete=models.PROTECT,
        related_name="raw_punches",
    )
    pin = models.CharField(max_length=64, db_index=True)
    punched_at = models.DateTimeField(db_index=True)
    status_code = models.CharField(max_length=32, null=True, blank=True)
    verify_type = models.CharField(max_length=32, null=True, blank=True)
    source = models.CharField(
        max_length=20,
        choices=PunchSource.choices,
        default=PunchSource.IMPORT,
        db_index=True,
    )
    raw_line = models.TextField(blank=True, default="")
    received_at = models.DateTimeField(default=timezone.now)

    objects = RawPunchManager()

    class Meta:
        db_table = "attendance_raw_punch"
        ordering = ["-punched_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["device", "pin", "punched_at"],
                name="uq_attendance_raw_punch_dev_pin_time",
            ),
            models.CheckConstraint(
                condition=models.Q(source__in=PunchSource.values),
                name="ck_attendance_raw_punch_source_valid",
            ),
            models.CheckConstraint(
                condition=~models.Q(pin=""),
                name="ck_attendance_raw_punch_pin_non_empty",
            ),
        ]
        indexes = [
            models.Index(fields=["device", "pin", "punched_at"], name="idx_rp_dev_pin_time"),
        ]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise RawPunchImmutableError("RawPunch is append-only and cannot be updated.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise RawPunchImmutableError("RawPunch is append-only and cannot be deleted.")

    def __str__(self) -> str:
        return f"Punch({self.device_id}:{self.pin} @ {self.punched_at})"


class DeviceUserMapping(UUIDTimestampedModel):
    """Time-bounded mapping from a device PIN to an HR User."""

    device = models.ForeignKey(
        Device,
        on_delete=models.PROTECT,
        related_name="user_mappings",
    )
    pin = models.CharField(max_length=64)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="device_mappings",
    )
    start_date = models.DateField(default=business_today)
    end_date = models.DateField(null=True, blank=True, db_index=True)

    class Meta:
        db_table = "attendance_device_user_mapping"
        ordering = ["-start_date", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["device", "pin"],
                condition=models.Q(end_date__isnull=True),
                name="uq_attendance_active_mapping_dev_pin",
            ),
            models.UniqueConstraint(
                fields=["device", "user"],
                condition=models.Q(end_date__isnull=True),
                name="uq_attendance_active_mapping_dev_user",
            ),
            models.CheckConstraint(
                condition=models.Q(end_date__isnull=True)
                | models.Q(end_date__gte=models.F("start_date")),
                name="ck_attendance_mapping_end_gte_start",
            ),
            models.CheckConstraint(
                condition=~models.Q(pin=""),
                name="ck_attendance_mapping_pin_non_empty",
            ),
        ]
        indexes = [
            models.Index(fields=["device", "pin", "end_date"], name="idx_dum_dev_pin_end"),
            models.Index(fields=["user", "end_date"], name="idx_dum_user_end"),
        ]

    def save(self, *args, **kwargs):
        if self.pin:
            self.pin = self.pin.strip()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"Mapping({self.device_id}:{self.pin} -> {self.user_id})"
