from django.urls import path

from projects.api.views import (
    MyProjectsListView,
    ProjectDetailUpdateView,
    ProjectListCreateView,
    ProjectMemberListCreateView,
    ProjectMemberRemoveView,
)

urlpatterns = [
    path("projects", ProjectListCreateView.as_view(), name="project-list-create"),
    path("projects/<uuid:id>", ProjectDetailUpdateView.as_view(), name="project-detail-update"),
    path(
        "projects/<uuid:id>/members",
        ProjectMemberListCreateView.as_view(),
        name="project-member-list-create",
    ),
    path(
        "projects/<uuid:id>/members/<uuid:user_id>",
        ProjectMemberRemoveView.as_view(),
        name="project-member-remove",
    ),
    path("me/projects", MyProjectsListView.as_view(), name="me-projects"),
]
