from django.db.models import Count, Prefetch, Q
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiExample, OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.api.permissions import PasswordChangeNotRequired
from accounts.models import User
from core.api import ErrorEnvelopeSerializer, get_client_ip
from organization.api import IsDepartmentManagerOrAdmin
from organization.models import Department
from projects.api.filters import ProjectFilter, ProjectMemberFilter
from projects.api.serializers import (
    MyProjectSerializer,
    ProjectCreateRequestSerializer,
    ProjectMemberCreateRequestSerializer,
    ProjectMemberSerializer,
    ProjectSerializer,
    ProjectUpdateRequestSerializer,
)
from projects.models import Project, ProjectMember
from projects.services import (
    add_project_member,
    create_project,
    get_visible_projects_queryset,
    remove_project_member,
    update_project,
)


def _optimized_projects_queryset(base_qs):
    return base_qs.select_related(
        "department",
        "created_by",
        "created_by__profile",
    ).annotate(
        active_member_count_annotated=Count(
            "members",
            filter=Q(members__left_at__isnull=True),
            distinct=True,
        )
    )


class ProjectListCreateView(generics.ListCreateAPIView):
    serializer_class = ProjectSerializer
    filterset_class = ProjectFilter
    ordering_fields = ["name", "status", "start_date", "end_date", "created_at"]
    ordering = ["-created_at"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), PasswordChangeNotRequired(), IsDepartmentManagerOrAdmin()]
        return [IsAuthenticated(), PasswordChangeNotRequired()]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Project.objects.none()
        return _optimized_projects_queryset(get_visible_projects_queryset(self.request.user))

    @extend_schema(
        tags=["Projects"],
        summary="List projects scoped to caller",
        description=(
            "Returns a paginated list of projects scoped at the queryset level:\n"
            "- **Admin**: all projects\n"
            "- **Department manager**: projects in managed departments + active project memberships\n"
            "- **Employee / Intern / Student**: only projects where caller is an active member\n\n"
            "Supports filtering by `status`, `department`, and name search (`search`)."
        ),
        responses={
            200: ProjectSerializer(many=True),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Projects"],
        summary="Create a project (Admin or Department Manager)",
        description=(
            "Creates a new project. Admins may create any project (with or without a department). "
            "Department managers may create projects only for departments they manage.\n\n"
            "**Possible error codes:** `validation_error`, `permission_denied`, "
            "`department_archived`, `invalid_date_range`, `not_found`."
        ),
        request=ProjectCreateRequestSerializer,
        responses={
            201: ProjectSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Not authorized to create."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Department not found."
            ),
        },
        examples=[
            OpenApiExample(
                "Create Project",
                value={
                    "name": "HRMS Phase 2",
                    "description": "Projects and daily reporting modules",
                    "status": "active",
                    "start_date": "2026-11-23",
                },
                request_only=True,
            ),
        ],
    )
    def post(self, request, *args, **kwargs):
        serializer = ProjectCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = dict(serializer.validated_data)
        department_id = validated.pop("department_id", None)
        department = get_object_or_404(Department, pk=department_id) if department_id else None

        project = create_project(
            actor=request.user,
            department=department,
            ip_address=get_client_ip(request),
            **validated,
        )
        project = _optimized_projects_queryset(Project.objects.filter(pk=project.pk)).get()
        return Response(ProjectSerializer(project).data, status=status.HTTP_201_CREATED)


class ProjectDetailUpdateView(generics.RetrieveUpdateAPIView):
    serializer_class = ProjectSerializer
    http_method_names = ["get", "patch", "head", "options"]
    lookup_field = "id"
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Project.objects.none()
        return _optimized_projects_queryset(get_visible_projects_queryset(self.request.user))

    @extend_schema(
        tags=["Projects"],
        summary="Retrieve a project (scoped to caller)",
        responses={
            200: ProjectSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Project not found or not visible."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Projects"],
        summary="Update a project (Admin, Department Manager, or Project Lead)",
        description=(
            "Partially updates project details. Admins and managers of the project's department "
            "may also archive the project (`status='archived'`). Project leads may edit details "
            "but cannot archive or move the project to an unmanaged department."
        ),
        request=ProjectUpdateRequestSerializer,
        responses={
            200: ProjectSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Not authorized to edit."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Project or department not found."
            ),
        },
        examples=[
            OpenApiExample(
                "Update Project Status",
                value={"status": "active", "description": "Now in active development"},
                request_only=True,
            ),
        ],
    )
    def patch(self, request, *args, **kwargs):
        project = self.get_object()
        serializer = ProjectUpdateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = dict(serializer.validated_data)

        if "department_id" in validated:
            dept_id = validated.pop("department_id")
            validated["department"] = (
                get_object_or_404(Department, pk=dept_id) if dept_id is not None else None
            )

        updated = update_project(
            actor=request.user,
            project=project,
            data=validated,
            ip_address=get_client_ip(request),
        )
        updated = _optimized_projects_queryset(Project.objects.filter(pk=updated.pk)).get()
        return Response(ProjectSerializer(updated).data, status=status.HTTP_200_OK)


class ProjectMemberListCreateView(generics.ListCreateAPIView):
    serializer_class = ProjectMemberSerializer
    filterset_class = ProjectMemberFilter
    ordering_fields = ["joined_at", "left_at", "role_in_project"]
    ordering = ["-joined_at"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def _get_visible_project(self) -> Project:
        return get_object_or_404(
            get_visible_projects_queryset(self.request.user),
            pk=self.kwargs["id"],
        )

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return ProjectMember.objects.none()
        project = self._get_visible_project()
        return ProjectMember.objects.filter(project=project).select_related(
            "user",
            "user__profile",
            "project",
        )

    @extend_schema(
        tags=["Projects"],
        summary="List members of a visible project",
        responses={
            200: ProjectMemberSerializer(many=True),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Project not found or not visible."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Projects"],
        summary="Add a member to a project (Admin, Department Manager, or Project Lead)",
        description=(
            "Adds an active member (`lead` or `member`) to the project. Enforces a PostgreSQL "
            "partial unique constraint preventing duplicate active memberships."
        ),
        request=ProjectMemberCreateRequestSerializer,
        responses={
            201: ProjectMemberSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Not authorized to manage members."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Project or user not found."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="User already active in project."
            ),
        },
        examples=[
            OpenApiExample(
                "Add Project Member",
                value={
                    "user_id": "11111111-1111-1111-1111-111111111111",
                    "role_in_project": "member",
                },
                request_only=True,
            ),
        ],
    )
    def post(self, request, *args, **kwargs):
        project = self._get_visible_project()
        serializer = ProjectMemberCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target_user = get_object_or_404(User, pk=serializer.validated_data["user_id"])

        membership = add_project_member(
            actor=request.user,
            project=project,
            user=target_user,
            role_in_project=serializer.validated_data["role_in_project"],
            ip_address=get_client_ip(request),
        )
        membership = ProjectMember.objects.select_related("user", "user__profile", "project").get(
            pk=membership.pk
        )
        return Response(
            ProjectMemberSerializer(membership).data,
            status=status.HTTP_201_CREATED,
        )


class ProjectMemberRemoveView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Projects"],
        summary="Soft-remove a member from a project (sets left_at)",
        description=(
            "Sets `left_at` on the user's active membership in the project; never hard-deletes. "
            "Allowed for Admins, managers of the project's department, and project leads."
        ),
        responses={
            200: ProjectMemberSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Not authorized to manage members."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Project, user, or active membership not found.",
            ),
        },
    )
    def delete(self, request, id, user_id):
        project = get_object_or_404(get_visible_projects_queryset(request.user), pk=id)
        target_user = get_object_or_404(User, pk=user_id)
        removed = remove_project_member(
            actor=request.user,
            project=project,
            user=target_user,
            ip_address=get_client_ip(request),
        )
        removed = ProjectMember.objects.select_related("user", "user__profile", "project").get(
            pk=removed.pk
        )
        return Response(ProjectMemberSerializer(removed).data, status=status.HTTP_200_OK)


class MyProjectsListView(generics.ListAPIView):
    serializer_class = MyProjectSerializer
    filterset_class = ProjectFilter
    ordering_fields = ["name", "status", "start_date", "created_at"]
    ordering = ["-created_at"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Project.objects.none()
        user = self.request.user
        base_qs = Project.objects.filter(
            members__user=user,
            members__left_at__isnull=True,
        ).distinct()
        return _optimized_projects_queryset(base_qs).prefetch_related(
            Prefetch(
                "members",
                queryset=ProjectMember.objects.filter(user=user, left_at__isnull=True),
                to_attr="my_active_memberships",
            )
        )

    @extend_schema(
        tags=["Projects"],
        summary="List projects where current user is an active member",
        responses={
            200: MyProjectSerializer(many=True),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)
