from datetime import datetime

from rest_framework import serializers

from projects.models import Project, ProjectMember, ProjectMemberRole, ProjectStatus


class ProjectDepartmentSummarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    code = serializers.CharField()


class ProjectUserSummarySerializer(serializers.Serializer):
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


class ProjectSerializer(serializers.ModelSerializer):
    department = ProjectDepartmentSummarySerializer(read_only=True, allow_null=True)
    created_by = ProjectUserSummarySerializer(read_only=True)
    active_member_count = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = [
            "id",
            "name",
            "description",
            "status",
            "start_date",
            "end_date",
            "department",
            "created_by",
            "active_member_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_active_member_count(self, obj: Project) -> int:
        if hasattr(obj, "active_member_count_annotated"):
            return obj.active_member_count_annotated
        return obj.members.filter(left_at__isnull=True).count()


class MyProjectSerializer(ProjectSerializer):
    my_role_in_project = serializers.SerializerMethodField()
    my_joined_at = serializers.SerializerMethodField()

    class Meta(ProjectSerializer.Meta):
        fields = [
            *ProjectSerializer.Meta.fields,
            "my_role_in_project",
            "my_joined_at",
        ]
        read_only_fields = fields

    def _my_membership(self, obj: Project) -> ProjectMember | None:
        memberships = getattr(obj, "my_active_memberships", None)
        if memberships is not None:
            return memberships[0] if memberships else None
        request = self.context.get("request")
        if request is None:
            return None
        return obj.members.filter(user=request.user, left_at__isnull=True).first()

    def get_my_role_in_project(self, obj: Project) -> str | None:
        membership = self._my_membership(obj)
        return membership.role_in_project if membership else None

    def get_my_joined_at(self, obj: Project) -> datetime | None:
        membership = self._my_membership(obj)
        return membership.joined_at if membership else None


class ProjectCreateRequestSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=160)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    status = serializers.ChoiceField(choices=ProjectStatus.choices, default=ProjectStatus.PLANNING)
    start_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False, allow_null=True)
    department_id = serializers.UUIDField(required=False, allow_null=True)


class ProjectUpdateRequestSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=160, required=False)
    description = serializers.CharField(required=False, allow_blank=True)
    status = serializers.ChoiceField(choices=ProjectStatus.choices, required=False)
    start_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False, allow_null=True)
    department_id = serializers.UUIDField(required=False, allow_null=True)


class ProjectMemberSerializer(serializers.ModelSerializer):
    project_id = serializers.UUIDField(read_only=True)
    user = ProjectUserSummarySerializer(read_only=True)
    is_active = serializers.BooleanField(read_only=True)

    class Meta:
        model = ProjectMember
        fields = [
            "id",
            "project_id",
            "user",
            "role_in_project",
            "joined_at",
            "left_at",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class ProjectMemberCreateRequestSerializer(serializers.Serializer):
    user_id = serializers.UUIDField()
    role_in_project = serializers.ChoiceField(
        choices=ProjectMemberRole.choices,
        default=ProjectMemberRole.MEMBER,
    )
