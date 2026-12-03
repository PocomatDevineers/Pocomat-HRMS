from django.urls import path

from core.api.views import AuditLogListView, PolicyView, SystemSettingsView

urlpatterns = [
    path("audit-logs", AuditLogListView.as_view(), name="audit-log-list"),
    path("policy", PolicyView.as_view(), name="policy"),
    path("settings", SystemSettingsView.as_view(), name="system-settings"),
]
