from django.conf import settings
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from reports.models import DailyReport, ReportReview, ReportReviewStatus, ReportStatus
from reports.services import (
    compute_review_status,
    get_latest_review,
    get_report_edit_deadline,
    is_report_editable,
)


class ReportUserSummarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    email = serializers.EmailField()
    employee_id = serializers.CharField()
    role = serializers.CharField()
    first_name = serializers.SerializerMethodField()
    last_name = serializers.SerializerMethodField()

    def get_first_name(self, obj) -> str:
        profile = getattr(obj, "profile", None)
        return profile.first_name if profile else ""

    def get_last_name(self, obj) -> str:
        profile = getattr(obj, "profile", None)
        return profile.last_name if profile else ""


class ReportProjectSummarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    status = serializers.CharField()


class ReportReviewSerializer(serializers.ModelSerializer):
    report_id = serializers.UUIDField(read_only=True)
    reviewer = ReportUserSummarySerializer(read_only=True)

    class Meta:
        model = ReportReview
        fields = [
            "id",
            "report_id",
            "reviewer",
            "status",
            "comment",
            "reviewed_at",
            "created_at",
        ]
        read_only_fields = fields


class DailyReportSerializer(serializers.ModelSerializer):
    author = ReportUserSummarySerializer(read_only=True)
    project = ReportProjectSummarySerializer(read_only=True, allow_null=True)
    review_status = serializers.SerializerMethodField()
    review_mandatory = serializers.SerializerMethodField()
    is_editable = serializers.SerializerMethodField()
    edit_deadline_at = serializers.SerializerMethodField()
    latest_review = serializers.SerializerMethodField()
    reviews = serializers.SerializerMethodField()

    class Meta:
        model = DailyReport
        fields = [
            "id",
            "author",
            "report_date",
            "content",
            "project",
            "status",
            "submitted_at",
            "review_status",
            "review_mandatory",
            "is_editable",
            "edit_deadline_at",
            "latest_review",
            "reviews",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_review_status(self, obj: DailyReport) -> str | None:
        return compute_review_status(obj)

    def get_review_mandatory(self, obj: DailyReport) -> bool:
        return bool(getattr(settings, "REPORT_REVIEW_MANDATORY", True))

    def get_is_editable(self, obj: DailyReport) -> bool:
        return is_report_editable(obj)

    @extend_schema_field(OpenApiTypes.DATETIME)
    def get_edit_deadline_at(self, obj: DailyReport) -> str:
        return get_report_edit_deadline(obj).isoformat()

    def get_latest_review(self, obj: DailyReport) -> dict | None:
        latest = get_latest_review(obj)
        return ReportReviewSerializer(latest).data if latest else None

    def get_reviews(self, obj: DailyReport) -> list[dict]:
        reviews = getattr(obj, "ordered_reviews", None)
        if reviews is None:
            reviews = obj.reviews.select_related("reviewer", "reviewer__profile").order_by(
                "-reviewed_at", "-created_at"
            )
        return ReportReviewSerializer(reviews, many=True).data


class DailyReportCreateRequestSerializer(serializers.Serializer):
    report_date = serializers.DateField()
    content = serializers.CharField(help_text="Free-text daily work report.")
    project_id = serializers.UUIDField(required=False, allow_null=True)
    status = serializers.ChoiceField(
        choices=ReportStatus.choices,
        default=ReportStatus.DRAFT,
    )


class DailyReportUpdateRequestSerializer(serializers.Serializer):
    content = serializers.CharField(required=False)
    project_id = serializers.UUIDField(required=False, allow_null=True)


class ReportReviewCreateRequestSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=ReportReviewStatus.choices)
    comment = serializers.CharField(required=False, allow_blank=True, default="")
