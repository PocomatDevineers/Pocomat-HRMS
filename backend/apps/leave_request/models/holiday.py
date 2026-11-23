from django.db import models

from core.models import UUIDTimestampedModel


class Holiday(UUIDTimestampedModel):
    """Company holiday excluded from leave working-day counts."""

    date = models.DateField(unique=True, db_index=True)
    name = models.CharField(max_length=160)

    class Meta:
        db_table = "leave_request_holiday"
        ordering = ["date"]
        constraints = [
            models.CheckConstraint(
                condition=~models.Q(name=""),
                name="ck_leave_holiday_name_non_empty",
            ),
        ]

    def save(self, *args, **kwargs):
        if self.name:
            self.name = self.name.strip()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.date} - {self.name}"
