import django_filters
from django.db.models import Q

from organization.models import Department, DepartmentMembership


class DepartmentFilter(django_filters.FilterSet):
    is_active = django_filters.BooleanFilter()
    search = django_filters.CharFilter(method="filter_search")

    class Meta:
        model = Department
        fields = ["is_active", "search"]

    def filter_search(self, queryset, name, value):
        term = (value or "").strip()
        if not term:
            return queryset
        return queryset.filter(
            Q(name__icontains=term)
            | Q(code__icontains=term)
            | Q(description__icontains=term)
        )


class DepartmentMembershipFilter(django_filters.FilterSet):
    is_manager = django_filters.BooleanFilter()
    active_only = django_filters.BooleanFilter(method="filter_active_only")
    user = django_filters.UUIDFilter(field_name="user_id")

    class Meta:
        model = DepartmentMembership
        fields = ["is_manager", "active_only", "user"]

    def filter_active_only(self, queryset, name, value):
        if value is True:
            return queryset.filter(end_date__isnull=True)
        if value is False:
            return queryset.filter(end_date__isnull=False)
        return queryset
