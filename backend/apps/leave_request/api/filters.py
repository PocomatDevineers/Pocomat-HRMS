import django_filters

from leave_request.models import Holiday, LeaveBalance, LeaveRequest, LeaveRequestStatus, LeaveType


class LeaveRequestFilter(django_filters.FilterSet):
    status = django_filters.ChoiceFilter(choices=LeaveRequestStatus.choices)
    user = django_filters.UUIDFilter(field_name="requester_id")
    leave_type = django_filters.UUIDFilter(field_name="leave_type_id")
    department = django_filters.UUIDFilter(method="filter_department")
    date_from = django_filters.DateFilter(field_name="end_date", lookup_expr="gte")
    date_to = django_filters.DateFilter(field_name="start_date", lookup_expr="lte")
    year = django_filters.NumberFilter(field_name="leave_year")

    class Meta:
        model = LeaveRequest
        fields = ["status", "user", "leave_type", "department", "date_from", "date_to", "year"]

    def filter_department(self, queryset, name, value):
        return queryset.filter(
            requester__department_memberships__department_id=value,
            requester__department_memberships__end_date__isnull=True,
        ).distinct()


class LeaveTypeFilter(django_filters.FilterSet):
    is_active = django_filters.BooleanFilter()
    is_paid = django_filters.BooleanFilter()
    tracks_balance = django_filters.BooleanFilter()

    class Meta:
        model = LeaveType
        fields = ["is_active", "is_paid", "tracks_balance"]


class LeaveBalanceFilter(django_filters.FilterSet):
    user = django_filters.UUIDFilter(field_name="user_id")
    leave_type = django_filters.UUIDFilter(field_name="leave_type_id")
    year = django_filters.NumberFilter(field_name="year")

    class Meta:
        model = LeaveBalance
        fields = ["user", "leave_type", "year"]


class HolidayFilter(django_filters.FilterSet):
    year = django_filters.NumberFilter(field_name="date__year")
    date_from = django_filters.DateFilter(field_name="date", lookup_expr="gte")
    date_to = django_filters.DateFilter(field_name="date", lookup_expr="lte")

    class Meta:
        model = Holiday
        fields = ["year", "date_from", "date_to"]
