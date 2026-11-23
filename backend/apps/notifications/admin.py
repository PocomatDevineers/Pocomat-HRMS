from django.contrib import admin

from notifications.models import Notification


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("created_at", "recipient", "type", "title", "is_read", "read_at")
    list_filter = ("type", "is_read")
    search_fields = ("recipient__email", "recipient__employee_id", "title", "message")
    readonly_fields = (
        "id",
        "recipient",
        "type",
        "title",
        "message",
        "related_object_type",
        "related_object_id",
        "is_read",
        "read_at",
        "created_at",
        "updated_at",
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
