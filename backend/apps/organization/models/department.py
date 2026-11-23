from django.db import models
from django.db.models.functions import Lower

from core.models import UUIDTimestampedModel


class Department(UUIDTimestampedModel):
    """Organizational department. Never hard-deleted; archived via is_active/archived_at."""

    name = models.CharField(max_length=120, unique=True)
    code = models.CharField(max_length=32, unique=True)
    description = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True, db_index=True)
    archived_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "organization_department"
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                Lower("name"),
                name="uq_org_department_name_ci",
            ),
            models.UniqueConstraint(
                Lower("code"),
                name="uq_org_department_code_ci",
            ),
            models.CheckConstraint(
                condition=~models.Q(name=""),
                name="ck_org_department_name_non_empty",
            ),
            models.CheckConstraint(
                condition=~models.Q(code=""),
                name="ck_org_department_code_non_empty",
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
