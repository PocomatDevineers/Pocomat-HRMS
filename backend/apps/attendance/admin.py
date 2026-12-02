from django.contrib import admin

from attendance.models import (
    AttendanceCorrection,
    AttendanceDay,
    Device,
    DeviceUserMapping,
    RawPunch,
)


@admin.register(Device)
class DeviceAdmin(admin.ModelAdmin):
    list_display = ("serial_number", "name", "location", "timezone", "is_active", "last_seen_at")
    list_filter = ("is_active", "timezone")
    search_fields = ("serial_number", "name", "location")


@admin.register(RawPunch)
class RawPunchAdmin(admin.ModelAdmin):
    list_display = ("device", "pin", "punched_at", "source", "received_at")
    list_filter = ("device", "source")
    search_fields = ("pin",)

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(DeviceUserMapping)
class DeviceUserMappingAdmin(admin.ModelAdmin):
    list_display = ("device", "pin", "user", "start_date", "end_date")
    list_filter = ("device",)
    search_fields = ("pin", "user__email", "user__employee_id")


@admin.register(AttendanceDay)
class AttendanceDayAdmin(admin.ModelAdmin):
    list_display = (
        "date",
        "user",
        "status",
        "first_in",
        "last_out",
        "worked_minutes",
        "is_corrected",
    )
    list_filter = ("status", "is_corrected")
    search_fields = ("user__email", "user__employee_id")


@admin.register(AttendanceCorrection)
class AttendanceCorrectionAdmin(admin.ModelAdmin):
    list_display = ("created_at", "user", "date", "status_override", "created_by")
    list_filter = ("status_override",)
    search_fields = ("user__email", "reason")

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
