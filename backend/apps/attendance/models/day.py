from django.conf import settings
from django.db import models

from core.models import UUIDTimestampedModel


class AttendanceStatus(models.TextChoices):
    PRESENT = "present", "Present"
    LATE = "late", "Late"
    HALF_DAY = "half_day", "Half Day"
    INCOMPLETE = "incomplete", "Incomplete"
    ABSENT = "absent", "Absent"
    ON_LEAVE = "on_leave", "On Leave"
    HOLIDAY = "holiday", "Holiday"
    WEEKLY_OFF = "weekly_off", "Weekly Off"


class AttendanceCorrectionImmutableError(PermissionError):
    """Raised when attempting to update or delete a historical AttendanceCorrection."""


class AttendanceDay(UUIDTimestampedModel):
    """Computed daily attendance record for a user. Unique per `(user, date)`."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="attendance_days",
    )
    date = models.DateField(db_index=True)
    first_in = models.DateTimeField(null=True, blank=True)
    last_out = models.DateTimeField(null=True, blank=True)
    worked_minutes = models.PositiveIntegerField(default=0)
    status = models.CharField(
        max_length=20,
        choices=AttendanceStatus.choices,
        db_index=True,
    )
    is_corrected = models.BooleanField(default=False)
    source = models.CharField(max_length=32, default="computed")

    class Meta:
        db_table = "attendance_day"
        ordering = ["-date", "user__employee_id"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "date"],
                name="uq_attendance_day_user_date",
            ),
            models.CheckConstraint(
                condition=models.Q(status__in=AttendanceStatus.values),
                name="ck_attendance_day_status_valid",
            ),
        ]
        indexes = [
            models.Index(fields=["date", "status"], name="idx_att_day_date_status"),
        ]

    def __str__(self) -> str:
        return f"AttendanceDay({self.user_id} {self.date}: {self.status})"


class AttendanceCorrection(UUIDTimestampedModel):
    """Immutable correction entry for a user's AttendanceDay.

    Newer corrections for the same `(user, date)` supersede older ones while
    preserving full history.
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="attendance_corrections",
    )
    date = models.DateField(db_index=True)
    corrected_first_in = models.DateTimeField(null=True, blank=True)
    corrected_last_out = models.DateTimeField(null=True, blank=True)
    status_override = models.CharField(
        max_length=20,
        choices=AttendanceStatus.choices,
        null=True,
        blank=True,
    )
    reason = models.TextField()
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="created_attendance_corrections",
    )

    class Meta:
        db_table = "attendance_correction"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=~models.Q(reason=""),
                name="ck_attendance_correction_reason_non_empty",
            ),
            models.CheckConstraint(
                condition=models.Q(status_override__isnull=True)
                | models.Q(status_override__in=AttendanceStatus.values),
                name="ck_attendance_correction_status_valid",
            ),
        ]
        indexes = [
            models.Index(fields=["user", "date", "created_at"], name="idx_att_corr_user_date"),
        ]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise AttendanceCorrectionImmutableError(
                "AttendanceCorrection is immutable; create a new correction to supersede."
            )
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise AttendanceCorrectionImmutableError("AttendanceCorrection cannot be deleted.")

    def __str__(self) -> str:
        return f"Correction({self.user_id} {self.date})"
