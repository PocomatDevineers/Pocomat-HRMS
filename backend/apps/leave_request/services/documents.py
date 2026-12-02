import hashlib
import re
import uuid
from datetime import date, timedelta

from django.conf import settings
from django.core.files.base import ContentFile
from django.db import transaction
from django.db.models import QuerySet
from django.http import Http404

from accounts.models import User, UserRole
from core.api.exceptions import (
    ConflictAppError,
    PermissionDeniedAppError,
    ValidationAppError,
)
from core.services import business_timezone, business_today, record_audit
from leave_request.models import (
    ALLOWED_LEAVE_DOCUMENT_CONTENT_TYPES,
    LeaveDocument,
    LeaveReasonCategory,
    LeaveRequest,
    LeaveRequestStatus,
)

_PDF_MAGIC = b"%PDF-"
_JPEG_MAGIC = b"\xff\xd8\xff"
_PNG_MAGIC = b"\x89PNG\r\n\x1a\n"

_SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._\- ()]+")


def get_proof_required_categories() -> set[str]:
    """Return the configured set of leave reason categories that require proof documents."""
    raw = getattr(settings, "LEAVE_PROOF_REQUIRED_CATEGORIES", ["sick", "travel"])
    if isinstance(raw, str):
        items = [part.strip().lower() for part in raw.split(",") if part.strip()]
    else:
        items = [str(part).strip().lower() for part in raw if str(part).strip()]
    return set(items)


def is_proof_required(reason_category: str) -> bool:
    """Return True if `reason_category` requires at least one proof document before approval."""
    return (reason_category or "").strip().lower() in get_proof_required_categories()


def can_access_leave_documents(user: User, leave_request: LeaveRequest) -> bool:
    """Return True if `user` is allowed to view/download documents on `leave_request`.

    Only the requester and users with `role == "admin"` may access proof documents.
    Department managers and all other users are excluded (and receive 404).
    """
    if not user or not user.is_authenticated:
        return False
    return user.role == UserRole.ADMIN or user.pk == leave_request.requester_id


def detect_document_content_type(header_bytes: bytes) -> str:
    """Detect allowed document MIME type strictly from file magic bytes (never client claim)."""
    if header_bytes.startswith(_PDF_MAGIC):
        return "application/pdf"
    if header_bytes.startswith(_JPEG_MAGIC):
        return "image/jpeg"
    if header_bytes.startswith(_PNG_MAGIC):
        return "image/png"
    raise ValidationAppError(
        "Unsupported file type. Only PDF, JPEG, and PNG files are allowed.",
        code="invalid_document_type",
        details={
            "file": [
                "Unsupported file type. Only PDF, JPEG, and PNG files are allowed (detected by magic bytes)."
            ]
        },
    )


def sanitize_original_filename(raw_name: str | None, detected_content_type: str) -> str:
    """Sanitize client-supplied filename for display/Content-Disposition only."""
    default_ext = ALLOWED_LEAVE_DOCUMENT_CONTENT_TYPES.get(detected_content_type, ".bin")
    cleaned = (raw_name or "").replace("\\", "/").split("/")[-1]
    cleaned = "".join(ch for ch in cleaned if 32 <= ord(ch) < 127)
    cleaned = cleaned.replace("..", ".")
    cleaned = _SAFE_FILENAME_RE.sub("_", cleaned).strip(" ._")
    if not cleaned:
        return f"document{default_ext}"
    if len(cleaned) > 200:
        cleaned = cleaned[:200].rstrip(" ._") or f"document{default_ext}"
    return cleaned


def is_proof_upload_window_open(
    leave_request: LeaveRequest,
    *,
    today: date | None = None,
) -> tuple[bool, date | None]:
    """Check whether the proof upload/delete deadline in `Asia/Kathmandu` business time is open.

    Returns `(is_open, deadline_date)`:
    - For `travel`: uses `LEAVE_TRAVEL_PROOF_WINDOW_DAYS` (default `0`, meaning end of creation day).
    - For `sick`: uses `LEAVE_SICK_PROOF_WINDOW_DAYS` (default `""` empty, meaning no deadline while pending).
    - For `other`: no deadline while pending.
    """
    current_day = today if today is not None else business_today()
    created_business_date = leave_request.created_at.astimezone(business_timezone()).date()

    window_setting = None
    if leave_request.reason_category == LeaveReasonCategory.TRAVEL:
        window_setting = getattr(settings, "LEAVE_TRAVEL_PROOF_WINDOW_DAYS", 0)
    elif leave_request.reason_category == LeaveReasonCategory.SICK:
        window_setting = getattr(settings, "LEAVE_SICK_PROOF_WINDOW_DAYS", "")

    if window_setting is None or str(window_setting).strip() == "":
        return True, None

    window_days = int(str(window_setting).strip())
    deadline_date = created_business_date + timedelta(days=window_days)
    return current_day <= deadline_date, deadline_date


def _read_and_validate_uploaded_file(uploaded_file) -> tuple[bytes, str, str, int, str]:
    """Read uploaded file up to `LEAVE_DOCUMENT_MAX_BYTES + 1`, validate size & magic bytes,
    and return `(raw_bytes, detected_content_type, sanitized_name, size_bytes, sha256_hex)`."""
    if uploaded_file is None:
        raise ValidationAppError(
            "No file was uploaded.",
            code="validation_error",
            details={"file": ["This field is required."]},
        )

    max_bytes = int(getattr(settings, "LEAVE_DOCUMENT_MAX_BYTES", 5 * 1024 * 1024))
    declared_size = getattr(uploaded_file, "size", None)
    if declared_size is not None and declared_size <= 0:
        raise ValidationAppError(
            "Uploaded file cannot be empty.",
            code="empty_document",
            details={"file": ["Uploaded file cannot be empty."]},
        )
    if declared_size is not None and declared_size > max_bytes:
        raise ValidationAppError(
            f"Uploaded file exceeds maximum size of {max_bytes} bytes.",
            code="document_too_large",
            details={"file": [f"File size cannot exceed {max_bytes} bytes."]},
        )

    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(0)

    chunks: list[bytes] = []
    total_read = 0
    hasher = hashlib.sha256()
    read_chunk_size = 64 * 1024

    while True:
        chunk = uploaded_file.read(read_chunk_size)
        if not chunk:
            break
        if isinstance(chunk, str):
            chunk = chunk.encode("utf-8")
        total_read += len(chunk)
        if total_read > max_bytes:
            raise ValidationAppError(
                f"Uploaded file exceeds maximum size of {max_bytes} bytes.",
                code="document_too_large",
                details={"file": [f"File size cannot exceed {max_bytes} bytes."]},
            )
        hasher.update(chunk)
        chunks.append(chunk)

    if total_read <= 0:
        raise ValidationAppError(
            "Uploaded file cannot be empty.",
            code="empty_document",
            details={"file": ["Uploaded file cannot be empty."]},
        )

    raw_bytes = b"".join(chunks)
    detected_content_type = detect_document_content_type(raw_bytes[:16])
    sanitized_name = sanitize_original_filename(
        getattr(uploaded_file, "name", None),
        detected_content_type,
    )
    return raw_bytes, detected_content_type, sanitized_name, total_read, hasher.hexdigest()


@transaction.atomic
def upload_leave_document(
    *,
    actor: User,
    leave_request: LeaveRequest,
    uploaded_file,
    ip_address: str | None = None,
) -> LeaveDocument:
    """Validate and store a proof document for a pending leave request (requester only)."""
    if not can_access_leave_documents(actor, leave_request):
        raise Http404("Leave request not found.")

    if actor.pk != leave_request.requester_id:
        raise PermissionDeniedAppError(
            "Only the requester may upload proof documents for this leave request.",
            code="not_leave_requester",
        )

    locked_req = LeaveRequest.objects.select_for_update().get(pk=leave_request.pk)

    if locked_req.status != LeaveRequestStatus.PENDING:
        raise ConflictAppError(
            "Proof documents can only be uploaded while the leave request is pending.",
            code="leave_request_not_pending",
        )

    window_open, deadline_date = is_proof_upload_window_open(locked_req)
    if not window_open and deadline_date is not None:
        raise ConflictAppError(
            f"The proof upload deadline ({deadline_date.isoformat()} in Asia/Kathmandu) has passed. "
            "This request stays pending and can only be rejected or cancelled.",
            code="leave_document_deadline_passed",
        )

    max_per_request = int(getattr(settings, "LEAVE_DOCUMENT_MAX_PER_REQUEST", 5))
    current_count = locked_req.documents.count()
    if current_count >= max_per_request:
        raise ValidationAppError(
            f"A maximum of {max_per_request} documents can be uploaded per leave request.",
            code="too_many_documents",
            details={
                "file": [f"Maximum of {max_per_request} documents per leave request reached."]
            },
        )

    raw_bytes, detected_content_type, sanitized_name, size_bytes, sha256_hex = (
        _read_and_validate_uploaded_file(uploaded_file)
    )
    ext = ALLOWED_LEAVE_DOCUMENT_CONTENT_TYPES[detected_content_type]
    random_storage_name = f"{uuid.uuid4().hex}{ext}"

    document = LeaveDocument(
        leave_request=locked_req,
        uploaded_by=actor,
        original_name=sanitized_name,
        content_type=detected_content_type,
        size_bytes=size_bytes,
        sha256=sha256_hex,
    )
    document.file.save(random_storage_name, ContentFile(raw_bytes), save=False)
    document.save()

    record_audit(
        actor=actor,
        action="leave_document.uploaded",
        target_type="LeaveDocument",
        target_id=document.id,
        before=None,
        after={
            "leave_request_id": str(locked_req.id),
            "document_id": str(document.id),
            "size_bytes": document.size_bytes,
            "content_type": document.content_type,
            "sha256": document.sha256,
        },
        ip_address=ip_address,
    )
    return document


def list_leave_documents(
    *,
    actor: User,
    leave_request: LeaveRequest,
) -> QuerySet[LeaveDocument]:
    """Return proof documents for `leave_request` (requester and Admin only; 404 for others)."""
    if not can_access_leave_documents(actor, leave_request):
        raise Http404("Leave request not found.")
    return LeaveDocument.objects.filter(leave_request=leave_request).order_by("created_at")


@transaction.atomic
def delete_leave_document(
    *,
    actor: User,
    leave_request: LeaveRequest,
    document_id,
    ip_address: str | None = None,
) -> None:
    """Delete a proof document (requester only, while request is pending and within deadline)."""
    if not can_access_leave_documents(actor, leave_request):
        raise Http404("Leave document not found.")

    if actor.pk != leave_request.requester_id:
        raise PermissionDeniedAppError(
            "Only the requester may delete proof documents for this leave request.",
            code="not_leave_requester",
        )

    locked_req = LeaveRequest.objects.select_for_update().get(pk=leave_request.pk)
    try:
        document = LeaveDocument.objects.select_for_update().get(
            pk=document_id,
            leave_request=locked_req,
        )
    except LeaveDocument.DoesNotExist as exc:
        raise Http404("Leave document not found.") from exc

    if locked_req.status != LeaveRequestStatus.PENDING:
        raise ConflictAppError(
            "Proof documents can only be deleted while the leave request is pending.",
            code="leave_request_not_pending",
        )

    window_open, deadline_date = is_proof_upload_window_open(locked_req)
    if not window_open and deadline_date is not None:
        raise ConflictAppError(
            f"The proof upload/delete deadline ({deadline_date.isoformat()} in Asia/Kathmandu) has passed.",
            code="leave_document_deadline_passed",
        )

    doc_id = document.id
    size_bytes = document.size_bytes
    content_type = document.content_type
    sha256_hex = document.sha256
    stored_file_name = document.file.name
    storage = document.file.storage

    document.delete()
    if stored_file_name:
        storage.delete(stored_file_name)

    record_audit(
        actor=actor,
        action="leave_document.deleted",
        target_type="LeaveDocument",
        target_id=doc_id,
        before={
            "leave_request_id": str(locked_req.id),
            "document_id": str(doc_id),
            "size_bytes": size_bytes,
            "content_type": content_type,
            "sha256": sha256_hex,
        },
        after=None,
        ip_address=ip_address,
    )


@transaction.atomic
def get_leave_document_for_download(
    *,
    actor: User,
    leave_request: LeaveRequest,
    document_id,
    ip_address: str | None = None,
) -> LeaveDocument:
    """Authorize and audit a proof document download (requester and Admin only; 404 for others)."""
    if not can_access_leave_documents(actor, leave_request):
        raise Http404("Leave document not found.")

    try:
        document = LeaveDocument.objects.get(
            pk=document_id,
            leave_request=leave_request,
        )
    except LeaveDocument.DoesNotExist as exc:
        raise Http404("Leave document not found.") from exc

    record_audit(
        actor=actor,
        action="leave_document.downloaded",
        target_type="LeaveDocument",
        target_id=document.id,
        before=None,
        after={
            "leave_request_id": str(leave_request.id),
            "document_id": str(document.id),
            "size_bytes": document.size_bytes,
        },
        ip_address=ip_address,
    )
    return document
