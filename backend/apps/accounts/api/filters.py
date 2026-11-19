import django_filters
from django.db.models import Q

from accounts.models import User, UserRole


class UserFilter(django_filters.FilterSet):
    role = django_filters.ChoiceFilter(choices=UserRole.choices)
    is_active = django_filters.BooleanFilter()
    department = django_filters.UUIDFilter(method="filter_department")
    search = django_filters.CharFilter(method="filter_search")

    class Meta:
        model = User
        fields = ["role", "is_active", "department", "search"]

    def filter_department(self, queryset, name, value):
        return queryset.filter(
            department_memberships__department_id=value,
            department_memberships__end_date__isnull=True,
        ).distinct()

    def filter_search(self, queryset, name, value):
        term = (value or "").strip()
        if not term:
            return queryset
        return queryset.filter(
            Q(email__icontains=term)
            | Q(employee_id__icontains=term)
            | Q(profile__first_name__icontains=term)
            | Q(profile__last_name__icontains=term)
            | Q(profile__designation__icontains=term)
        ).distinct()
