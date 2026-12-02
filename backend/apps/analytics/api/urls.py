from django.urls import path

from analytics.api.views import (
    DepartmentsAnalyticsView,
    LeaveAnalyticsView,
    MissingReportsAnalyticsView,
    OverviewAnalyticsView,
    ProjectsAnalyticsView,
    ReportsAnalyticsView,
)

urlpatterns = [
    path("analytics/overview", OverviewAnalyticsView.as_view(), name="analytics-overview"),
    path("analytics/leave", LeaveAnalyticsView.as_view(), name="analytics-leave"),
    path(
        "analytics/reports/missing",
        MissingReportsAnalyticsView.as_view(),
        name="analytics-reports-missing",
    ),
    path("analytics/reports", ReportsAnalyticsView.as_view(), name="analytics-reports"),
    path("analytics/projects", ProjectsAnalyticsView.as_view(), name="analytics-projects"),
    path("analytics/departments", DepartmentsAnalyticsView.as_view(), name="analytics-departments"),
]
