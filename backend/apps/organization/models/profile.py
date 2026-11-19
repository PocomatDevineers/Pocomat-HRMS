from django.conf import settings
from django.db import models

from core.models import UUIDTimestampedModel
from core.services import business_today


class EmployeeProfile(UUIDTimestampedModel):
    """One-to-one HR profile for a User (intentionally excludes DOB, national ID, address)."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="profile",
    )
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    phone = models.CharField(max_length=30, blank=True, default="")
    designation = models.CharField(max_length=120, blank=True, default="")
    join_date = models.DateField(default=business_today)
    end_date = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "organization_employee_profile"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(end_date__isnull=True)
                | models.Q(end_date__gte=models.F("join_date")),
                name="ck_org_profile_end_date_gte_join_date",
            ),
        ]

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip()

    def __str__(self) -> str:
        return f"{self.full_name} ({self.user_id})"
