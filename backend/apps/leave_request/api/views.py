from django.db.models import Count, Prefetch
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiExample, OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.parsers import FormParser, MultiPartParser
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
    LeaveDocumentSerializer,
    LeaveDocumentUploadRequestSerializer,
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
    LeaveRequestAllocation,
    LeaveType,
)
from leave_request.services import (
    adjust_leave_balance,
    annotate_balances_with_pending,
    bulk_allocate_balances,
    cancel_leave_request,
    create_holiday,
    create_leave_balance,
    create_leave_type,
    decide_leave_request,
    delete_holiday,
    delete_leave_document,
    ensure_user_monthly_balances_for_active_types,
    get_leave_document_for_download,
    get_team_leave_requests_queryset,
    get_visible_leave_requests_queryset,
    list_leave_documents,
    parse_month_param,
    submit_leave_request,
    update_leave_type,
    upload_leave_document,
)
from organization.models import Department


def _optimized_leave_requests_queryset(base_qs):
    return (
        base_qs.select_related(
            "requester",
            "requester__profile",
            "leave_type",
        )
        .annotate(
            documents_count_annotated=Count("documents", distinct=True),
        )
        .prefetch_related(
            Prefetch(
                "allocations",
                queryset=LeaveRequestAllocation.objects.select_related("leave_balance").order_by(
                    "leave_balance__period_start"
                ),
                to_attr="ordered_allocations",
            ),
            Prefetch(
                "decisions",
                queryset=LeaveDecision.objects.select_related(
                    "decider", "decider__profile"
                ).order_by("-decided_at", "-created_at"),
                to_attr="ordered_decisions",
            ),
        )
    )


def _optimized_leave_balances_queryset(base_qs):
    return annotate_balances_with_pending(
        base_qs.select_related(
            "user",
            "user__profile",
            "leave_type",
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
            "- Splits working days by calendar month, ensures monthly balances exist (with carry-over), "
            "locks touched balances in ascending `period_start` order, and verifies each month separately "
            "(no borrowing across months)\n"
            "- Creates frozen `LeaveRequestAllocation` rows per month touched\n"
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
                    "reason_category": "travel",
                    "reason": "Family event out of town",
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
        return Response(
            LeaveRequestSerializer(req, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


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
            "to revert an `approved` request within `LEAVE_REVERT_WINDOW_HOURS` (default 24h) when `start_date` "
            "is today or in the future (`>= business_today()`). Restores `used_days` from each frozen `LeaveRequestAllocation` "
            "and recomputes attendance when reverting approved leave."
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
        return Response(
            LeaveRequestSerializer(cancelled, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )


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


class LeaveDocumentListCreateView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]
    parser_classes = [MultiPartParser, FormParser]

    @extend_schema(
        tags=["Leave"],
        summary="List proof documents attached to a leave request (requester or Admin only)",
        description=(
            "Returns metadata (`id`, `original_name`, `content_type`, `size_bytes`, `created_at`) for "
            "proof documents attached to a leave request. Only the requester and Admins may access "
            "this endpoint; department managers and other users receive `404`."
        ),
        responses={
            200: LeaveDocumentSerializer(many=True),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Leave request not found or caller is not requester/Admin.",
            ),
        },
    )
    def get(self, request, id):
        leave_request = get_object_or_404(LeaveRequest, pk=id)
        docs = list_leave_documents(actor=request.user, leave_request=leave_request)
        return Response(LeaveDocumentSerializer(docs, many=True).data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Leave"],
        summary="Upload a proof document for a pending leave request (requester only, multipart field 'file')",
        description=(
            "Uploads a private proof document (`PDF`, `JPEG`, or `PNG`, verified by magic bytes, "
            "max `LEAVE_DOCUMENT_MAX_BYTES` = 5 MB, up to `LEAVE_DOCUMENT_MAX_PER_REQUEST` = 5 per request). "
            "Allowed only while the leave request is `pending` and within the category upload deadline "
            "(`LEAVE_TRAVEL_PROOF_WINDOW_DAYS`, default `0` = end of creation day in `Asia/Kathmandu`)."
        ),
        request=LeaveDocumentUploadRequestSerializer,
        responses={
            201: LeaveDocumentSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Invalid file type, empty file, file too large, or max documents reached.",
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Only the requester may upload."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Leave request not found or caller is not requester/Admin.",
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Leave request is not pending or proof upload deadline has passed.",
            ),
        },
    )
    def post(self, request, id):
        leave_request = get_object_or_404(LeaveRequest, pk=id)
        serializer = LeaveDocumentUploadRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        doc = upload_leave_document(
            actor=request.user,
            leave_request=leave_request,
            uploaded_file=serializer.validated_data["file"],
            ip_address=get_client_ip(request),
        )
        return Response(LeaveDocumentSerializer(doc).data, status=status.HTTP_201_CREATED)


class LeaveDocumentDeleteView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Leave"],
        summary="Delete a proof document from a pending leave request (requester only, within deadline)",
        responses={
            204: OpenApiResponse(description="Leave proof document deleted."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Only the requester may delete."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Leave request or document not found, or caller is not requester/Admin.",
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Leave request is no longer pending or upload/delete deadline has passed.",
            ),
        },
    )
    def delete(self, request, id, document_id):
        leave_request = get_object_or_404(LeaveRequest, pk=id)
        delete_leave_document(
            actor=request.user,
            leave_request=leave_request,
            document_id=document_id,
            ip_address=get_client_ip(request),
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class LeaveDocumentDownloadView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Leave"],
        summary="Download a proof document (requester or Admin only, audited)",
        description=(
            "Streams the private proof document with `Content-Disposition: attachment`, the detected "
            "`Content-Type`, and `X-Content-Type-Options: nosniff`. Writes a `leave_document.downloaded` "
            "audit entry. Department managers and non-owners receive `404`."
        ),
        responses={
            (200, "application/octet-stream"): OpenApiTypes.BINARY,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Leave request or document not found, or caller is not requester/Admin.",
            ),
        },
    )
    def get(self, request, id, document_id):
        leave_request = get_object_or_404(LeaveRequest, pk=id)
        doc = get_leave_document_for_download(
            actor=request.user,
            leave_request=leave_request,
            document_id=document_id,
            ip_address=get_client_ip(request),
        )
        file_handle = doc.file.open("rb")
        response = FileResponse(
            file_handle,
            as_attachment=True,
            filename=doc.original_name,
            content_type=doc.content_type,
        )
        response["X-Content-Type-Options"] = "nosniff"
        return response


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
            "Supports filtering by `status`, `user`, `department`, `date_from`, `date_to`, `leave_type`, `month`, `year`."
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
    ordering_fields = ["period_start", "allocated_days", "used_days"]
    ordering = ["leave_type__name"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return LeaveBalance.objects.none()
        month_param = self.request.query_params.get("month")
        target_month = parse_month_param(month_param, default_today=True)
        ensure_user_monthly_balances_for_active_types(self.request.user, target_month)
        return _optimized_leave_balances_queryset(
            LeaveBalance.objects.filter(
                user=self.request.user,
                period_start=target_month,
                leave_type__is_active=True,
            )
        )

    @extend_schema(
        tags=["Leave"],
        summary="List current user's monthly leave balances (defaults to current month)",
        parameters=[
            OpenApiParameter(
                name="month",
                type=OpenApiTypes.STR,
                location=OpenApiParameter.QUERY,
                required=False,
                description="Target month in YYYY-MM format (defaults to current business month).",
            ),
        ],
        responses={
            200: LeaveBalanceSerializer(many=True),
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Invalid month format."
            ),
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
    ordering_fields = ["period_start", "allocated_days", "used_days"]
    ordering = ["-period_start", "user__employee_id", "leave_type__name"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return LeaveBalance.objects.none()
        return _optimized_leave_balances_queryset(LeaveBalance.objects.all())

    @extend_schema(
        tags=["Leave"],
        summary="List monthly leave balances (Admin only)",
        parameters=[
            OpenApiParameter(
                name="month",
                type=OpenApiTypes.STR,
                location=OpenApiParameter.QUERY,
                required=False,
                description="Filter by month in YYYY-MM format.",
            ),
            OpenApiParameter(
                name="user_id",
                type=OpenApiTypes.UUID,
                location=OpenApiParameter.QUERY,
                required=False,
            ),
            OpenApiParameter(
                name="leave_type_id",
                type=OpenApiTypes.UUID,
                location=OpenApiParameter.QUERY,
                required=False,
            ),
        ],
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Leave"],
        summary="Create a monthly leave balance allocation (Admin only)",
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
        raw_month = validated.pop("month", None)
        raw_period_start = validated.pop("period_start", None)
        resolved_period = parse_month_param(
            raw_month if raw_month is not None else raw_period_start,
            default_today=False,
        )

        balance = create_leave_balance(
            actor=request.user,
            user=target_user,
            leave_type=leave_type,
            period_start=resolved_period,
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

    @extend_schema(tags=["Leave"], summary="Retrieve a monthly leave balance (Admin only)")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Leave"],
        summary="Adjust a monthly leave balance (Admin only, requires reason, audited)",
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
            carried_in_days=serializer.validated_data.get("carried_in_days"),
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
        summary="Accrue/allocate monthly leave balances (with carry-over) for a month (Admin only)",
        description=(
            "Runs chronological monthly accrual (including carry-over from previous months) for all "
            "active eligible users up to `month` (`YYYY-MM`), optionally filtered by `role`, "
            "`department_id`, and/or `leave_type_id`. Skips existing rows and records a "
            "`leave_balance.bulk_allocated` audit entry."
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
        lt_id = validated.pop("leave_type_id", None)
        leave_type = get_object_or_404(LeaveType, pk=lt_id) if lt_id else None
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
