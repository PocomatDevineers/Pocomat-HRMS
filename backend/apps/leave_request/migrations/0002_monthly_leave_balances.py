"""Replace yearly LeaveBalance.year and LeaveRequest.leave_year with monthly balances.

Forward migration behavior:
1. Adds `monthly_allowance` (default 1.0), `carries_over` (default False), and
   `carry_over_max_days` (default 0.0) plus non-negative check constraints to `LeaveType`.
2. Adds `carried_in_days` (default 0.0) and nullable `period_start` to `LeaveBalance`.
3. Maps every existing dev `LeaveBalance` row's `year` to `period_start = date(year, 1, 1)`
   (January 1 of that year), then makes `period_start` non-nullable, drops `year` and
   `uq_leave_balance_user_type_year`, and adds `uq_leave_balance_user_type_period` on
   `(user, leave_type, period_start)`.
4. Removes `idx_lr_balance_lookup` and `leave_year` from `LeaveRequest` (reversible via
   `start_date.year`).
5. Creates `LeaveRequestAllocation` with unique constraint on `(leave_request, leave_balance)`
   and check constraint `days > 0.0`.
"""

from datetime import date
from decimal import Decimal
import uuid

import django.db.models.deletion
from django.db import migrations, models


def forwards_year_to_period_start(apps, schema_editor):
    LeaveBalance = apps.get_model("leave_request", "LeaveBalance")
    rows = list(LeaveBalance.objects.all())
    for row in rows:
        row.period_start = date(int(row.year), 1, 1)
    if rows:
        LeaveBalance.objects.bulk_update(rows, ["period_start"])


def reverse_period_start_to_year(apps, schema_editor):
    LeaveBalance = apps.get_model("leave_request", "LeaveBalance")
    seen_keys = set()
    to_update = []
    to_delete_ids = []
    for row in LeaveBalance.objects.order_by("period_start", "id"):
        yr = row.period_start.year if row.period_start else 2026
        key = (row.user_id, row.leave_type_id, yr)
        if key in seen_keys:
            to_delete_ids.append(row.id)
        else:
            seen_keys.add(key)
            row.year = yr
            to_update.append(row)
    if to_delete_ids:
        LeaveBalance.objects.filter(id__in=to_delete_ids).delete()
    if to_update:
        LeaveBalance.objects.bulk_update(to_update, ["year"])


def reverse_populate_leave_year(apps, schema_editor):
    LeaveRequest = apps.get_model("leave_request", "LeaveRequest")
    rows = list(LeaveRequest.objects.all())
    for row in rows:
        row.leave_year = row.start_date.year if row.start_date else 2026
    if rows:
        LeaveRequest.objects.bulk_update(rows, ["leave_year"])


class Migration(migrations.Migration):

    dependencies = [
        ("leave_request", "0001_initial"),
    ]

    operations = [
        # 1. LeaveType monthly accrual & carry-over fields and constraints
        migrations.AddField(
            model_name="leavetype",
            name="monthly_allowance",
            field=models.DecimalField(decimal_places=1, default=Decimal("1.0"), max_digits=5),
        ),
        migrations.AddField(
            model_name="leavetype",
            name="carries_over",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="leavetype",
            name="carry_over_max_days",
            field=models.DecimalField(decimal_places=1, default=Decimal("0.0"), max_digits=5),
        ),
        migrations.AddConstraint(
            model_name="leavetype",
            constraint=models.CheckConstraint(
                condition=models.Q(("monthly_allowance__gte", Decimal("0.0"))),
                name="ck_leave_type_monthly_allowance_gte_zero",
            ),
        ),
        migrations.AddConstraint(
            model_name="leavetype",
            constraint=models.CheckConstraint(
                condition=models.Q(("carry_over_max_days__gte", Decimal("0.0"))),
                name="ck_leave_type_carry_over_max_gte_zero",
            ),
        ),
        # 2. LeaveBalance: add carried_in_days & nullable period_start, migrate year -> Jan 1, swap constraints
        migrations.AddField(
            model_name="leavebalance",
            name="carried_in_days",
            field=models.DecimalField(decimal_places=1, default=Decimal("0.0"), max_digits=5),
        ),
        migrations.AddField(
            model_name="leavebalance",
            name="period_start",
            field=models.DateField(db_index=True, null=True),
        ),
        migrations.AlterField(
            model_name="leavebalance",
            name="year",
            field=models.PositiveSmallIntegerField(db_index=True, null=True),
        ),
        migrations.RemoveConstraint(
            model_name="leavebalance",
            name="uq_leave_balance_user_type_year",
        ),
        migrations.RunPython(
            forwards_year_to_period_start,
            reverse_period_start_to_year,
        ),
        migrations.AlterField(
            model_name="leavebalance",
            name="period_start",
            field=models.DateField(db_index=True),
        ),
        migrations.RemoveField(
            model_name="leavebalance",
            name="year",
        ),
        migrations.AlterModelOptions(
            name="leavebalance",
            options={"ordering": ["-period_start", "leave_type__name"]},
        ),
        migrations.AddConstraint(
            model_name="leavebalance",
            constraint=models.UniqueConstraint(
                fields=("user", "leave_type", "period_start"),
                name="uq_leave_balance_user_type_period",
            ),
        ),
        migrations.AddConstraint(
            model_name="leavebalance",
            constraint=models.CheckConstraint(
                condition=models.Q(("carried_in_days__gte", Decimal("0.0"))),
                name="ck_leave_balance_carried_in_gte_zero",
            ),
        ),
        # 3. LeaveRequest: remove leave_year index and column (reversible)
        migrations.RemoveIndex(
            model_name="leaverequest",
            name="idx_lr_balance_lookup",
        ),
        migrations.AlterField(
            model_name="leaverequest",
            name="leave_year",
            field=models.PositiveSmallIntegerField(db_index=True, default=2026),
        ),
        migrations.RunPython(
            migrations.RunPython.noop,
            reverse_populate_leave_year,
        ),
        migrations.RemoveField(
            model_name="leaverequest",
            name="leave_year",
        ),
        # 4. Create LeaveRequestAllocation
        migrations.CreateModel(
            name="LeaveRequestAllocation",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("days", models.DecimalField(decimal_places=1, max_digits=5)),
                (
                    "leave_balance",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="allocations",
                        to="leave_request.leavebalance",
                    ),
                ),
                (
                    "leave_request",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="allocations",
                        to="leave_request.leaverequest",
                    ),
                ),
            ],
            options={
                "db_table": "leave_request_leave_request_allocation",
                "ordering": ["leave_balance__period_start"],
                "constraints": [
                    models.UniqueConstraint(
                        fields=("leave_request", "leave_balance"),
                        name="uq_leave_req_allocation_req_bal",
                    ),
                    models.CheckConstraint(
                        condition=models.Q(("days__gt", Decimal("0.0"))),
                        name="ck_leave_req_allocation_days_gt_zero",
                    ),
                ],
            },
        ),
    ]
