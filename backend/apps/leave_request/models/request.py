import uuid
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.files.storage import FileSystemStorage, Storage
from django.db import models
from django.utils import timezone
from django.utils.deconstruct import deconstructible
from django.utils.module_loading import import_string

from core.models import UUIDTimestampedModel
from leave_request.models.balance import LeaveBalance
from leave_request.models.leave_type import LeaveType


class LeaveRequestStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"
    CANCELLED = "cancelled", "Cancelled"


class LeaveReasonCategory(models.TextChoices):
    SICK = "sick", "Sick"
    TRAVEL = "travel", "Travel"
    OTHER = "other", "Other"


class LeaveDecisionChoice(models.TextChoices):
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"


class LeaveDecisionImmutableError(PermissionError):
    """Raised when attempting to update or delete a historical LeaveDecision."""


class LeaveDocumentImmutableError(PermissionError):
    """Raised when attempting to update an existing LeaveDocument."""


ALLOWED_LEAVE_DOCUMENT_CONTENT_TYPES: dict[str, str] = {
    "application/pdf": ".pdf",
    "image/jpeg": ".jpg",
    "image/png": ".png",
}


@deconstructible
class LeaveDocumentsStorage(Storage):
    """Private storage wrapper for leave proof documents.

    Resolves `settings.LEAVE_DOCUMENTS_STORAGE` and `settings.LEAVE_DOCUMENTS_ROOT`
    dynamically and never exposes a public URL.
    """

    def _backend(self) -> Storage:
        dotted_path = (
            getattr(
                settings,
                "LEAVE_DOCUMENTS_STORAGE",
                "django.core.files.storage.FileSystemStorage",
            )
            or "django.core.files.storage.FileSystemStorage"
        )
        storage_cls = import_string(dotted_path)
        root = getattr(
            settings,
            "LEAVE_DOCUMENTS_ROOT",
            Path(settings.BASE_DIR) / "private_media" / "leave_documents",
        )
        if issubclass(storage_cls, FileSystemStorage):
            return storage_cls(location=str(root), base_url=None)
        return storage_cls()

    def _open(self, name, mode="rb"):
        return self._backend().open(name, mode)

    def _save(self, name, content):
        return self._backend().save(name, content)

    def delete(self, name):
        return self._backend().delete(name)

    def exists(self, name):
        return self._backend().exists(name)

    def size(self, name):
        return self._backend().size(name)

    def path(self, name):
        return self._backend().path(name)

    def url(self, name):
        raise NotImplementedError(
            "Leave proof documents are private and never served by a public URL."
        )

    def get_available_name(self, name, max_length=None):
        return self._backend().get_available_name(name, max_length=max_length)


def leave_document_upload_to(instance, filename: str) -> str:
    """Store leave proof files under a random UUID name with no user-controlled path components."""
    ext = ALLOWED_LEAVE_DOCUMENT_CONTENT_TYPES.get(getattr(instance, "content_type", ""), ".bin")
    return f"{uuid.uuid4().hex}{ext}"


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
    reason_category = models.CharField(
        max_length=20,
        choices=LeaveReasonCategory.choices,
        default=LeaveReasonCategory.OTHER,
        db_index=True,
    )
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
                condition=models.Q(reason_category__in=LeaveReasonCategory.values),
                name="ck_leave_request_reason_category_valid",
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


class LeaveDocument(UUIDTimestampedModel):
    """Private proof document attached to a LeaveRequest.

    Stored on private storage (`LeaveDocumentsStorage`), never served by a public URL.
    Immutable once created; deletion is permitted only by the requester while the
    leave request is pending and within the applicable upload window.
    """

    leave_request = models.ForeignKey(
        LeaveRequest,
        on_delete=models.PROTECT,
        related_name="documents",
    )
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="uploaded_leave_documents",
    )
    file = models.FileField(
        storage=LeaveDocumentsStorage(),
        upload_to=leave_document_upload_to,
        max_length=255,
    )
    original_name = models.CharField(max_length=255)
    content_type = models.CharField(max_length=100)
    size_bytes = models.PositiveIntegerField()
    sha256 = models.CharField(max_length=64)

    class Meta:
        db_table = "leave_request_leave_document"
        ordering = ["created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(size_bytes__gt=0),
                name="ck_leave_document_size_gt_zero",
            ),
            models.CheckConstraint(
                condition=models.Q(
                    content_type__in=list(ALLOWED_LEAVE_DOCUMENT_CONTENT_TYPES.keys())
                ),
                name="ck_leave_document_content_type_valid",
            ),
            models.CheckConstraint(
                condition=~models.Q(sha256=""),
                name="ck_leave_document_sha256_non_empty",
            ),
        ]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise LeaveDocumentImmutableError("LeaveDocument records are immutable.")
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"LeaveDocument({self.id}) on {self.leave_request_id}"
