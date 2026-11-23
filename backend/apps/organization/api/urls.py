from django.urls import path

from organization.api.views import (
    DepartmentArchiveView,
    DepartmentDetailUpdateView,
    DepartmentListCreateView,
    DepartmentMemberDetailView,
    DepartmentMemberListCreateView,
)

urlpatterns = [
    path("departments", DepartmentListCreateView.as_view(), name="department-list-create"),
    path(
        "departments/<uuid:id>",
        DepartmentDetailUpdateView.as_view(),
        name="department-detail-update",
    ),
    path(
        "departments/<uuid:id>/archive",
        DepartmentArchiveView.as_view(),
        name="department-archive",
    ),
    path(
        "departments/<uuid:id>/members",
        DepartmentMemberListCreateView.as_view(),
        name="department-member-list-create",
    ),
    path(
        "departments/<uuid:id>/members/<uuid:membership_id>",
        DepartmentMemberDetailView.as_view(),
        name="department-member-detail",
    ),
]
