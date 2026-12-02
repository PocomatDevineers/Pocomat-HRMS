import django_filters
from django.db.models import Q

from core.models import AuditLog


class AuditLogFilter(django_filters.FilterSet):
    action = django_filters.CharFilter(field_name="action", lookup_expr="icontains")
    target_type = django_filters.CharFilter(field_name="target_type", lookup_expr="iexact")
    actor = django_filters.UUIDFilter(field_name="actor_id")
    date_from = django_filters.DateFilter(field_name="created_at__date", lookup_expr="gte")
    date_to = django_filters.DateFilter(field_name="created_at__date", lookup_expr="lte")
    search = django_filters.CharFilter(method="filter_search")

    class Meta:
        model = AuditLog
        fields = ["action", "target_type", "actor", "date_from", "date_to", "search"]

    def filter_search(self, queryset, name, value):
        term = (value or "").strip()
        if not term:
            return queryset
        return queryset.filter(
            Q(action__icontains=term)
            | Q(target_type__icontains=term)
            | Q(target_id__icontains=term)
            | Q(reason__icontains=term)
            | Q(actor__email__icontains=term)
            | Q(actor__employee_id__icontains=term)
        )
