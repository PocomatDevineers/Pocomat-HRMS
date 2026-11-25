from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("notifications", "0002_remove_notification_ck_notifications_type_valid_and_more"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.RemoveConstraint(
            model_name="notification",
            name="ck_notifications_type_valid",
        ),
        migrations.AlterField(
            model_name="notification",
            name="type",
            field=models.CharField(
                choices=[
                    ("report_submitted", "Report Submitted"),
                    ("report_reviewed", "Report Reviewed"),
                    ("report_reminder", "Report Reminder"),
                    ("leave_requested", "Leave Requested"),
                    ("leave_decided", "Leave Decided"),
                    ("leave_cancelled", "Leave Cancelled"),
                    ("project_member_added", "Project Member Added"),
                    ("project_member_removed", "Project Member Removed"),
                    ("attendance_corrected", "Attendance Corrected"),
                ],
                db_index=True,
                max_length=40,
            ),
        ),
        migrations.AddConstraint(
            model_name="notification",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    (
                        "type__in",
                        [
                            "report_submitted",
                            "report_reviewed",
                            "report_reminder",
                            "leave_requested",
                            "leave_decided",
                            "leave_cancelled",
                            "project_member_added",
                            "project_member_removed",
                            "attendance_corrected",
                        ],
                    )
                ),
                name="ck_notifications_type_valid",
            ),
        ),
    ]
