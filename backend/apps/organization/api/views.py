from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiExample, OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.api.permissions import PasswordChangeNotRequired
from accounts.models import User, UserRole
from core.api import ErrorEnvelopeSerializer, IsAdminRole, PermissionDeniedAppError, get_client_ip
from organization.api.filters import DepartmentFilter, DepartmentMembershipFilter
from organization.api.serializers import (
    DepartmentArchiveRequestSerializer,
    DepartmentCreateRequestSerializer,
    DepartmentMembershipSerializer,
    DepartmentSerializer,
    DepartmentUpdateRequestSerializer,
    MembershipCloseRequestSerializer,
    MembershipCreateRequestSerializer,
    MembershipUpdateRequestSerializer,
)
from organization.models import Department, DepartmentMembership
from organization.services import (
    add_member,
    archive_department,
    close_membership,
    create_department,
    get_managed_department_ids,
    update_department,
    update_membership,
)


class DepartmentListCreateView(generics.ListCreateAPIView):
    serializer_class = DepartmentSerializer
    filterset_class = DepartmentFilter
    ordering_fields = ["name", "code", "is_active", "created_at"]
    ordering = ["name"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), PasswordChangeNotRequired(), IsAdminRole()]
        return [IsAuthenticated(), PasswordChangeNotRequired()]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Department.objects.none()
        queryset = Department.objects.annotate(
            active_member_count_annotated=Count(
                "memberships",
                filter=Q(memberships__end_date__isnull=True),
            )
        )
        if self.request.user.role != UserRole.ADMIN:
            queryset = queryset.filter(is_active=True)
        return queryset.order_by("name")

    @extend_schema(
        tags=["Departments"],
        summary="List departments",
        description=(
            "Returns a paginated list of departments. Admins see both active and archived "
            "departments; non-admins see active departments.\n\n"
            "**Auth:** Bearer JWT required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`."
        ),
        responses={
            200: DepartmentSerializer(many=True),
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
        tags=["Departments"],
        summary="Create a department (Admin only)",
        description=(
            "Creates a new active department with unique `name` and `code` (case-insensitive).\n\n"
            "**Auth:** Admin role required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `permission_denied`, `validation_error`, "
            "`department_name_exists`, `department_code_exists`."
        ),
        request=DepartmentCreateRequestSerializer,
        responses={
            201: DepartmentSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Duplicate name or code."
            ),
        },
        examples=[
            OpenApiExample(
                "Create Engineering Department",
                value={
                    "name": "Engineering",
                    "code": "ENG",
                    "description": "Software engineering and platform teams",
                },
                request_only=True,
            ),
        ],
    )
    def post(self, request, *args, **kwargs):
        serializer = DepartmentCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        department = create_department(
            actor=request.user,
            ip_address=get_client_ip(request),
            **serializer.validated_data,
        )
        return Response(DepartmentSerializer(department).data, status=status.HTTP_201_CREATED)


class DepartmentDetailUpdateView(generics.RetrieveUpdateAPIView):
    serializer_class = DepartmentSerializer
    http_method_names = ["get", "patch", "head", "options"]
    lookup_field = "id"

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [IsAuthenticated(), PasswordChangeNotRequired(), IsAdminRole()]
        return [IsAuthenticated(), PasswordChangeNotRequired()]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Department.objects.none()
        queryset = Department.objects.annotate(
            active_member_count_annotated=Count(
                "memberships",
                filter=Q(memberships__end_date__isnull=True),
            )
        )
        if self.request.user.role != UserRole.ADMIN:
            queryset = queryset.filter(is_active=True)
        return queryset

    @extend_schema(
        tags=["Departments"],
        summary="Retrieve a department",
        description=(
            "Returns details of a department.\n\n"
            "**Auth:** Bearer JWT required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `not_found`."
        ),
        responses={
            200: DepartmentSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Department not found."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Departments"],
        summary="Update a department (Admin only)",
        description=(
            "Partially updates department `name`, `code`, or `description`.\n\n"
            "**Auth:** Admin role required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `permission_denied`, `validation_error`, "
            "`not_found`, `department_name_exists`, `department_code_exists`."
        ),
        request=DepartmentUpdateRequestSerializer,
        responses={
            200: DepartmentSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Department not found."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Duplicate name or code."
            ),
        },
        examples=[
            OpenApiExample(
                "Update Description",
                value={"description": "Core engineering and infrastructure"},
                request_only=True,
            ),
        ],
    )
    def patch(self, request, *args, **kwargs):
        department = self.get_object()
        serializer = DepartmentUpdateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_department(
            actor=request.user,
            department=department,
            data=serializer.validated_data,
            ip_address=get_client_ip(request),
        )
        return Response(DepartmentSerializer(updated).data, status=status.HTTP_200_OK)


class DepartmentArchiveView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    @extend_schema(
        tags=["Departments"],
        summary="Archive a department (Admin only)",
        description=(
            "Soft-archives a department by setting `is_active=false` and `archived_at`. "
            "Departments are never hard-deleted. Records a `department.archived` audit log.\n\n"
            "**Auth:** Admin role required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `permission_denied`, `not_found`."
        ),
        request=DepartmentArchiveRequestSerializer,
        responses={
            200: DepartmentSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Department not found."
            ),
        },
        examples=[
            OpenApiExample(
                "Archive Department",
                value={"reason": "Merged into Engineering"},
                request_only=True,
            ),
        ],
    )
    def post(self, request, id):
        department = get_object_or_404(Department, pk=id)
        serializer = DepartmentArchiveRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        archived = archive_department(
            actor=request.user,
            department=department,
            reason=serializer.validated_data.get("reason", ""),
            ip_address=get_client_ip(request),
        )
        return Response(DepartmentSerializer(archived).data, status=status.HTTP_200_OK)


class DepartmentMemberListCreateView(generics.ListCreateAPIView):
    serializer_class = DepartmentMembershipSerializer
    filterset_class = DepartmentMembershipFilter
    ordering_fields = ["start_date", "end_date", "is_manager", "created_at"]
    ordering = ["-start_date"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), PasswordChangeNotRequired(), IsAdminRole()]
        return [IsAuthenticated(), PasswordChangeNotRequired()]

    def _get_department(self) -> Department:
        return get_object_or_404(Department, pk=self.kwargs["id"])

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return DepartmentMembership.objects.none()
        department = self._get_department()
        base_qs = DepartmentMembership.objects.filter(department=department).select_related(
            "user", "user__profile", "department"
        )
        user = self.request.user
        if user.role == UserRole.ADMIN:
            return base_qs
        if get_managed_department_ids(user).filter(department_id=department.id).exists():
            return base_qs
        own_qs = base_qs.filter(user=user)
        if not own_qs.exists():
            raise PermissionDeniedAppError(
                "You do not have permission to view members of this department.",
                code="permission_denied",
            )
        return own_qs

    @extend_schema(
        tags=["Memberships"],
        summary="List department memberships (scoped to caller)",
        description=(
            "Lists memberships for a department, scoped at the queryset level:\n"
            "- **Admin**: all memberships\n"
            "- **Manager of this department**: all memberships of this department\n"
            "- **Other users**: own membership only\n\n"
            "**Auth:** Bearer JWT required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `not_found`."
        ),
        responses={
            200: DepartmentMembershipSerializer(many=True),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Department not found."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Memberships"],
        summary="Add a user to a department (Admin only)",
        description=(
            "Creates an open `DepartmentMembership` for the user in this department. "
            "Enforces a PostgreSQL partial unique constraint preventing duplicate open "
            "memberships for the same `(user, department)`. Records a `membership.created` audit log.\n\n"
            "**Auth:** Admin role required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `permission_denied`, `validation_error`, "
            "`department_archived`, `membership_already_open`, `not_found`."
        ),
        request=MembershipCreateRequestSerializer,
        responses={
            201: DepartmentMembershipSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Validation error or archived department.",
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Department or user not found."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Open membership already exists."
            ),
        },
        examples=[
            OpenApiExample(
                "Add Manager to Department",
                value={
                    "user_id": "11111111-1111-1111-1111-111111111111",
                    "is_manager": True,
                    "start_date": "2026-11-19",
                    "reason": "Appointed Engineering Manager",
                },
                request_only=True,
            ),
        ],
    )
    def post(self, request, *args, **kwargs):
        department = self._get_department()
        serializer = MembershipCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target_user = get_object_or_404(User, pk=serializer.validated_data["user_id"])
        membership = add_member(
            actor=request.user,
            department=department,
            user=target_user,
            is_manager=serializer.validated_data.get("is_manager", False),
            start_date=serializer.validated_data.get("start_date"),
            reason=serializer.validated_data.get("reason", ""),
            ip_address=get_client_ip(request),
        )
        membership = DepartmentMembership.objects.select_related(
            "user", "user__profile", "department"
        ).get(pk=membership.pk)
        return Response(
            DepartmentMembershipSerializer(membership).data,
            status=status.HTTP_201_CREATED,
        )


class DepartmentMemberDetailView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    def _get_membership(self, id, membership_id) -> DepartmentMembership:
        return get_object_or_404(
            DepartmentMembership.objects.select_related("user", "user__profile", "department"),
            pk=membership_id,
            department_id=id,
        )

    @extend_schema(
        tags=["Memberships"],
        summary="Update a department membership / manager flag (Admin only)",
        description=(
            "Updates `is_manager`, `start_date`, or `end_date` on a membership and records "
            "an audit log (`membership.manager_changed` or `membership.updated`).\n\n"
            "**Auth:** Admin role required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `permission_denied`, `validation_error`, "
            "`invalid_date_range`, `membership_already_open`, `not_found`."
        ),
        request=MembershipUpdateRequestSerializer,
        responses={
            200: DepartmentMembershipSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Membership not found."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Conflict with open membership."
            ),
        },
        examples=[
            OpenApiExample(
                "Promote Member to Manager",
                value={"is_manager": True, "reason": "Promoted to team lead"},
                request_only=True,
            ),
        ],
    )
    def patch(self, request, id, membership_id):
        membership = self._get_membership(id, membership_id)
        serializer = MembershipUpdateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data
        updated = update_membership(
            actor=request.user,
            membership=membership,
            is_manager=validated.get("is_manager"),
            start_date=validated.get("start_date"),
            end_date=validated.get("end_date"),
            end_date_provided="end_date" in validated,
            reason=validated.get("reason", ""),
            ip_address=get_client_ip(request),
        )
        return Response(DepartmentMembershipSerializer(updated).data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Memberships"],
        summary="Close a department membership (Admin only)",
        description=(
            "Closes an open membership by setting `end_date` (defaults to today in `Asia/Kathmandu`). "
            "Never hard-deletes the row. Records a `membership.closed` audit log.\n\n"
            "**Auth:** Admin role required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `permission_denied`, `membership_already_closed`, `not_found`."
        ),
        request=MembershipCloseRequestSerializer,
        responses={
            200: DepartmentMembershipSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Membership not found."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Membership already closed."
            ),
        },
        examples=[
            OpenApiExample(
                "Close Membership",
                value={"end_date": "2026-11-19", "reason": "Transferred to Product"},
                request_only=True,
            ),
        ],
    )
    def delete(self, request, id, membership_id):
        membership = self._get_membership(id, membership_id)
        serializer = MembershipCloseRequestSerializer(data=request.data or {})
        serializer.is_valid(raise_exception=True)
        closed = close_membership(
            actor=request.user,
            membership=membership,
            end_date=serializer.validated_data.get("end_date"),
            reason=serializer.validated_data.get("reason", ""),
            ip_address=get_client_ip(request),
        )
        return Response(DepartmentMembershipSerializer(closed).data, status=status.HTTP_200_OK)
