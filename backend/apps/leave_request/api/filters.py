from calendar import monthrange
from datetime import date

import django_filters

from leave_request.models import Holiday, LeaveBalance, LeaveRequest, LeaveRequestStatus, LeaveType
from leave_request.services import parse_month_param


class LeaveRequestFilter(django_filters.FilterSet):
    status = django_filters.ChoiceFilter(choices=LeaveRequestStatus.choices)
    user = django_filters.UUIDFilter(field_name="requester_id")
    leave_type = django_filters.UUIDFilter(field_name="leave_type_id")
    department = django_filters.UUIDFilter(method="filter_department")
    date_from = django_filters.DateFilter(field_name="end_date", lookup_expr="gte")
    date_to = django_filters.DateFilter(field_name="start_date", lookup_expr="lte")
    month = django_filters.CharFilter(method="filter_month")
    year = django_filters.NumberFilter(field_name="start_date__year")

    class Meta:
        model = LeaveRequest
        fields = [
            "status",
            "user",
            "leave_type",
            "department",
            "date_from",
            "date_to",
            "month",
            "year",
        ]

    def filter_department(self, queryset, name, value):
        return queryset.filter(
            requester__department_memberships__department_id=value,
            requester__department_memberships__end_date__isnull=True,
        ).distinct()

    def filter_month(self, queryset, name, value):
        p_start = parse_month_param(value, default_today=False)
        last_day = monthrange(p_start.year, p_start.month)[1]
        p_end = date(p_start.year, p_start.month, last_day)
        return queryset.filter(start_date__lte=p_end, end_date__gte=p_start)


class LeaveTypeFilter(django_filters.FilterSet):
    is_active = django_filters.BooleanFilter()
    is_paid = django_filters.BooleanFilter()
    tracks_balance = django_filters.BooleanFilter()
    carries_over = django_filters.BooleanFilter()

    class Meta:
        model = LeaveType
        fields = ["is_active", "is_paid", "tracks_balance", "carries_over"]


class LeaveBalanceFilter(django_filters.FilterSet):
    month = django_filters.CharFilter(method="filter_month")
    period_start = django_filters.DateFilter(field_name="period_start")
    user_id = django_filters.UUIDFilter(field_name="user_id")
    user = django_filters.UUIDFilter(field_name="user_id")
    leave_type_id = django_filters.UUIDFilter(field_name="leave_type_id")
    leave_type = django_filters.UUIDFilter(field_name="leave_type_id")

    class Meta:
        model = LeaveBalance
        fields = ["month", "period_start", "user_id", "user", "leave_type_id", "leave_type"]

    def filter_month(self, queryset, name, value):
        p_start = parse_month_param(value, default_today=False)
        return queryset.filter(period_start=p_start)


class HolidayFilter(django_filters.FilterSet):
    year = django_filters.NumberFilter(field_name="date__year")
    date_from = django_filters.DateFilter(field_name="date", lookup_expr="gte")
    date_to = django_filters.DateFilter(field_name="date", lookup_expr="lte")

    class Meta:
        model = Holiday
        fields = ["year", "date_from", "date_to"]
