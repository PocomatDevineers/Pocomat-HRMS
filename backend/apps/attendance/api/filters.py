import django_filters

from attendance.models import (
    AttendanceCorrection,
    AttendanceDay,
    AttendanceStatus,
    Device,
    DeviceUserMapping,
)
from attendance.services import get_full_day_minutes


class AttendanceDayFilter(django_filters.FilterSet):
    status = django_filters.ChoiceFilter(choices=AttendanceStatus.choices)
    is_corrected = django_filters.BooleanFilter()
    is_full_day = django_filters.BooleanFilter(method="filter_is_full_day")

    class Meta:
        model = AttendanceDay
        fields = ["status", "is_corrected", "is_full_day"]

    def filter_is_full_day(self, queryset, name, value):
        full_day_minutes = get_full_day_minutes()
        if value is True:
            return queryset.filter(worked_minutes__gte=full_day_minutes)
        if value is False:
            return queryset.filter(worked_minutes__lt=full_day_minutes)
        return queryset


class AttendanceCorrectionFilter(django_filters.FilterSet):
    user = django_filters.UUIDFilter(field_name="user_id")
    date_from = django_filters.DateFilter(field_name="date", lookup_expr="gte")
    date_to = django_filters.DateFilter(field_name="date", lookup_expr="lte")

    class Meta:
        model = AttendanceCorrection
        fields = ["user", "date_from", "date_to"]


class DeviceFilter(django_filters.FilterSet):
    is_active = django_filters.BooleanFilter()

    class Meta:
        model = Device
        fields = ["is_active"]


class DeviceUserMappingFilter(django_filters.FilterSet):
    device = django_filters.UUIDFilter(field_name="device_id")
    user = django_filters.UUIDFilter(field_name="user_id")
    active_only = django_filters.BooleanFilter(method="filter_active_only")

    class Meta:
        model = DeviceUserMapping
        fields = ["device", "user", "active_only"]

    def filter_active_only(self, queryset, name, value):
        if value is True:
            return queryset.filter(end_date__isnull=True)
        if value is False:
            return queryset.filter(end_date__isnull=False)
        return queryset
