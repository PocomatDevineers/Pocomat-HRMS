import django_filters

from projects.models import Project, ProjectMember, ProjectMemberRole, ProjectStatus


class ProjectFilter(django_filters.FilterSet):
    status = django_filters.ChoiceFilter(choices=ProjectStatus.choices)
    department = django_filters.UUIDFilter(field_name="department_id")
    search = django_filters.CharFilter(field_name="name", lookup_expr="icontains")

    class Meta:
        model = Project
        fields = ["status", "department", "search"]


class ProjectMemberFilter(django_filters.FilterSet):
    role_in_project = django_filters.ChoiceFilter(choices=ProjectMemberRole.choices)
    active_only = django_filters.BooleanFilter(method="filter_active_only")

    class Meta:
        model = ProjectMember
        fields = ["role_in_project", "active_only"]

    def filter_active_only(self, queryset, name, value):
        if value is True:
            return queryset.filter(left_at__isnull=True)
        if value is False:
            return queryset.filter(left_at__isnull=False)
        return queryset
