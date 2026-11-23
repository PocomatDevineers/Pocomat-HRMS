from django.conf import settings
from django.db import models

from core.models.base import UUIDTimestampedModel


class PolicySetting(UUIDTimestampedModel):
    """Date-effective policy setting store for future HRMS domain rules."""

    key = models.CharField(max_length=128, db_index=True)
    value = models.JSONField()
    effective_from = models.DateField(db_index=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="created_policies",
    )

    class Meta:
        db_table = "core_policy_setting"
        ordering = ["key", "-effective_from"]
        constraints = [
            models.UniqueConstraint(
                fields=["key", "effective_from"],
                name="uq_core_policy_setting_key_effective_from",
            ),
            models.CheckConstraint(
                condition=~models.Q(key=""),
                name="ck_core_policy_setting_key_non_empty",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.key} (from {self.effective_from})"
