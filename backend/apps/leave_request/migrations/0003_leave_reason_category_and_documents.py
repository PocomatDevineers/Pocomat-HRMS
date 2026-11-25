import uuid

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models

import leave_request.models.request


def backfill_reason_category_to_other(apps, schema_editor):
    LeaveRequest = apps.get_model("leave_request", "LeaveRequest")
    LeaveRequest.objects.filter(
        models.Q(reason_category="") | models.Q(reason_category__isnull=True)
    ).update(reason_category="other")


class Migration(migrations.Migration):

    dependencies = [
        ("leave_request", "0002_monthly_leave_balances"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name="leaverequest",
            name="reason_category",
            field=models.CharField(
                choices=[("sick", "Sick"), ("travel", "Travel"), ("other", "Other")],
                db_index=True,
                default="other",
                max_length=20,
            ),
        ),
        migrations.RunPython(
            backfill_reason_category_to_other,
            reverse_code=migrations.RunPython.noop,
        ),
        migrations.AddConstraint(
            model_name="leaverequest",
            constraint=models.CheckConstraint(
                condition=models.Q(("reason_category__in", ["sick", "travel", "other"])),
                name="ck_leave_request_reason_category_valid",
            ),
        ),
        migrations.CreateModel(
            name="LeaveDocument",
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
                (
                    "file",
                    models.FileField(
                        max_length=255,
                        storage=leave_request.models.request.LeaveDocumentsStorage(),
                        upload_to=leave_request.models.request.leave_document_upload_to,
                    ),
                ),
                ("original_name", models.CharField(max_length=255)),
                ("content_type", models.CharField(max_length=100)),
                ("size_bytes", models.PositiveIntegerField()),
                ("sha256", models.CharField(max_length=64)),
                (
                    "leave_request",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="documents",
                        to="leave_request.leaverequest",
                    ),
                ),
                (
                    "uploaded_by",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="uploaded_leave_documents",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "db_table": "leave_request_leave_document",
                "ordering": ["created_at"],
                "constraints": [
                    models.CheckConstraint(
                        condition=models.Q(("size_bytes__gt", 0)),
                        name="ck_leave_document_size_gt_zero",
                    ),
                    models.CheckConstraint(
                        condition=models.Q(
                            (
                                "content_type__in",
                                ["application/pdf", "image/jpeg", "image/png"],
                            )
                        ),
                        name="ck_leave_document_content_type_valid",
                    ),
                    models.CheckConstraint(
                        condition=models.Q(("sha256", ""), _negated=True),
                        name="ck_leave_document_sha256_non_empty",
                    ),
                ],
            },
        ),
    ]
