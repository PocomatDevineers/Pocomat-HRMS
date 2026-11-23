from django.conf import settings
from django.db import models

from core.models import UUIDTimestampedModel
from core.services import business_today
from organization.models.department import Department


class DepartmentMembership(UUIDTimestampedModel):
    """Time-bounded membership linking a User to a Department.

    - `end_date IS NULL` denotes a current (open) membership.
    - Partial unique constraint ensures at most one open membership per (user, department).
    - Closing a membership sets `end_date`; rows are never hard-deleted.
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="department_memberships",
    )
    department = models.ForeignKey(
        Department,
        on_delete=models.PROTECT,
        related_name="memberships",
    )
    is_manager = models.BooleanField(default=False, db_index=True)
    start_date = models.DateField(default=business_today)
    end_date = models.DateField(null=True, blank=True, db_index=True)

    class Meta:
        db_table = "organization_department_membership"
        ordering = ["-start_date", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "department"],
                condition=models.Q(end_date__isnull=True),
                name="uq_org_open_membership_per_user_dept",
            ),
            models.CheckConstraint(
                condition=models.Q(end_date__isnull=True)
                | models.Q(end_date__gte=models.F("start_date")),
                name="ck_org_membership_end_date_gte_start_date",
            ),
        ]
        indexes = [
            models.Index(
                fields=["user", "is_manager", "end_date"],
                name="idx_org_mem_user_mgr_open",
            ),
            models.Index(
                fields=["department", "end_date"],
                name="idx_org_mem_dept_open",
            ),
        ]

    @property
    def is_open(self) -> bool:
        return self.end_date is None

    def __str__(self) -> str:
        role_tag = "manager" if self.is_manager else "member"
        return f"{self.user_id} in {self.department_id} ({role_tag})"
