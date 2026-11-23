from django.conf import settings
from django.db import models

from core.models import UUIDTimestampedModel
from core.services import business_today


class ProjectStatus(models.TextChoices):
    PLANNING = "planning", "Planning"
    ACTIVE = "active", "Active"
    ON_HOLD = "on_hold", "On Hold"
    COMPLETED = "completed", "Completed"
    ARCHIVED = "archived", "Archived"


class Project(UUIDTimestampedModel):
    """Internal project with lifecycle status and optional department ownership."""

    name = models.CharField(max_length=160)
    description = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=20,
        choices=ProjectStatus.choices,
        default=ProjectStatus.PLANNING,
        db_index=True,
    )
    start_date = models.DateField(default=business_today)
    end_date = models.DateField(null=True, blank=True)
    department = models.ForeignKey(
        "organization.Department",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="projects",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="created_projects",
    )

    class Meta:
        db_table = "projects_project"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(status__in=ProjectStatus.values),
                name="ck_projects_project_status_valid",
            ),
            models.CheckConstraint(
                condition=~models.Q(name=""),
                name="ck_projects_project_name_non_empty",
            ),
            models.CheckConstraint(
                condition=models.Q(end_date__isnull=True)
                | models.Q(end_date__gte=models.F("start_date")),
                name="ck_projects_project_end_date_gte_start_date",
            ),
        ]
        indexes = [
            models.Index(fields=["status", "department"], name="idx_proj_status_dept"),
        ]

    def save(self, *args, **kwargs):
        if self.name:
            self.name = self.name.strip()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.name} ({self.status})"
