from django.db import models
from django.db.models.functions import Lower

from core.models import UUIDTimestampedModel


class LeaveType(UUIDTimestampedModel):
    """Configurable leave type (e.g., Annual, Sick, Unpaid).

    Soft-deactivated via `is_active`; never hard-deleted.
    `tracks_balance` is independent of `is_paid`.
    """

    name = models.CharField(max_length=100)
    code = models.CharField(max_length=32, unique=True)
    is_paid = models.BooleanField(default=True)
    tracks_balance = models.BooleanField(default=True)
    requires_approval = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "leave_request_leave_type"
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                Lower("code"),
                name="uq_leave_type_code_ci",
            ),
            models.CheckConstraint(
                condition=~models.Q(name=""),
                name="ck_leave_type_name_non_empty",
            ),
            models.CheckConstraint(
                condition=~models.Q(code=""),
                name="ck_leave_type_code_non_empty",
            ),
        ]

    def save(self, *args, **kwargs):
        if self.name:
            self.name = self.name.strip()
        if self.code:
            self.code = self.code.strip().upper()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.code} - {self.name}"
