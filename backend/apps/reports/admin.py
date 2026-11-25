from django.contrib import admin

from reports.models import DailyReport, ReportReminderLog, ReportReview


@admin.register(DailyReport)
class DailyReportAdmin(admin.ModelAdmin):
    list_display = ("author", "report_date", "project", "status", "submitted_at")
    list_filter = ("status", "report_date")
    search_fields = ("author__email", "author__employee_id", "content")


@admin.register(ReportReview)
class ReportReviewAdmin(admin.ModelAdmin):
    list_display = ("report", "reviewer", "status", "reviewed_at")
    list_filter = ("status",)
    search_fields = ("reviewer__email", "comment")


@admin.register(ReportReminderLog)
class ReportReminderLogAdmin(admin.ModelAdmin):
    list_display = (
        "user",
        "report_date",
        "notification_created",
        "email_sent_at",
        "email_error",
        "created_at",
    )
    list_filter = ("report_date", "notification_created")
    search_fields = ("user__email", "user__employee_id")
    readonly_fields = (
        "id",
        "user",
        "report_date",
        "notification_created",
        "email_sent_at",
        "email_error",
        "created_at",
        "updated_at",
    )
