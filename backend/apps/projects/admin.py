from django.contrib import admin

from projects.models import Project, ProjectMember


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ("name", "status", "department", "start_date", "end_date", "created_by")
    list_filter = ("status", "department")
    search_fields = ("name", "description")


@admin.register(ProjectMember)
class ProjectMemberAdmin(admin.ModelAdmin):
    list_display = ("project", "user", "role_in_project", "joined_at", "left_at")
    list_filter = ("role_in_project",)
    search_fields = ("project__name", "user__email", "user__employee_id")
