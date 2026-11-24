from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone

from core.models import UUIDTimestampedModel
from leave_request.models.balance import LeaveBalance
from leave_request.models.leave_type import LeaveType


class LeaveRequestStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"
    CANCELLED = "cancelled", "Cancelled"


class LeaveDecisionChoice(models.TextChoices):
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"


class LeaveDecisionImmutableError(PermissionError):
    """Raised when attempting to update or delete a historical LeaveDecision."""


class LeaveRequest(UUIDTimestampedModel):
    """Employee/Intern/Student/Admin leave request."""

    requester = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="leave_requests",
    )
    leave_type = models.ForeignKey(
        LeaveType,
        on_delete=models.PROTECT,
        related_name="leave_requests",
    )
    start_date = models.DateField(db_index=True)
    end_date = models.DateField(db_index=True)
    is_half_day = models.BooleanField(default=False)
    reason = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=20,
        choices=LeaveRequestStatus.choices,
        default=LeaveRequestStatus.PENDING,
        db_index=True,
    )
    days_count = models.DecimalField(max_digits=5, decimal_places=1)

    class Meta:
        db_table = "leave_request_leave_request"
        ordering = ["-start_date", "-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(end_date__gte=models.F("start_date")),
                name="ck_leave_request_end_gte_start",
            ),
            models.CheckConstraint(
                condition=models.Q(is_half_day=False) | models.Q(start_date=models.F("end_date")),
                name="ck_leave_request_half_day_single_day",
            ),
            models.CheckConstraint(
                condition=models.Q(status__in=LeaveRequestStatus.values),
                name="ck_leave_request_status_valid",
            ),
            models.CheckConstraint(
                condition=models.Q(days_count__gt=Decimal("0.0")),
                name="ck_leave_request_days_gt_zero",
            ),
        ]
        indexes = [
            models.Index(fields=["requester", "status"], name="idx_lr_req_status"),
            models.Index(fields=["start_date", "end_date"], name="idx_lr_date_range"),
        ]

    def __str__(self) -> str:
        return f"Leave({self.requester_id} {self.start_date}..{self.end_date}) [{self.status}]"


class LeaveRequestAllocation(UUIDTimestampedModel):
    """Per-month day allocation for a LeaveRequest, frozen at submission time.

    Prevents drift if holidays or weekly off rules change after submission.
    """

    leave_request = models.ForeignKey(
        LeaveRequest,
        on_delete=models.PROTECT,
        related_name="allocations",
    )
    leave_balance = models.ForeignKey(
        LeaveBalance,
        on_delete=models.PROTECT,
        related_name="allocations",
    )
    days = models.DecimalField(max_digits=5, decimal_places=1)

    class Meta:
        db_table = "leave_request_leave_request_allocation"
        ordering = ["leave_balance__period_start"]
        constraints = [
            models.UniqueConstraint(
                fields=["leave_request", "leave_balance"],
                name="uq_leave_req_allocation_req_bal",
            ),
            models.CheckConstraint(
                condition=models.Q(days__gt=Decimal("0.0")),
                name="ck_leave_req_allocation_days_gt_zero",
            ),
        ]

    def __str__(self) -> str:
        return f"Allocation({self.leave_request_id} -> {self.leave_balance_id}: {self.days})"


class LeaveDecision(UUIDTimestampedModel):
    """Immutable historical decision record on a LeaveRequest."""

    leave_request = models.ForeignKey(
        LeaveRequest,
        on_delete=models.PROTECT,
        related_name="decisions",
    )
    decider = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="leave_decisions",
    )
    decision = models.CharField(
        max_length=20,
        choices=LeaveDecisionChoice.choices,
        db_index=True,
    )
    comment = models.TextField(blank=True, default="")
    decided_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        db_table = "leave_request_leave_decision"
        ordering = ["-decided_at", "-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(decision__in=LeaveDecisionChoice.values),
                name="ck_leave_decision_valid",
            ),
        ]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise LeaveDecisionImmutableError("LeaveDecision records are immutable.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise LeaveDecisionImmutableError("LeaveDecision records cannot be deleted.")

    def __str__(self) -> str:
        return f"LeaveDecision({self.decision}) on {self.leave_request_id}"
