from django.urls import path

from leave_request.api.views import (
    HolidayDeleteView,
    HolidayListCreateView,
    LeaveBalanceBulkAllocateView,
    LeaveBalanceDetailUpdateView,
    LeaveBalanceListCreateView,
    LeaveDocumentDeleteView,
    LeaveDocumentDownloadView,
    LeaveDocumentListCreateView,
    LeaveRequestCancelView,
    LeaveRequestDecideView,
    LeaveRequestDetailView,
    LeaveRequestListCreateView,
    LeaveTypeDetailUpdateView,
    LeaveTypeListCreateView,
    MyLeaveBalancesListView,
    TeamLeaveRequestListView,
)

urlpatterns = [
    path("leave-requests/team", TeamLeaveRequestListView.as_view(), name="leave-request-team"),
    path("leave-requests", LeaveRequestListCreateView.as_view(), name="leave-request-list-create"),
    path("leave-requests/<uuid:id>", LeaveRequestDetailView.as_view(), name="leave-request-detail"),
    path(
        "leave-requests/<uuid:id>/cancel",
        LeaveRequestCancelView.as_view(),
        name="leave-request-cancel",
    ),
    path(
        "leave-requests/<uuid:id>/decide",
        LeaveRequestDecideView.as_view(),
        name="leave-request-decide",
    ),
    path(
        "leave-requests/<uuid:id>/documents",
        LeaveDocumentListCreateView.as_view(),
        name="leave-document-list-create",
    ),
    path(
        "leave-requests/<uuid:id>/documents/<uuid:document_id>",
        LeaveDocumentDeleteView.as_view(),
        name="leave-document-delete",
    ),
    path(
        "leave-requests/<uuid:id>/documents/<uuid:document_id>/download",
        LeaveDocumentDownloadView.as_view(),
        name="leave-document-download",
    ),
    path("me/leave-balances", MyLeaveBalancesListView.as_view(), name="me-leave-balances"),
    path("leave-types", LeaveTypeListCreateView.as_view(), name="leave-type-list-create"),
    path(
        "leave-types/<uuid:id>",
        LeaveTypeDetailUpdateView.as_view(),
        name="leave-type-detail-update",
    ),
    path(
        "leave-balances/allocate",
        LeaveBalanceBulkAllocateView.as_view(),
        name="leave-balance-bulk-allocate",
    ),
    path("leave-balances", LeaveBalanceListCreateView.as_view(), name="leave-balance-list-create"),
    path(
        "leave-balances/<uuid:id>",
        LeaveBalanceDetailUpdateView.as_view(),
        name="leave-balance-detail-update",
    ),
    path("holidays", HolidayListCreateView.as_view(), name="holiday-list-create"),
    path("holidays/<uuid:id>", HolidayDeleteView.as_view(), name="holiday-delete"),
]
