from django.urls import path

from reports.api.views import (
    DailyReportDetailUpdateView,
    DailyReportListCreateView,
    DailyReportReviewView,
    DailyReportSubmitView,
    MyReportsListView,
    TeamReportsListView,
)

urlpatterns = [
    path("reports/team", TeamReportsListView.as_view(), name="report-team-list"),
    path("reports", DailyReportListCreateView.as_view(), name="report-list-create"),
    path("reports/<uuid:id>", DailyReportDetailUpdateView.as_view(), name="report-detail-update"),
    path("reports/<uuid:id>/submit", DailyReportSubmitView.as_view(), name="report-submit"),
    path("reports/<uuid:id>/review", DailyReportReviewView.as_view(), name="report-review"),
    path("me/reports", MyReportsListView.as_view(), name="me-reports"),
]
