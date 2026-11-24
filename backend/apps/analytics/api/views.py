from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.api.permissions import PasswordChangeNotRequired
from analytics.api.serializers import (
    DepartmentsAnalyticsResponseSerializer,
    LeaveAnalyticsResponseSerializer,
    MissingReportsAnalyticsResponseSerializer,
    OverviewAnalyticsResponseSerializer,
    ProjectsAnalyticsResponseSerializer,
    ReportsAnalyticsResponseSerializer,
)
from analytics.services import (
    get_departments_analytics,
    get_leave_analytics,
    get_missing_reports_analytics,
    get_overview_analytics,
    get_projects_analytics,
    get_reports_analytics,
)
from core.api import ErrorEnvelopeSerializer

DEPARTMENT_PARAM = OpenApiParameter(
    name="department_id",
    type=OpenApiTypes.UUID,
    location=OpenApiParameter.QUERY,
    required=False,
    description="Optional active department UUID. Managers may only pass departments they manage.",
)
DATE_FROM_PARAM = OpenApiParameter(
    name="date_from",
    type=OpenApiTypes.DATE,
    location=OpenApiParameter.QUERY,
    required=False,
    description="Range start (YYYY-MM-DD). Defaults to the 1st of the current month in Asia/Kathmandu.",
)
DATE_TO_PARAM = OpenApiParameter(
    name="date_to",
    type=OpenApiTypes.DATE,
    location=OpenApiParameter.QUERY,
    required=False,
    description="Range end (YYYY-MM-DD). Defaults to the last day of the current month; max span ANALYTICS_MAX_RANGE_DAYS.",
)


class OverviewAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Analytics"],
        summary="HRMS overview snapshot (Admin or Department Manager)",
        parameters=[DEPARTMENT_PARAM],
        responses={
            200: OverviewAnalyticsResponseSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Invalid department_id."
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Admin or department manager required.",
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Department not found."
            ),
        },
    )
    def get(self, request):
        data = get_overview_analytics(
            actor=request.user,
            department_id=request.query_params.get("department_id"),
        )
        return Response(OverviewAnalyticsResponseSerializer(data).data, status=status.HTTP_200_OK)


class LeaveAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Analytics"],
        summary="Leave analytics by type, month, pending count, and upcoming absences",
        parameters=[DEPARTMENT_PARAM, DATE_FROM_PARAM, DATE_TO_PARAM],
        responses={
            200: LeaveAnalyticsResponseSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Invalid parameters or range too large.",
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Admin or department manager required.",
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Department not found."
            ),
        },
    )
    def get(self, request):
        data = get_leave_analytics(
            actor=request.user,
            department_id=request.query_params.get("department_id"),
            date_from=request.query_params.get("date_from"),
            date_to=request.query_params.get("date_to"),
        )
        return Response(LeaveAnalyticsResponseSerializer(data).data, status=status.HTTP_200_OK)


class ReportsAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Analytics"],
        summary="Daily report submission rates, pending review count, and review turnaround",
        parameters=[DEPARTMENT_PARAM, DATE_FROM_PARAM, DATE_TO_PARAM],
        responses={
            200: ReportsAnalyticsResponseSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Invalid parameters or range too large.",
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Admin or department manager required.",
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Department not found."
            ),
        },
    )
    def get(self, request):
        data = get_reports_analytics(
            actor=request.user,
            department_id=request.query_params.get("department_id"),
            date_from=request.query_params.get("date_from"),
            date_to=request.query_params.get("date_to"),
        )
        return Response(ReportsAnalyticsResponseSerializer(data).data, status=status.HTTP_200_OK)


class ProjectsAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Analytics"],
        summary="Project counts by status, active member counts, and 14-day inactive projects",
        parameters=[DEPARTMENT_PARAM],
        responses={
            200: ProjectsAnalyticsResponseSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Invalid department_id."
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Admin or department manager required.",
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Department not found."
            ),
        },
    )
    def get(self, request):
        data = get_projects_analytics(
            actor=request.user,
            department_id=request.query_params.get("department_id"),
        )
        return Response(ProjectsAnalyticsResponseSerializer(data).data, status=status.HTTP_200_OK)


class DepartmentsAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Analytics"],
        summary="Per-department summary (headcount, leave days, report rate, pending leave)",
        parameters=[DEPARTMENT_PARAM, DATE_FROM_PARAM, DATE_TO_PARAM],
        responses={
            200: DepartmentsAnalyticsResponseSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Invalid parameters or range too large.",
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Admin or department manager required.",
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Department not found."
            ),
        },
    )
    def get(self, request):
        data = get_departments_analytics(
            actor=request.user,
            department_id=request.query_params.get("department_id"),
            date_from=request.query_params.get("date_from"),
            date_to=request.query_params.get("date_to"),
        )
        return Response(
            DepartmentsAnalyticsResponseSerializer(data).data, status=status.HTTP_200_OK
        )


class MissingReportsAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Analytics"],
        summary="Per-person missing daily reports in range (no report/leave/review text)",
        parameters=[DEPARTMENT_PARAM, DATE_FROM_PARAM, DATE_TO_PARAM],
        responses={
            200: MissingReportsAnalyticsResponseSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Invalid parameters or range too large.",
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Admin or department manager required.",
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Department not found."
            ),
        },
    )
    def get(self, request):
        data = get_missing_reports_analytics(
            actor=request.user,
            department_id=request.query_params.get("department_id"),
            date_from=request.query_params.get("date_from"),
            date_to=request.query_params.get("date_to"),
        )
        return Response(
            MissingReportsAnalyticsResponseSerializer(data).data, status=status.HTTP_200_OK
        )
