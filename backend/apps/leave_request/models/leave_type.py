from decimal import Decimal

from django.db import models
from django.db.models.functions import Lower

from core.models import UUIDTimestampedModel


class LeaveType(UUIDTimestampedModel):
    """Configurable leave type (e.g., Casual, Personal, Period).

    Soft-deactivated via `is_active`; never hard-deleted.
    `tracks_balance` is independent of `is_paid`.
    """

    name = models.CharField(max_length=100)
    code = models.CharField(max_length=32, unique=True)
    is_paid = models.BooleanField(default=True)
    tracks_balance = models.BooleanField(default=True)
    requires_approval = models.BooleanField(default=True)
    monthly_allowance = models.DecimalField(
        max_digits=5,
        decimal_places=1,
        default=Decimal("1.0"),
    )
    carries_over = models.BooleanField(default=False)
    carry_over_max_days = models.DecimalField(
        max_digits=5,
        decimal_places=1,
        default=Decimal("0.0"),
    )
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
            models.CheckConstraint(
                condition=models.Q(monthly_allowance__gte=Decimal("0.0")),
                name="ck_leave_type_monthly_allowance_gte_zero",
            ),
            models.CheckConstraint(
                condition=models.Q(carry_over_max_days__gte=Decimal("0.0")),
                name="ck_leave_type_carry_over_max_gte_zero",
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
