from django.contrib import admin

from organization.models import Department, DepartmentMembership, EmployeeProfile


@admin.register(EmployeeProfile)
class EmployeeProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "first_name", "last_name", "designation", "join_date", "end_date")
    search_fields = ("first_name", "last_name", "user__email", "user__employee_id")


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "is_active", "archived_at")
    list_filter = ("is_active",)
    search_fields = ("code", "name")


@admin.register(DepartmentMembership)
class DepartmentMembershipAdmin(admin.ModelAdmin):
    list_display = ("user", "department", "is_manager", "start_date", "end_date")
    list_filter = ("is_manager", "department")
    search_fields = ("user__email", "user__employee_id", "department__code", "department__name")
