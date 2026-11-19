from django.contrib import admin

from core.models import AuditLog, PolicySetting


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("created_at", "action", "actor", "target_type", "target_id", "ip_address")
    list_filter = ("action", "target_type")
    search_fields = ("target_id", "reason", "actor__email")
    readonly_fields = (
        "id",
        "actor",
        "action",
        "target_type",
        "target_id",
        "before",
        "after",
        "reason",
        "ip_address",
        "created_at",
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(PolicySetting)
class PolicySettingAdmin(admin.ModelAdmin):
    list_display = ("key", "effective_from", "created_by", "updated_at")
    list_filter = ("key",)
    search_fields = ("key",)
