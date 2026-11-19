from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from accounts.models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ("employee_id",)
    list_display = (
        "employee_id",
        "email",
        "role",
        "is_active",
        "must_change_password",
        "is_staff",
    )
    list_filter = ("role", "is_active", "must_change_password", "is_staff")
    search_fields = ("email", "employee_id")
    readonly_fields = ("id", "last_login", "password_changed_at", "created_at", "updated_at")

    fieldsets = (
        (None, {"fields": ("id", "email", "employee_id", "password")}),
        ("HR Role & Status", {"fields": ("role", "is_active", "must_change_password")}),
        (
            "Technical Permissions",
            {"fields": ("is_staff", "is_superuser", "groups", "user_permissions")},
        ),
        (
            "Timestamps",
            {"fields": ("last_login", "password_changed_at", "created_at", "updated_at")},
        ),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "employee_id", "role", "password1", "password2"),
            },
        ),
    )
