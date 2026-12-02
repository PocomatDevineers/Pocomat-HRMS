from rest_framework import serializers

from core.models import AuditLog


class AuditActorSummarySerializer(serializers.Serializer):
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


class AuditLogSerializer(serializers.ModelSerializer):
    actor = AuditActorSummarySerializer(read_only=True, allow_null=True)

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "actor",
            "action",
            "target_type",
            "target_id",
            "before",
            "after",
            "reason",
            "ip_address",
            "created_at",
        ]
        read_only_fields = fields


class GeneralSettingsSerializer(serializers.Serializer):
    companyName = serializers.CharField(required=False)
    companyEmail = serializers.EmailField(required=False, allow_blank=True)
    companyPhone = serializers.CharField(required=False, allow_blank=True)
    companyAddress = serializers.CharField(required=False, allow_blank=True)
    fiscalYearStart = serializers.CharField(required=False)
    workingDaysPerWeek = serializers.IntegerField(required=False, min_value=1, max_value=7)
    defaultTimezone = serializers.CharField(required=False)


class LeavePolicySettingsSerializer(serializers.Serializer):
    enableLeaveCarryForward = serializers.BooleanField(required=False)
    maxCarryForwardDays = serializers.IntegerField(required=False, min_value=0)
    requireApprovalForCancellation = serializers.BooleanField(required=False)
    advanceNoticeRequired = serializers.IntegerField(required=False, min_value=0)
    retroactiveApplicationAllowed = serializers.BooleanField(required=False)
    retroactiveDaysLimit = serializers.IntegerField(required=False, min_value=0)


class ProjectPolicySettingsSerializer(serializers.Serializer):
    enableProjectProposals = serializers.BooleanField(required=False)
    requireApprovalForProjectCreation = serializers.BooleanField(required=False)
    defaultProjectDuration = serializers.IntegerField(required=False, min_value=1)
    allowMemberSelfAssignment = serializers.BooleanField(required=False)
    enableTaskManagement = serializers.BooleanField(required=False)


class NotificationPolicySettingsSerializer(serializers.Serializer):
    emailNotificationsEnabled = serializers.BooleanField(required=False)
    notifyOnLeaveApproval = serializers.BooleanField(required=False)
    notifyOnLeaveRejection = serializers.BooleanField(required=False)
    notifyOnProjectAssignment = serializers.BooleanField(required=False)
    notifyOnTaskAssignment = serializers.BooleanField(required=False)
    notifyOnReportReview = serializers.BooleanField(required=False)
    dailyDigestEnabled = serializers.BooleanField(required=False)
    dailyDigestTime = serializers.CharField(required=False)


class SystemSettingsSerializer(serializers.Serializer):
    general = GeneralSettingsSerializer(required=False)
    leave = LeavePolicySettingsSerializer(required=False)
    projects = ProjectPolicySettingsSerializer(required=False)
    notifications = NotificationPolicySettingsSerializer(required=False)
