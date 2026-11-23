import django_filters
from django.db.models import OuterRef, Q, Subquery

from reports.models import DailyReport, ReportReview, ReportReviewStatus, ReportStatus


class DailyReportFilter(django_filters.FilterSet):
    date = django_filters.DateFilter(field_name="report_date")
    report_date = django_filters.DateFilter(field_name="report_date")
    date_from = django_filters.DateFilter(field_name="report_date", lookup_expr="gte")
    date_to = django_filters.DateFilter(field_name="report_date", lookup_expr="lte")
    person = django_filters.UUIDFilter(field_name="author_id")
    author = django_filters.UUIDFilter(field_name="author_id")
    project = django_filters.UUIDFilter(field_name="project_id")
    status = django_filters.ChoiceFilter(choices=ReportStatus.choices)
    review_status = django_filters.ChoiceFilter(
        choices=[
            ("pending", "Pending"),
            *ReportReviewStatus.choices,
        ],
        method="filter_review_status",
    )

    class Meta:
        model = DailyReport
        fields = [
            "date",
            "report_date",
            "date_from",
            "date_to",
            "person",
            "author",
            "project",
            "status",
            "review_status",
        ]

    def filter_review_status(self, queryset, name, value):
        latest_reviews = ReportReview.objects.filter(report_id=OuterRef("pk")).order_by(
            "-reviewed_at", "-created_at"
        )
        qs = queryset.annotate(
            _latest_review_status=Subquery(latest_reviews.values("status")[:1]),
            _latest_reviewed_at=Subquery(latest_reviews.values("reviewed_at")[:1]),
        )
        if value == "pending":
            return qs.filter(status=ReportStatus.SUBMITTED).filter(
                Q(_latest_review_status__isnull=True)
                | Q(submitted_at__gt=Subquery(latest_reviews.values("reviewed_at")[:1]))
            )
        if value == ReportReviewStatus.APPROVED:
            return qs.filter(_latest_review_status=ReportReviewStatus.APPROVED)
        if value == ReportReviewStatus.NEEDS_CHANGES:
            return qs.filter(_latest_review_status=ReportReviewStatus.NEEDS_CHANGES).exclude(
                status=ReportStatus.SUBMITTED,
                submitted_at__gt=Subquery(latest_reviews.values("reviewed_at")[:1]),
            )
        return queryset
