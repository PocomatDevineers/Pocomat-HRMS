from django.urls import path

from core.api.views import AuditLogListView, SystemSettingsView

urlpatterns = [
    path("audit-logs", AuditLogListView.as_view(), name="audit-log-list"),
    path("settings", SystemSettingsView.as_view(), name="system-settings"),
]
