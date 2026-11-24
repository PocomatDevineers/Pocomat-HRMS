from django.db import models
from django.db.models.functions import Lower

from core.models import UUIDTimestampedModel


class Device(UUIDTimestampedModel):
    """Attendance punch device (Admin-managed; no ADMS/iclock protocol in this phase)."""

    serial_number = models.CharField(max_length=100, unique=True)
    name = models.CharField(max_length=160)
    location = models.CharField(max_length=160, blank=True, default="")
    is_active = models.BooleanField(default=True, db_index=True)
    timezone = models.CharField(max_length=64, default="Asia/Kathmandu")
    last_seen_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "attendance_device"
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                Lower("serial_number"),
                name="uq_attendance_device_serial_ci",
            ),
            models.CheckConstraint(
                condition=~models.Q(serial_number=""),
                name="ck_attendance_device_serial_non_empty",
            ),
            models.CheckConstraint(
                condition=~models.Q(name=""),
                name="ck_attendance_device_name_non_empty",
            ),
        ]

    def save(self, *args, **kwargs):
        if self.serial_number:
            self.serial_number = self.serial_number.strip()
        if self.name:
            self.name = self.name.strip()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.name} ({self.serial_number})"
