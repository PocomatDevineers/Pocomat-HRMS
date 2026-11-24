from decimal import Decimal

from django.db.models import DecimalField, OuterRef, Prefetch, Subquery, Sum
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiExample, OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.api.permissions import PasswordChangeNotRequired
from accounts.models import User
from core.api import ErrorEnvelopeSerializer, IsAdminRole, get_client_ip
from leave_request.api.filters import (
    HolidayFilter,
    LeaveBalanceFilter,
    LeaveRequestFilter,
    LeaveTypeFilter,
)
from leave_request.api.serializers import (
    HolidayCreateRequestSerializer,
    HolidaySerializer,
    LeaveBalanceBulkAllocateRequestSerializer,
    LeaveBalanceBulkAllocateResponseSerializer,
    LeaveBalanceCreateRequestSerializer,
    LeaveBalanceSerializer,
    LeaveBalanceUpdateRequestSerializer,
    LeaveDecisionSerializer,
    LeaveRequestCancelRequestSerializer,
    LeaveRequestCreateRequestSerializer,
    LeaveRequestDecideRequestSerializer,
    LeaveRequestSerializer,
    LeaveTypeCreateRequestSerializer,
    LeaveTypeSerializer,
    LeaveTypeUpdateRequestSerializer,
)
from leave_request.models import (
    Holiday,
    LeaveBalance,
    LeaveDecision,
    LeaveRequest,
    LeaveRequestStatus,
    LeaveType,
)
from leave_request.services import (
    adjust_leave_balance,
    bulk_allocate_balances,
    cancel_leave_request,
    create_holiday,
    create_leave_balance,
    create_leave_type,
    decide_leave_request,
    delete_holiday,
    get_leave_year,
    get_team_leave_requests_queryset,
    get_visible_leave_requests_queryset,
    submit_leave_request,
    update_leave_type,
)
from organization.models import Department


def _optimized_leave_requests_queryset(base_qs):
    return base_qs.select_related(
        "requester",
        "requester__profile",
        "leave_type",
    ).prefetch_related(
        Prefetch(
            "decisions",
            queryset=LeaveDecision.objects.select_related("decider", "decider__profile").order_by(
                "-decided_at", "-created_at"
            ),
            to_attr="ordered_decisions",
        )
    )


def _optimized_leave_balances_queryset(base_qs):
    pending_subquery = (
        LeaveRequest.objects.filter(
            requester_id=OuterRef("user_id"),
            leave_type_id=OuterRef("leave_type_id"),
            leave_year=OuterRef("year"),
            status=LeaveRequestStatus.PENDING,
        )
        .values("requester_id")
        .annotate(total=Sum("days_count"))
        .values("total")[:1]
    )
    return base_qs.select_related(
        "user",
        "user__profile",
        "leave_type",
    ).annotate(
        pending_days_annotated=Coalesce(
            Subquery(pending_subquery, output_field=DecimalField(max_digits=5, decimal_places=1)),
            Decimal("0.0"),
        )
    )


class LeaveRequestListCreateView(generics.ListCreateAPIView):
    serializer_class = LeaveRequestSerializer
    filterset_class = LeaveRequestFilter
    ordering_fields = ["start_date", "end_date", "status", "days_count", "created_at"]
    ordering = ["-start_date", "-created_at"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return LeaveRequest.objects.none()
        return _optimized_leave_requests_queryset(
            LeaveRequest.objects.filter(requester=self.request.user)
        )

    @extend_schema(
        tags=["Leave"],
        summary="List current user's own leave requests",
        responses={
            200: LeaveRequestSerializer(many=True),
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
        tags=["Leave"],
        summary="Submit a new leave request",
        description=(
            "Creates and submits a leave request for the authenticated user.\n"
            "- Counts working days excluding `LEAVE_WEEKLY_OFF_DAYS` and `Holiday` dates\n"
            "- Rejects overlaps with pending/approved requests, cross-year requests, backdate violations, and zero-day ranges\n"
            "- Reserves balance atomically when `leave_type.tracks_balance=True`\n"
            "- Auto-approves for Admins/Managers when `LEAVE_SELF_APPROVAL_FOR_ADMINS_AND_MANAGERS=True`."
        ),
        request=LeaveRequestCreateRequestSerializer,
        responses={
            201: LeaveRequestSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Validation or balance error."
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Leave type not found."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Overlapping leave request."
            ),
        },
        examples=[
            OpenApiExample(
                "Submit Leave Request",
                value={
                    "leave_type_id": "11111111-1111-1111-1111-111111111111",
                    "start_date": "2026-11-24",
                    "end_date": "2026-11-25",
                    "is_half_day": False,
                    "reason": "Family event",
                },
                request_only=True,
            ),
        ],
    )
    def post(self, request, *args, **kwargs):
        serializer = LeaveRequestCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = dict(serializer.validated_data)
        leave_type = get_object_or_404(LeaveType, pk=validated.pop("leave_type_id"))

        req = submit_leave_request(
            actor=request.user,
            leave_type=leave_type,
            ip_address=get_client_ip(request),
            **validated,
        )
        req = _optimized_leave_requests_queryset(LeaveRequest.objects.filter(pk=req.pk)).get()
        return Response(LeaveRequestSerializer(req).data, status=status.HTTP_201_CREATED)


class LeaveRequestDetailView(generics.RetrieveAPIView):
    serializer_class = LeaveRequestSerializer
    lookup_field = "id"
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return LeaveRequest.objects.none()
        return _optimized_leave_requests_queryset(
            get_visible_leave_requests_queryset(self.request.user)
        )

    @extend_schema(
        tags=["Leave"],
        summary="Retrieve a leave request (scoped to requester, department manager, or Admin)",
        responses={
            200: LeaveRequestSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Not found or outside caller's scope."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


class LeaveRequestCancelView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Leave"],
        summary="Cancel or revert a leave request",
        description=(
            "Allows the requester to cancel a `pending` request at any time, or allows the requester or an Admin "
            "to revert an `approved` request within `LEAVE_REVERT_WINDOW_HOURS` (default 24h) whose `start_date` "
            "is still in the future (`business_today()`). Restores `used_days` and recomputes attendance when reverting approved leave."
        ),
        request=LeaveRequestCancelRequestSerializer,
        responses={
            200: LeaveRequestSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Not authorized to cancel/revert."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Leave request not found."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Cannot cancel request in current state or revert window closed.",
            ),
        },
    )
    def post(self, request, id):
        leave_request = get_object_or_404(
            get_visible_leave_requests_queryset(request.user),
            pk=id,
        )
        serializer = LeaveRequestCancelRequestSerializer(data=request.data or {})
        serializer.is_valid(raise_exception=True)
        cancelled = cancel_leave_request(
            actor=request.user,
            leave_request=leave_request,
            reason=serializer.validated_data.get("reason", ""),
            ip_address=get_client_ip(request),
        )
        cancelled = _optimized_leave_requests_queryset(
            LeaveRequest.objects.filter(pk=cancelled.pk)
        ).get()
        return Response(LeaveRequestSerializer(cancelled).data, status=status.HTTP_200_OK)


class LeaveRequestDecideView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Leave"],
        summary="Approve or reject a pending leave request (Admin only, never self)",
        request=LeaveRequestDecideRequestSerializer,
        responses={
            201: LeaveDecisionSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Not authorized to decide."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Leave request not found."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Already decided or insufficient balance.",
            ),
        },
        examples=[
            OpenApiExample(
                "Approve Leave Request",
                value={"decision": "approved", "comment": "Enjoy your time off."},
                request_only=True,
            ),
        ],
    )
    def post(self, request, id):
        leave_request = get_object_or_404(
            get_visible_leave_requests_queryset(request.user),
            pk=id,
        )
        serializer = LeaveRequestDecideRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        decision_obj = decide_leave_request(
            actor=request.user,
            leave_request=leave_request,
            decision=serializer.validated_data["decision"],
            comment=serializer.validated_data.get("comment", ""),
            ip_address=get_client_ip(request),
        )
        decision_obj = LeaveDecision.objects.select_related("decider", "decider__profile").get(
            pk=decision_obj.pk
        )
        return Response(LeaveDecisionSerializer(decision_obj).data, status=status.HTTP_201_CREATED)


class TeamLeaveRequestListView(generics.ListAPIView):
    serializer_class = LeaveRequestSerializer
    filterset_class = LeaveRequestFilter
    ordering_fields = ["start_date", "end_date", "status", "days_count", "created_at"]
    ordering = ["-start_date", "-created_at"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return LeaveRequest.objects.none()
        return _optimized_leave_requests_queryset(
            get_team_leave_requests_queryset(self.request.user)
        )

    @extend_schema(
        tags=["Leave"],
        summary="List team leave requests (Admin or Department Manager)",
        description=(
            "Returns leave requests from members of the caller's managed departments (Admins see all). "
            "Supports filtering by `status`, `user`, `department`, `date_from`, `date_to`, `leave_type`, `year`."
        ),
        responses={
            200: LeaveRequestSerializer(many=True),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Admin or department manager required.",
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


class MyLeaveBalancesListView(generics.ListAPIView):
    serializer_class = LeaveBalanceSerializer
    ordering_fields = ["year", "allocated_days", "used_days"]
    ordering = ["leave_type__name"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return LeaveBalance.objects.none()
        year_param = self.request.query_params.get("year")
        try:
            year = int(year_param) if year_param is not None else get_leave_year()
        except ValueError:
            year = get_leave_year()
        return _optimized_leave_balances_queryset(
            LeaveBalance.objects.filter(user=self.request.user, year=year)
        )

    @extend_schema(
        tags=["Leave"],
        summary="List current user's leave balances (defaults to current leave year)",
        responses={
            200: LeaveBalanceSerializer(many=True),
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


class LeaveTypeListCreateView(generics.ListCreateAPIView):
    serializer_class = LeaveTypeSerializer
    filterset_class = LeaveTypeFilter
    ordering_fields = ["name", "code", "is_active"]
    ordering = ["name"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), PasswordChangeNotRequired(), IsAdminRole()]
        return [IsAuthenticated(), PasswordChangeNotRequired()]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return LeaveType.objects.none()
        return LeaveType.objects.all()

    @extend_schema(tags=["Leave"], summary="List leave types")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Leave"],
        summary="Create a leave type (Admin only)",
        request=LeaveTypeCreateRequestSerializer,
        responses={
            201: LeaveTypeSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            409: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Duplicate code."),
        },
    )
    def post(self, request, *args, **kwargs):
        serializer = LeaveTypeCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        leave_type = create_leave_type(
            actor=request.user,
            ip_address=get_client_ip(request),
            **serializer.validated_data,
        )
        return Response(LeaveTypeSerializer(leave_type).data, status=status.HTTP_201_CREATED)


class LeaveTypeDetailUpdateView(generics.RetrieveUpdateAPIView):
    serializer_class = LeaveTypeSerializer
    http_method_names = ["get", "patch", "head", "options"]
    lookup_field = "id"

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [IsAuthenticated(), PasswordChangeNotRequired(), IsAdminRole()]
        return [IsAuthenticated(), PasswordChangeNotRequired()]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return LeaveType.objects.none()
        return LeaveType.objects.all()

    @extend_schema(tags=["Leave"], summary="Retrieve a leave type")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Leave"],
        summary="Update or soft-deactivate a leave type (Admin only)",
        request=LeaveTypeUpdateRequestSerializer,
        responses={
            200: LeaveTypeSerializer,
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Not found."),
            409: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Duplicate code."),
        },
    )
    def patch(self, request, *args, **kwargs):
        leave_type = self.get_object()
        serializer = LeaveTypeUpdateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_leave_type(
            actor=request.user,
            leave_type=leave_type,
            data=serializer.validated_data,
            ip_address=get_client_ip(request),
        )
        return Response(LeaveTypeSerializer(updated).data, status=status.HTTP_200_OK)


class LeaveBalanceListCreateView(generics.ListCreateAPIView):
    serializer_class = LeaveBalanceSerializer
    filterset_class = LeaveBalanceFilter
    ordering_fields = ["year", "allocated_days", "used_days"]
    ordering = ["-year", "user__employee_id"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return LeaveBalance.objects.none()
        return _optimized_leave_balances_queryset(LeaveBalance.objects.all())

    @extend_schema(tags=["Leave"], summary="List leave balances (Admin only)")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Leave"],
        summary="Create a leave balance allocation (Admin only)",
        request=LeaveBalanceCreateRequestSerializer,
        responses={
            201: LeaveBalanceSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Balance already exists."
            ),
        },
    )
    def post(self, request, *args, **kwargs):
        serializer = LeaveBalanceCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = dict(serializer.validated_data)
        target_user = get_object_or_404(User, pk=validated.pop("user_id"))
        leave_type = get_object_or_404(LeaveType, pk=validated.pop("leave_type_id"))

        balance = create_leave_balance(
            actor=request.user,
            user=target_user,
            leave_type=leave_type,
            ip_address=get_client_ip(request),
            **validated,
        )
        balance = _optimized_leave_balances_queryset(
            LeaveBalance.objects.filter(pk=balance.pk)
        ).get()
        return Response(LeaveBalanceSerializer(balance).data, status=status.HTTP_201_CREATED)


class LeaveBalanceDetailUpdateView(generics.RetrieveUpdateAPIView):
    serializer_class = LeaveBalanceSerializer
    http_method_names = ["get", "patch", "head", "options"]
    lookup_field = "id"
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return LeaveBalance.objects.none()
        return _optimized_leave_balances_queryset(LeaveBalance.objects.all())

    @extend_schema(tags=["Leave"], summary="Retrieve a leave balance (Admin only)")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Leave"],
        summary="Adjust a leave balance (Admin only, audited)",
        request=LeaveBalanceUpdateRequestSerializer,
        responses={
            200: LeaveBalanceSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Not found."),
        },
    )
    def patch(self, request, *args, **kwargs):
        balance = self.get_object()
        serializer = LeaveBalanceUpdateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = adjust_leave_balance(
            actor=request.user,
            balance=balance,
            allocated_days=serializer.validated_data.get("allocated_days"),
            used_days=serializer.validated_data.get("used_days"),
            reason=serializer.validated_data.get("reason", ""),
            ip_address=get_client_ip(request),
        )
        updated = _optimized_leave_balances_queryset(
            LeaveBalance.objects.filter(pk=updated.pk)
        ).get()
        return Response(LeaveBalanceSerializer(updated).data, status=status.HTTP_200_OK)


class LeaveBalanceBulkAllocateView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    @extend_schema(
        tags=["Leave"],
        summary="Bulk-allocate leave balances for a year and leave type (Admin only)",
        description=(
            "Creates missing `LeaveBalance` rows for all active users (optionally filtered by "
            "`role` and/or `department_id`), skipping users who already have a balance for that year. "
            "Records a `leave_balance.bulk_allocated` audit entry."
        ),
        request=LeaveBalanceBulkAllocateRequestSerializer,
        responses={
            201: LeaveBalanceBulkAllocateResponseSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Leave type or department not found."
            ),
        },
    )
    def post(self, request):
        serializer = LeaveBalanceBulkAllocateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = dict(serializer.validated_data)
        leave_type = get_object_or_404(LeaveType, pk=validated.pop("leave_type_id"))
        dept_id = validated.pop("department_id", None)
        department = get_object_or_404(Department, pk=dept_id) if dept_id else None

        result = bulk_allocate_balances(
            actor=request.user,
            leave_type=leave_type,
            department=department,
            ip_address=get_client_ip(request),
            **validated,
        )
        return Response(
            LeaveBalanceBulkAllocateResponseSerializer(result).data,
            status=status.HTTP_201_CREATED,
        )


class HolidayListCreateView(generics.ListCreateAPIView):
    serializer_class = HolidaySerializer
    filterset_class = HolidayFilter
    ordering_fields = ["date", "name"]
    ordering = ["date"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), PasswordChangeNotRequired(), IsAdminRole()]
        return [IsAuthenticated(), PasswordChangeNotRequired()]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Holiday.objects.none()
        return Holiday.objects.all()

    @extend_schema(tags=["Leave"], summary="List holidays")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Leave"],
        summary="Create a holiday (Admin only)",
        request=HolidayCreateRequestSerializer,
        responses={
            201: HolidaySerializer,
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Holiday already exists for date."
            ),
        },
    )
    def post(self, request, *args, **kwargs):
        serializer = HolidayCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        holiday = create_holiday(
            actor=request.user,
            holiday_date=serializer.validated_data["date"],
            name=serializer.validated_data["name"],
            ip_address=get_client_ip(request),
        )
        return Response(HolidaySerializer(holiday).data, status=status.HTTP_201_CREATED)


class HolidayDeleteView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    @extend_schema(
        tags=["Leave"],
        summary="Delete a holiday (Admin only)",
        responses={
            204: OpenApiResponse(description="Holiday deleted."),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Holiday not found."
            ),
        },
    )
    def delete(self, request, id):
        holiday = get_object_or_404(Holiday, pk=id)
        delete_holiday(actor=request.user, holiday=holiday, ip_address=get_client_ip(request))
        return Response(status=status.HTTP_204_NO_CONTENT)
