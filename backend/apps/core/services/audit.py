from typing import Any
from uuid import UUID

from core.models import AuditLog


def record_audit(
    *,
    actor: Any,
    action: str,
    target_type: str,
    target_id: str | UUID,
    before: dict[str, Any] | None = None,
    after: dict[str, Any] | None = None,
    reason: str = "",
    ip_address: str | None = None,
) -> AuditLog:
    """Append an immutable entry to the audit log.

    This is the sole sanctioned write path for AuditLog.
    """
    entry = AuditLog(
        actor=actor if (actor is not None and getattr(actor, "is_authenticated", True)) else None,
        action=action,
        target_type=target_type,
        target_id=str(target_id),
        before=before,
        after=after,
        reason=reason or "",
        ip_address=ip_address,
    )
    entry.save(_via_service=True)
    return entry
