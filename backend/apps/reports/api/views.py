from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiExample, OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.api.permissions import PasswordChangeNotRequired
from core.api import ErrorEnvelopeSerializer, get_client_ip
from projects.models import Project
from reports.api.filters import DailyReportFilter
from reports.api.serializers import (
    DailyReportCreateRequestSerializer,
    DailyReportSerializer,
    DailyReportUpdateRequestSerializer,
    ReportReviewCreateRequestSerializer,
    ReportReviewSerializer,
)
from reports.models import DailyReport, ReportReview
from reports.services import (
    create_report,
    get_team_reports_queryset,
    get_visible_reports_queryset,
    review_report,
    submit_report,
    update_report,
)


def _optimized_reports_queryset(base_qs):
    return base_qs.select_related(
        "author",
        "author__profile",
        "project",
    ).prefetch_related(
        Prefetch(
            "reviews",
            queryset=ReportReview.objects.select_related("reviewer", "reviewer__profile").order_by(
                "-reviewed_at", "-created_at"
            ),
            to_attr="ordered_reviews",
        )
    )


class DailyReportListCreateView(generics.ListCreateAPIView):
    serializer_class = DailyReportSerializer
    filterset_class = DailyReportFilter
    ordering_fields = ["report_date", "status", "submitted_at", "created_at"]
    ordering = ["-report_date", "-created_at"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return DailyReport.objects.none()
        return _optimized_reports_queryset(get_visible_reports_queryset(self.request.user))

    @extend_schema(
        tags=["Reports"],
        summary="List daily reports scoped to caller",
        description=(
            "Returns a paginated list of daily reports scoped at the queryset level:\n"
            "- **Admin**: all reports\n"
            "- **Department manager**: own reports + reports of non-admin active members of managed departments\n"
            "- **Employee / Intern / Student**: own reports only"
        ),
        responses={
            200: DailyReportSerializer(many=True),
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
        tags=["Reports"],
        summary="Create a daily report",
        description=(
            "Creates a free-text daily report (draft or submitted) for the authenticated user.\n"
            "- Unique on `(author, report_date)`\n"
            "- Rejects future dates (`future_report_date`) using `Asia/Kathmandu` business date\n"
            "- Enforces backfill window (`REPORT_BACKFILL_WINDOW_DAYS`, default 7)\n"
            "- If `project_id` is supplied, author must be an active member of that project\n"
            "- Records a `report.submitted` audit entry if created directly as `submitted`."
        ),
        request=DailyReportCreateRequestSerializer,
        responses={
            201: DailyReportSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Validation or policy rule error."
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Project not found."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Report already exists for date."
            ),
        },
        examples=[
            OpenApiExample(
                "Create Daily Report",
                value={
                    "report_date": "2026-11-23",
                    "content": "Completed project membership API and unit tests.",
                    "status": "draft",
                },
                request_only=True,
            ),
        ],
    )
    def post(self, request, *args, **kwargs):
        serializer = DailyReportCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = dict(serializer.validated_data)
        project_id = validated.pop("project_id", None)
        project = get_object_or_404(Project, pk=project_id) if project_id else None

        report = create_report(
            actor=request.user,
            project=project,
            ip_address=get_client_ip(request),
            **validated,
        )
        report = _optimized_reports_queryset(DailyReport.objects.filter(pk=report.pk)).get()
        return Response(DailyReportSerializer(report).data, status=status.HTTP_201_CREATED)


class DailyReportDetailUpdateView(generics.RetrieveUpdateAPIView):
    serializer_class = DailyReportSerializer
    http_method_names = ["get", "patch", "head", "options"]
    lookup_field = "id"
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return DailyReport.objects.none()
        return _optimized_reports_queryset(get_visible_reports_queryset(self.request.user))

    @extend_schema(
        tags=["Reports"],
        summary="Retrieve a daily report (scoped to caller)",
        responses={
            200: DailyReportSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Report not found or not visible."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Reports"],
        summary="Edit a daily report (author only, before approval and within cutoff)",
        description=(
            "Allows the report author to update `content` and/or `project_id` while the latest "
            "review is not `approved` and `report_date` is within `REPORT_EDIT_CUTOFF_DAYS`."
        ),
        request=DailyReportUpdateRequestSerializer,
        responses={
            200: DailyReportSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Validation or cutoff exceeded."
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Only author may edit."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Report or project not found."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Report already approved."
            ),
        },
    )
    def patch(self, request, *args, **kwargs):
        report = self.get_object()
        serializer = DailyReportUpdateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = dict(serializer.validated_data)

        if "project_id" in validated:
            project_id = validated.pop("project_id")
            validated["project"] = (
                get_object_or_404(Project, pk=project_id) if project_id is not None else None
            )

        updated = update_report(
            actor=request.user,
            report=report,
            data=validated,
            ip_address=get_client_ip(request),
        )
        updated = _optimized_reports_queryset(DailyReport.objects.filter(pk=updated.pk)).get()
        return Response(DailyReportSerializer(updated).data, status=status.HTTP_200_OK)


class DailyReportSubmitView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Reports"],
        summary="Submit or resubmit a daily report (author only)",
        description=(
            "Submits a draft report or resubmits a report whose latest review was `needs_changes`, "
            "returning it to the reviewer queue (`review_status='pending'`). Records a `report.submitted` audit entry."
        ),
        request=None,
        responses={
            200: DailyReportSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Cutoff exceeded or invalid project."
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Only author may submit."
            ),
            404: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Report not found."),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Already submitted or approved."
            ),
        },
    )
    def post(self, request, id):
        report = get_object_or_404(
            _optimized_reports_queryset(get_visible_reports_queryset(request.user)),
            pk=id,
        )
        submitted = submit_report(
            actor=request.user,
            report=report,
            ip_address=get_client_ip(request),
        )
        submitted = _optimized_reports_queryset(DailyReport.objects.filter(pk=submitted.pk)).get()
        return Response(DailyReportSerializer(submitted).data, status=status.HTTP_200_OK)


class DailyReportReviewView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Reports"],
        summary="Review a submitted daily report (Admin or Department Manager)",
        description=(
            "Appends a historical `ReportReview` (`approved` or `needs_changes`) and records a "
            "`report.reviewed` audit entry.\n"
            "- Authors may never review their own report\n"
            "- Admin authors may only be reviewed by another Admin\n"
            "- Non-admin authors may be reviewed by any Admin or an active manager of any department the author belongs to."
        ),
        request=ReportReviewCreateRequestSerializer,
        responses={
            201: ReportReviewSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Report not submitted or invalid status.",
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Not authorized to review."
            ),
            404: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Report not found."),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Report already approved."
            ),
        },
        examples=[
            OpenApiExample(
                "Approve Report",
                value={"status": "approved", "comment": "Good progress."},
                request_only=True,
            ),
            OpenApiExample(
                "Request Changes",
                value={
                    "status": "needs_changes",
                    "comment": "Please link the project and add test details.",
                },
                request_only=True,
            ),
        ],
    )
    def post(self, request, id):
        report = get_object_or_404(
            _optimized_reports_queryset(get_visible_reports_queryset(request.user)),
            pk=id,
        )
        serializer = ReportReviewCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = review_report(
            actor=request.user,
            report=report,
            status=serializer.validated_data["status"],
            comment=serializer.validated_data.get("comment", ""),
            ip_address=get_client_ip(request),
        )
        review = ReportReview.objects.select_related("reviewer", "reviewer__profile").get(
            pk=review.pk
        )
        return Response(ReportReviewSerializer(review).data, status=status.HTTP_201_CREATED)


class TeamReportsListView(generics.ListAPIView):
    serializer_class = DailyReportSerializer
    filterset_class = DailyReportFilter
    ordering_fields = ["report_date", "status", "submitted_at", "created_at"]
    ordering = ["-report_date", "-created_at"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return DailyReport.objects.none()
        return _optimized_reports_queryset(get_team_reports_queryset(self.request.user))

    @extend_schema(
        tags=["Reports"],
        summary="List team daily reports (Admin or Department Manager)",
        description=(
            "Returns reports from people in the caller's managed departments (or all other users for Admins). "
            "Supports filtering by `date`/`report_date`, `date_from`, `date_to`, `person`/`author`, "
            "`project`, `status`, and `review_status` (`pending`, `approved`, `needs_changes`)."
        ),
        responses={
            200: DailyReportSerializer(many=True),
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


class MyReportsListView(generics.ListAPIView):
    serializer_class = DailyReportSerializer
    filterset_class = DailyReportFilter
    ordering_fields = ["report_date", "status", "submitted_at", "created_at"]
    ordering = ["-report_date", "-created_at"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return DailyReport.objects.none()
        return _optimized_reports_queryset(DailyReport.objects.filter(author=self.request.user))

    @extend_schema(
        tags=["Reports"],
        summary="List current user's own daily reports",
        responses={
            200: DailyReportSerializer(many=True),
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
