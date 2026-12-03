from django.db.models import Count, Exists, Max, OuterRef
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.api.permissions import PasswordChangeNotRequired
from accounts.models import User
from attendance.api.filters import (
    AttendanceCorrectionFilter,
    AttendanceDayFilter,
    DeviceFilter,
    DeviceUserMappingFilter,
)
from attendance.api.serializers import (
    AttendanceCorrectionCreateRequestSerializer,
    AttendanceCorrectionSerializer,
    AttendanceDaySerializer,
    DeviceCreateRequestSerializer,
    DeviceSerializer,
    DeviceUpdateRequestSerializer,
    DeviceUserMappingCreateRequestSerializer,
    DeviceUserMappingSerializer,
    DeviceUserMappingUpdateRequestSerializer,
    RecomputeRequestSerializer,
    RecomputeResponseSerializer,
    UnmappedPunchGroupSerializer,
)
from attendance.models import (
    AttendanceCorrection,
    AttendanceDay,
    Device,
    DeviceUserMapping,
    RawPunch,
)
from attendance.services import (
    create_correction,
    create_device,
    create_device_mapping,
    get_team_attendance_days_queryset,
    get_visible_attendance_days_queryset,
    get_visible_corrections_queryset,
    parse_attendance_date_range,
    recompute_attendance,
    update_device,
    update_device_mapping,
)
from core.api import ErrorEnvelopeSerializer, IsAdminRole, get_client_ip

DATE_FROM_PARAM = OpenApiParameter(
    name="date_from",
    type=OpenApiTypes.DATE,
    location=OpenApiParameter.QUERY,
    required=False,
    description="Start date (YYYY-MM-DD). Defaults to 1st of current month.",
)
DATE_TO_PARAM = OpenApiParameter(
    name="date_to",
    type=OpenApiTypes.DATE,
    location=OpenApiParameter.QUERY,
    required=False,
    description="End date (YYYY-MM-DD). Defaults to last day of current month; max 366 days.",
)


class MyAttendanceListView(generics.ListAPIView):
    serializer_class = AttendanceDaySerializer
    filterset_class = AttendanceDayFilter
    ordering_fields = ["date", "status", "worked_minutes"]
    ordering = ["-date"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return AttendanceDay.objects.none()
        date_from, date_to = parse_attendance_date_range(
            date_from=self.request.query_params.get("date_from"),
            date_to=self.request.query_params.get("date_to"),
        )
        return AttendanceDay.objects.filter(
            user=self.request.user,
            date__gte=date_from,
            date__lte=date_to,
        ).select_related("user", "user__profile")

    @extend_schema(
        tags=["Attendance"],
        summary="List current user's attendance days",
        parameters=[DATE_FROM_PARAM, DATE_TO_PARAM],
        responses={
            200: AttendanceDaySerializer(many=True),
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Invalid date range."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


class TeamAttendanceListView(generics.ListAPIView):
    serializer_class = AttendanceDaySerializer
    filterset_class = AttendanceDayFilter
    ordering_fields = ["date", "status", "worked_minutes", "user__employee_id"]
    ordering = ["-date", "user__employee_id"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return AttendanceDay.objects.none()
        date_from, date_to = parse_attendance_date_range(
            date_from=self.request.query_params.get("date_from"),
            date_to=self.request.query_params.get("date_to"),
        )
        base_qs = get_team_attendance_days_queryset(
            self.request.user,
            department_id=self.request.query_params.get("department_id"),
            user_id=self.request.query_params.get("user_id"),
        )
        return base_qs.filter(date__gte=date_from, date__lte=date_to).select_related(
            "user", "user__profile"
        )

    @extend_schema(
        tags=["Attendance"],
        summary="List team attendance days (Admin or Department Manager)",
        parameters=[
            DATE_FROM_PARAM,
            DATE_TO_PARAM,
            OpenApiParameter(
                "department_id", OpenApiTypes.UUID, OpenApiParameter.QUERY, required=False
            ),
            OpenApiParameter("user_id", OpenApiTypes.UUID, OpenApiParameter.QUERY, required=False),
        ],
        responses={
            200: AttendanceDaySerializer(many=True),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin or manager required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="User out of scope."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


class AttendanceDayDetailView(generics.RetrieveAPIView):
    serializer_class = AttendanceDaySerializer
    lookup_field = "id"
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return AttendanceDay.objects.none()
        return get_visible_attendance_days_queryset(self.request.user).select_related(
            "user", "user__profile"
        )

    @extend_schema(
        tags=["Attendance"],
        summary="Retrieve a single attendance day (scoped to caller)",
        responses={
            200: AttendanceDaySerializer,
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Not found or out of scope."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


class AttendanceCorrectionListCreateView(generics.ListCreateAPIView):
    serializer_class = AttendanceCorrectionSerializer
    filterset_class = AttendanceCorrectionFilter
    ordering_fields = ["date", "created_at"]
    ordering = ["-created_at"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), PasswordChangeNotRequired(), IsAdminRole()]
        return [IsAuthenticated(), PasswordChangeNotRequired()]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return AttendanceCorrection.objects.none()
        return get_visible_corrections_queryset(self.request.user).select_related(
            "user", "user__profile", "created_by", "created_by__profile"
        )

    @extend_schema(
        tags=["Attendance"],
        summary="List attendance corrections (scoped to caller)",
        responses={200: AttendanceCorrectionSerializer(many=True)},
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Attendance"],
        summary="Create an attendance correction (Admin only, never self, within correction window)",
        request=AttendanceCorrectionCreateRequestSerializer,
        responses={
            201: AttendanceCorrectionSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Admin role required or cannot correct own attendance.",
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Target user not found.",
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Attendance correction window closed.",
            ),
        },
    )
    def post(self, request, *args, **kwargs):
        serializer = AttendanceCorrectionCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data
        target_user = get_object_or_404(User, pk=validated["user_id"])

        correction, _ = create_correction(
            actor=request.user,
            target_user=target_user,
            target_date=validated["date"],
            reason=validated["reason"],
            corrected_first_in=validated.get("corrected_first_in"),
            corrected_last_out=validated.get("corrected_last_out"),
            status_override=validated.get("status_override"),
            ip_address=get_client_ip(request),
        )
        correction = AttendanceCorrection.objects.select_related(
            "user", "user__profile", "created_by", "created_by__profile"
        ).get(pk=correction.pk)
        return Response(
            AttendanceCorrectionSerializer(correction).data,
            status=status.HTTP_201_CREATED,
        )


class DeviceListCreateView(generics.ListCreateAPIView):
    serializer_class = DeviceSerializer
    filterset_class = DeviceFilter
    ordering_fields = ["name", "serial_number", "last_seen_at"]
    ordering = ["name"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Device.objects.none()
        return Device.objects.all()

    @extend_schema(tags=["Attendance"], summary="List attendance devices (Admin only)")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Attendance"],
        summary="Create an attendance device (Admin only)",
        request=DeviceCreateRequestSerializer,
        responses={
            201: DeviceSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Duplicate serial number."
            ),
        },
    )
    def post(self, request, *args, **kwargs):
        serializer = DeviceCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data
        device = create_device(
            actor=request.user,
            serial_number=validated["serial_number"],
            name=validated["name"],
            location=validated.get("location", ""),
            timezone_name=validated.get("timezone", "Asia/Kathmandu"),
            is_active=validated.get("is_active", True),
            ip_address=get_client_ip(request),
        )
        return Response(DeviceSerializer(device).data, status=status.HTTP_201_CREATED)


class DeviceUpdateView(generics.UpdateAPIView):
    serializer_class = DeviceSerializer
    http_method_names = ["patch", "head", "options"]
    lookup_field = "id"
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Device.objects.none()
        return Device.objects.all()

    @extend_schema(
        tags=["Attendance"],
        summary="Update an attendance device (Admin only)",
        request=DeviceUpdateRequestSerializer,
        responses={200: DeviceSerializer},
    )
    def patch(self, request, *args, **kwargs):
        device = self.get_object()
        serializer = DeviceUpdateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_device(
            actor=request.user,
            device=device,
            data=serializer.validated_data,
            ip_address=get_client_ip(request),
        )
        return Response(DeviceSerializer(updated).data, status=status.HTTP_200_OK)


class DeviceMappingListCreateView(generics.ListCreateAPIView):
    serializer_class = DeviceUserMappingSerializer
    filterset_class = DeviceUserMappingFilter
    ordering_fields = ["start_date", "end_date", "pin"]
    ordering = ["-start_date"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return DeviceUserMapping.objects.none()
        return DeviceUserMapping.objects.select_related("device", "user", "user__profile")

    @extend_schema(tags=["Attendance"], summary="List device-to-user PIN mappings (Admin only)")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Attendance"],
        summary="Create a device-to-user PIN mapping (Admin only)",
        request=DeviceUserMappingCreateRequestSerializer,
        responses={
            201: DeviceUserMappingSerializer,
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Active mapping conflict."
            ),
        },
    )
    def post(self, request, *args, **kwargs):
        serializer = DeviceUserMappingCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data
        device = get_object_or_404(Device, pk=validated["device_id"])
        target_user = get_object_or_404(User, pk=validated["user_id"])
        mapping = create_device_mapping(
            actor=request.user,
            device=device,
            pin=validated["pin"],
            user=target_user,
            start_date=validated.get("start_date"),
            end_date=validated.get("end_date"),
            ip_address=get_client_ip(request),
        )
        mapping = DeviceUserMapping.objects.select_related("device", "user", "user__profile").get(
            pk=mapping.pk
        )
        return Response(
            DeviceUserMappingSerializer(mapping).data,
            status=status.HTTP_201_CREATED,
        )


class DeviceMappingUpdateView(generics.UpdateAPIView):
    serializer_class = DeviceUserMappingSerializer
    http_method_names = ["patch", "head", "options"]
    lookup_field = "id"
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return DeviceUserMapping.objects.none()
        return DeviceUserMapping.objects.select_related("device", "user", "user__profile")

    @extend_schema(
        tags=["Attendance"],
        summary="Update or close a device-to-user PIN mapping (Admin only)",
        request=DeviceUserMappingUpdateRequestSerializer,
        responses={200: DeviceUserMappingSerializer},
    )
    def patch(self, request, *args, **kwargs):
        mapping = self.get_object()
        serializer = DeviceUserMappingUpdateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_device_mapping(
            actor=request.user,
            mapping=mapping,
            data=serializer.validated_data,
            ip_address=get_client_ip(request),
        )
        updated = DeviceUserMapping.objects.select_related("device", "user", "user__profile").get(
            pk=updated.pk
        )
        return Response(DeviceUserMappingSerializer(updated).data, status=status.HTTP_200_OK)


class UnmappedPunchesListView(generics.ListAPIView):
    serializer_class = UnmappedPunchGroupSerializer
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return RawPunch.objects.none()
        active_mapping_exists = DeviceUserMapping.objects.filter(
            device_id=OuterRef("device_id"),
            pin=OuterRef("pin"),
            end_date__isnull=True,
        )
        return (
            RawPunch.objects.annotate(_has_active_mapping=Exists(active_mapping_exists))
            .filter(_has_active_mapping=False)
            .order_by()
            .values("device_id", "device__serial_number", "device__name", "pin")
            .annotate(
                punch_count=Count("id"),
                last_seen_at=Max("punched_at"),
            )
            .order_by("-last_seen_at")
        )

    @extend_schema(
        tags=["Attendance"],
        summary="List unmapped raw punches grouped by device and PIN (Admin only)",
        responses={200: UnmappedPunchGroupSerializer(many=True)},
    )
    def get(self, request, *args, **kwargs):
        page = self.paginate_queryset(self.get_queryset())
        rows = [
            {
                "device_id": row["device_id"],
                "device_serial": row["device__serial_number"],
                "device_name": row["device__name"],
                "pin": row["pin"],
                "punch_count": row["punch_count"],
                "last_seen_at": row["last_seen_at"],
            }
            for row in page
        ]
        serializer = self.get_serializer(rows, many=True)
        return self.get_paginated_response(serializer.data)


class RecomputeAttendanceView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    @extend_schema(
        tags=["Attendance"],
        summary="Synchronously recompute attendance for a capped date range (Admin only)",
        request=RecomputeRequestSerializer,
        responses={
            200: RecomputeResponseSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Invalid or too-large date range."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(response=ErrorEnvelopeSerializer, description="User not found."),
        },
    )
    def post(self, request):
        serializer = RecomputeRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        date_from, date_to = parse_attendance_date_range(
            date_from=serializer.validated_data["date_from"],
            date_to=serializer.validated_data["date_to"],
        )
        user_id = serializer.validated_data.get("user_id")
        user_ids = None
        if user_id is not None:
            target = get_object_or_404(User, pk=user_id)
            user_ids = [target.id]

        counts = recompute_attendance(
            user_ids=user_ids,
            date_from=date_from,
            date_to=date_to,
        )
        payload = {"date_from": date_from, "date_to": date_to, **counts}
        return Response(RecomputeResponseSerializer(payload).data, status=status.HTTP_200_OK)
