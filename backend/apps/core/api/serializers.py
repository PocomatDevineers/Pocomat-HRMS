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


class AttendancePolicySerializer(serializers.Serializer):
    work_start_time = serializers.CharField()
    work_end_time = serializers.CharField()
    full_day_minutes = serializers.IntegerField()
    correction_window_days = serializers.IntegerField()
    tracked_roles = serializers.ListField(child=serializers.CharField())


class LeaveTypePolicyItemSerializer(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()
    monthly_allowance = serializers.CharField()
    carries_over = serializers.BooleanField()
    carry_over_max_days = serializers.CharField()


class CasualCarryOverPolicySerializer(serializers.Serializer):
    carries_over = serializers.BooleanField()
    max_days = serializers.CharField()


class LeavePolicySerializer(serializers.Serializer):
    monthly_allowance_by_type = LeaveTypePolicyItemSerializer(many=True)
    casual_carry_over = CasualCarryOverPolicySerializer()
    revert_window_hours = serializers.IntegerField()
    reason_min_length = serializers.IntegerField()
    proof_required_categories = serializers.ListField(child=serializers.CharField())
    travel_proof_window_days = serializers.IntegerField()


class DailyReportPolicySerializer(serializers.Serializer):
    edit_cutoff_days = serializers.IntegerField()
    backfill_window_days = serializers.IntegerField()


class PolicyResponseSerializer(serializers.Serializer):
    business_timezone = serializers.CharField()
    working_days = serializers.ListField(child=serializers.CharField())
    working_day_numbers = serializers.ListField(child=serializers.IntegerField())
    weekly_off_days = serializers.ListField(child=serializers.CharField())
    weekly_off_day_numbers = serializers.ListField(child=serializers.IntegerField())
    attendance = AttendancePolicySerializer()
    leave = LeavePolicySerializer()
    daily_reports = DailyReportPolicySerializer()
