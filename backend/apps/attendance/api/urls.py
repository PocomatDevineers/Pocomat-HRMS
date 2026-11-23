from django.urls import path

from attendance.api.views import (
    AttendanceCorrectionListCreateView,
    AttendanceDayDetailView,
    DeviceListCreateView,
    DeviceMappingListCreateView,
    DeviceMappingUpdateView,
    DeviceUpdateView,
    MyAttendanceListView,
    RecomputeAttendanceView,
    TeamAttendanceListView,
    UnmappedPunchesListView,
)

urlpatterns = [
    path("attendance/me", MyAttendanceListView.as_view(), name="attendance-me"),
    path("attendance/team", TeamAttendanceListView.as_view(), name="attendance-team"),
    path(
        "attendance/days/<uuid:id>", AttendanceDayDetailView.as_view(), name="attendance-day-detail"
    ),
    path(
        "attendance/corrections",
        AttendanceCorrectionListCreateView.as_view(),
        name="attendance-corrections",
    ),
    path("attendance/devices", DeviceListCreateView.as_view(), name="attendance-devices"),
    path(
        "attendance/devices/<uuid:id>",
        DeviceUpdateView.as_view(),
        name="attendance-device-update",
    ),
    path(
        "attendance/device-mappings",
        DeviceMappingListCreateView.as_view(),
        name="attendance-device-mappings",
    ),
    path(
        "attendance/device-mappings/<uuid:id>",
        DeviceMappingUpdateView.as_view(),
        name="attendance-device-mapping-update",
    ),
    path(
        "attendance/unmapped-punches",
        UnmappedPunchesListView.as_view(),
        name="attendance-unmapped-punches",
    ),
    path("attendance/recompute", RecomputeAttendanceView.as_view(), name="attendance-recompute"),
]
