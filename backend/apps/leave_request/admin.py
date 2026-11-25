from django.contrib import admin

from leave_request.models import (
    Holiday,
    LeaveBalance,
    LeaveDecision,
    LeaveDocument,
    LeaveRequest,
    LeaveRequestAllocation,
    LeaveType,
)


@admin.register(LeaveType)
class LeaveTypeAdmin(admin.ModelAdmin):
    list_display = (
        "code",
        "name",
        "monthly_allowance",
        "carries_over",
        "carry_over_max_days",
        "is_paid",
        "tracks_balance",
        "requires_approval",
        "is_active",
    )
    list_filter = ("carries_over", "is_paid", "tracks_balance", "requires_approval", "is_active")
    search_fields = ("code", "name")


@admin.register(LeaveBalance)
class LeaveBalanceAdmin(admin.ModelAdmin):
    list_display = (
        "user",
        "leave_type",
        "period_start",
        "carried_in_days",
        "allocated_days",
        "used_days",
    )
    list_filter = ("period_start", "leave_type")
    search_fields = ("user__email", "user__employee_id")


@admin.register(Holiday)
class HolidayAdmin(admin.ModelAdmin):
    list_display = ("date", "name")
    search_fields = ("name",)


@admin.register(LeaveRequest)
class LeaveRequestAdmin(admin.ModelAdmin):
    list_display = (
        "requester",
        "leave_type",
        "reason_category",
        "start_date",
        "end_date",
        "is_half_day",
        "days_count",
        "status",
    )
    list_filter = ("status", "reason_category", "leave_type")
    search_fields = ("requester__email", "requester__employee_id", "reason")


@admin.register(LeaveDocument)
class LeaveDocumentAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "leave_request",
        "uploaded_by",
        "content_type",
        "size_bytes",
        "created_at",
    )
    list_filter = ("content_type",)
    readonly_fields = (
        "id",
        "leave_request",
        "uploaded_by",
        "original_name",
        "content_type",
        "size_bytes",
        "sha256",
        "created_at",
        "updated_at",
    )
    exclude = ("file",)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(LeaveRequestAllocation)
class LeaveRequestAllocationAdmin(admin.ModelAdmin):
    list_display = ("leave_request", "leave_balance", "days")
    search_fields = ("leave_request__requester__email", "leave_request__requester__employee_id")


@admin.register(LeaveDecision)
class LeaveDecisionAdmin(admin.ModelAdmin):
    list_display = ("leave_request", "decider", "decision", "decided_at")
    list_filter = ("decision",)
    readonly_fields = ("id", "leave_request", "decider", "decision", "comment", "decided_at")

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
