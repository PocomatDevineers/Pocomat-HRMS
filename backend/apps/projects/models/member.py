from django.conf import settings
from django.db import models
from django.utils import timezone

from core.models import UUIDTimestampedModel
from projects.models.project import Project


class ProjectMemberRole(models.TextChoices):
    LEAD = "lead", "Lead"
    MEMBER = "member", "Member"


class ProjectMember(UUIDTimestampedModel):
    """Membership linking a User to a Project.

    - `left_at IS NULL` denotes an active project member.
    - Partial unique constraint enforces at most one active membership per (project, user).
    - Leaving a project sets `left_at`; rows are never hard-deleted.
    """

    project = models.ForeignKey(
        Project,
        on_delete=models.PROTECT,
        related_name="members",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="project_memberships",
    )
    role_in_project = models.CharField(
        max_length=20,
        choices=ProjectMemberRole.choices,
        default=ProjectMemberRole.MEMBER,
        db_index=True,
    )
    joined_at = models.DateTimeField(default=timezone.now)
    left_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        db_table = "projects_project_member"
        ordering = ["-joined_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["project", "user"],
                condition=models.Q(left_at__isnull=True),
                name="uq_projects_active_member_per_project_user",
            ),
            models.CheckConstraint(
                condition=models.Q(role_in_project__in=ProjectMemberRole.values),
                name="ck_projects_member_role_valid",
            ),
            models.CheckConstraint(
                condition=models.Q(left_at__isnull=True)
                | models.Q(left_at__gte=models.F("joined_at")),
                name="ck_projects_member_left_at_gte_joined_at",
            ),
        ]
        indexes = [
            models.Index(
                fields=["user", "left_at"],
                name="idx_proj_mem_user_active",
            ),
            models.Index(
                fields=["project", "role_in_project", "left_at"],
                name="idx_proj_mem_proj_role_active",
            ),
        ]

    @property
    def is_active(self) -> bool:
        return self.left_at is None

    def __str__(self) -> str:
        return f"{self.user_id} in {self.project_id} ({self.role_in_project})"
