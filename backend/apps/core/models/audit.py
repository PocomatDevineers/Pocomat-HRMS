import uuid

from django.conf import settings
from django.db import models


class AuditLogImmutableError(PermissionError):
    """Raised when attempting to mutate, delete, or bypass the audit service."""


class AuditLogQuerySet(models.QuerySet):
    def update(self, **kwargs):
        raise AuditLogImmutableError("AuditLog is append-only and cannot be updated.")

    def delete(self):
        raise AuditLogImmutableError("AuditLog is append-only and cannot be deleted.")

    def bulk_create(self, objs, *args, **kwargs):
        raise AuditLogImmutableError("AuditLog entries must be written via record_audit().")

    def bulk_update(self, objs, fields, *args, **kwargs):
        raise AuditLogImmutableError("AuditLog is append-only and cannot be updated.")


class AuditLogManager(models.Manager.from_queryset(AuditLogQuerySet)):
    def create(self, **kwargs):
        raise AuditLogImmutableError("AuditLog entries must be written via record_audit().")


class AuditLog(models.Model):
    """Append-only audit trail for sensitive HRMS actions."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="audit_logs",
    )
    action = models.CharField(max_length=100, db_index=True)
    target_type = models.CharField(max_length=100, db_index=True)
    target_id = models.CharField(max_length=64, db_index=True)
    before = models.JSONField(null=True, blank=True)
    after = models.JSONField(null=True, blank=True)
    reason = models.TextField(blank=True, default="")
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    objects = AuditLogManager()

    class Meta:
        db_table = "core_audit_log"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["target_type", "target_id"], name="idx_audit_target"),
            models.Index(fields=["actor", "created_at"], name="idx_audit_actor_created"),
        ]

    def save(self, *args, **kwargs):
        via_service = kwargs.pop("_via_service", False)
        if not self._state.adding:
            raise AuditLogImmutableError("AuditLog is append-only and cannot be updated.")
        if not via_service:
            raise AuditLogImmutableError("AuditLog entries must be written via record_audit().")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise AuditLogImmutableError("AuditLog is append-only and cannot be deleted.")

    def __str__(self) -> str:
        return f"{self.action} on {self.target_type}:{self.target_id}"
