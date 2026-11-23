from django.contrib import admin

from reports.models import DailyReport, ReportReview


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
