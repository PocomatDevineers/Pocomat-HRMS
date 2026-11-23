from decimal import Decimal

from django.conf import settings
from django.db import models

from core.models import UUIDTimestampedModel
from leave_request.models.leave_type import LeaveType


class LeaveBalance(UUIDTimestampedModel):
    """Per-user, per-leave-type, per-leave-year balance allocation and usage."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="leave_balances",
    )
    leave_type = models.ForeignKey(
        LeaveType,
        on_delete=models.PROTECT,
        related_name="balances",
    )
    year = models.PositiveSmallIntegerField(db_index=True)
    allocated_days = models.DecimalField(
        max_digits=5,
        decimal_places=1,
        default=Decimal("0.0"),
    )
    used_days = models.DecimalField(
        max_digits=5,
        decimal_places=1,
        default=Decimal("0.0"),
    )

    class Meta:
        db_table = "leave_request_leave_balance"
        ordering = ["-year", "leave_type__name"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "leave_type", "year"],
                name="uq_leave_balance_user_type_year",
            ),
            models.CheckConstraint(
                condition=models.Q(allocated_days__gte=Decimal("0.0")),
                name="ck_leave_balance_allocated_gte_zero",
            ),
            models.CheckConstraint(
                condition=models.Q(used_days__gte=Decimal("0.0")),
                name="ck_leave_balance_used_gte_zero",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.user_id} {self.leave_type_id} ({self.year}): {self.used_days}/{self.allocated_days}"
