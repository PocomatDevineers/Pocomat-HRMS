from rest_framework import serializers

from accounts.models import User, UserRole


class EmployeeProfileSummarySerializer(serializers.Serializer):
    first_name = serializers.CharField()
    last_name = serializers.CharField()
    phone = serializers.CharField()
    designation = serializers.CharField()
    join_date = serializers.DateField()
    end_date = serializers.DateField(allow_null=True)
    notes = serializers.CharField()


class ActiveDepartmentMembershipSummarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    department_id = serializers.UUIDField(source="department.id")
    department_name = serializers.CharField(source="department.name")
    department_code = serializers.CharField(source="department.code")
    is_manager = serializers.BooleanField()
    start_date = serializers.DateField()
    end_date = serializers.DateField(allow_null=True)


class UserSerializer(serializers.ModelSerializer):
    profile = EmployeeProfileSummarySerializer(read_only=True)
    departments = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "employee_id",
            "role",
            "is_active",
            "must_change_password",
            "password_changed_at",
            "last_login",
            "created_at",
            "updated_at",
            "profile",
            "departments",
        ]
        read_only_fields = fields

    def get_departments(self, obj: User) -> list[dict]:
        memberships = obj.department_memberships.filter(
            end_date__isnull=True,
            department__is_active=True,
        ).select_related("department")
        return ActiveDepartmentMembershipSummarySerializer(memberships, many=True).data


class LoginRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, style={"input_type": "password"})


class GoogleLoginRequestSerializer(serializers.Serializer):
    credential = serializers.CharField(write_only=True)


class GoogleOAuthConfigResponseSerializer(serializers.Serializer):
    enabled = serializers.BooleanField()
    client_id = serializers.CharField(allow_blank=True)


class TokenPairResponseSerializer(serializers.Serializer):
    access = serializers.CharField()
    refresh = serializers.CharField()
    must_change_password = serializers.BooleanField()


class LoginResponseSerializer(TokenPairResponseSerializer):
    user = UserSerializer()


class RefreshRequestSerializer(serializers.Serializer):
    refresh = serializers.CharField()


class LogoutRequestSerializer(serializers.Serializer):
    refresh = serializers.CharField()


class ChangePasswordRequestSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, style={"input_type": "password"})
    new_password = serializers.CharField(write_only=True, style={"input_type": "password"})


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetRequestResponseSerializer(serializers.Serializer):
    detail = serializers.CharField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, style={"input_type": "password"})


class UserCreateRequestSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    role = serializers.ChoiceField(choices=UserRole.choices, default=UserRole.EMPLOYEE)
    email = serializers.EmailField(required=False, allow_blank=False)
    employee_id = serializers.CharField(max_length=32, required=False, allow_blank=False)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True, default="")
    designation = serializers.CharField(
        max_length=120, required=False, allow_blank=True, default=""
    )
    join_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False, allow_null=True)
    notes = serializers.CharField(required=False, allow_blank=True, default="")


class UserCreateResponseSerializer(serializers.Serializer):
    user = UserSerializer()
    temporary_password = serializers.CharField(
        help_text="Generated temporary password returned ONCE on account creation."
    )


class UserUpdateRequestSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False)
    role = serializers.ChoiceField(choices=UserRole.choices, required=False)
    first_name = serializers.CharField(max_length=100, required=False)
    last_name = serializers.CharField(max_length=100, required=False)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    designation = serializers.CharField(max_length=120, required=False, allow_blank=True)
    join_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False, allow_null=True)
    notes = serializers.CharField(required=False, allow_blank=True)
    reason = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        help_text="Optional audit reason (recorded on role changes).",
    )


class ActionReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class AdminResetPasswordResponseSerializer(serializers.Serializer):
    user = UserSerializer()
    temporary_password = serializers.CharField(
        help_text="New temporary password returned ONCE. User must change it on next login."
    )


class MeUpdateRequestSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=100, required=False)
    last_name = serializers.CharField(max_length=100, required=False)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
