from rest_framework import serializers

from organization.models import Department, DepartmentMembership


class DepartmentSerializer(serializers.ModelSerializer):
    active_member_count = serializers.SerializerMethodField()

    class Meta:
        model = Department
        fields = [
            "id",
            "name",
            "code",
            "description",
            "is_active",
            "archived_at",
            "active_member_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_active_member_count(self, obj: Department) -> int:
        if hasattr(obj, "active_member_count_annotated"):
            return obj.active_member_count_annotated
        return obj.memberships.filter(end_date__isnull=True).count()


class DepartmentCreateRequestSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    code = serializers.CharField(max_length=32)
    description = serializers.CharField(required=False, allow_blank=True, default="")


class DepartmentUpdateRequestSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120, required=False)
    code = serializers.CharField(max_length=32, required=False)
    description = serializers.CharField(required=False, allow_blank=True)


class DepartmentArchiveRequestSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class MembershipUserSummarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    email = serializers.EmailField()
    employee_id = serializers.CharField()
    role = serializers.CharField()
    is_active = serializers.BooleanField()
    first_name = serializers.SerializerMethodField()
    last_name = serializers.SerializerMethodField()

    def get_first_name(self, obj) -> str:
        profile = getattr(obj, "profile", None)
        return profile.first_name if profile else ""

    def get_last_name(self, obj) -> str:
        profile = getattr(obj, "profile", None)
        return profile.last_name if profile else ""


class DepartmentMembershipSerializer(serializers.ModelSerializer):
    user = MembershipUserSummarySerializer(read_only=True)
    department_id = serializers.UUIDField(read_only=True)
    is_open = serializers.BooleanField(read_only=True)

    class Meta:
        model = DepartmentMembership
        fields = [
            "id",
            "department_id",
            "user",
            "is_manager",
            "start_date",
            "end_date",
            "is_open",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class MembershipCreateRequestSerializer(serializers.Serializer):
    user_id = serializers.UUIDField()
    is_manager = serializers.BooleanField(default=False)
    start_date = serializers.DateField(required=False)
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class MembershipUpdateRequestSerializer(serializers.Serializer):
    is_manager = serializers.BooleanField(required=False)
    start_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False, allow_null=True)
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class MembershipCloseRequestSerializer(serializers.Serializer):
    end_date = serializers.DateField(required=False)
    reason = serializers.CharField(required=False, allow_blank=True, default="")
