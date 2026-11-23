from decimal import Decimal

from rest_framework import serializers

from accounts.models import UserRole
from leave_request.models import (
    Holiday,
    LeaveBalance,
    LeaveDecision,
    LeaveDecisionChoice,
    LeaveRequest,
    LeaveType,
)
from leave_request.services import get_pending_days


class LeaveUserSummarySerializer(serializers.Serializer):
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


class LeaveTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = LeaveType
        fields = [
            "id",
            "name",
            "code",
            "is_paid",
            "tracks_balance",
            "requires_approval",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class LeaveTypeCreateRequestSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100)
    code = serializers.CharField(max_length=32)
    is_paid = serializers.BooleanField(default=True)
    tracks_balance = serializers.BooleanField(default=True)
    requires_approval = serializers.BooleanField(default=True)


class LeaveTypeUpdateRequestSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100, required=False)
    code = serializers.CharField(max_length=32, required=False)
    is_paid = serializers.BooleanField(required=False)
    tracks_balance = serializers.BooleanField(required=False)
    requires_approval = serializers.BooleanField(required=False)
    is_active = serializers.BooleanField(required=False)


class HolidaySerializer(serializers.ModelSerializer):
    class Meta:
        model = Holiday
        fields = ["id", "date", "name", "created_at", "updated_at"]
        read_only_fields = fields


class HolidayCreateRequestSerializer(serializers.Serializer):
    date = serializers.DateField()
    name = serializers.CharField(max_length=160)


class LeaveBalanceSerializer(serializers.ModelSerializer):
    user = LeaveUserSummarySerializer(read_only=True)
    leave_type = LeaveTypeSerializer(read_only=True)
    pending_days = serializers.SerializerMethodField()
    remaining_days = serializers.SerializerMethodField()

    class Meta:
        model = LeaveBalance
        fields = [
            "id",
            "user",
            "leave_type",
            "year",
            "allocated_days",
            "used_days",
            "pending_days",
            "remaining_days",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def _pending(self, obj: LeaveBalance) -> Decimal:
        if hasattr(obj, "pending_days_annotated"):
            return obj.pending_days_annotated or Decimal("0.0")
        return get_pending_days(obj.user, obj.leave_type, obj.year)

    def get_pending_days(self, obj: LeaveBalance) -> str:
        return f"{self._pending(obj):.1f}"

    def get_remaining_days(self, obj: LeaveBalance) -> str:
        remaining = obj.allocated_days - obj.used_days - self._pending(obj)
        return f"{remaining:.1f}"


class LeaveBalanceCreateRequestSerializer(serializers.Serializer):
    user_id = serializers.UUIDField()
    leave_type_id = serializers.UUIDField()
    year = serializers.IntegerField(min_value=2000, max_value=2100)
    allocated_days = serializers.DecimalField(
        max_digits=5, decimal_places=1, min_value=Decimal("0.0")
    )
    used_days = serializers.DecimalField(
        max_digits=5, decimal_places=1, min_value=Decimal("0.0"), default=Decimal("0.0")
    )
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class LeaveBalanceUpdateRequestSerializer(serializers.Serializer):
    allocated_days = serializers.DecimalField(
        max_digits=5, decimal_places=1, min_value=Decimal("0.0"), required=False
    )
    used_days = serializers.DecimalField(
        max_digits=5, decimal_places=1, min_value=Decimal("0.0"), required=False
    )
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class LeaveBalanceBulkAllocateRequestSerializer(serializers.Serializer):
    leave_type_id = serializers.UUIDField()
    year = serializers.IntegerField(min_value=2000, max_value=2100)
    allocated_days = serializers.DecimalField(
        max_digits=5, decimal_places=1, min_value=Decimal("0.0")
    )
    role = serializers.ChoiceField(choices=UserRole.choices, required=False, allow_null=True)
    department_id = serializers.UUIDField(required=False, allow_null=True)
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class LeaveBalanceBulkAllocateResponseSerializer(serializers.Serializer):
    leave_type_id = serializers.UUIDField()
    year = serializers.IntegerField()
    allocated_days = serializers.CharField()
    created_count = serializers.IntegerField()
    skipped_count = serializers.IntegerField()


class LeaveDecisionSerializer(serializers.ModelSerializer):
    leave_request_id = serializers.UUIDField(read_only=True)
    decider = LeaveUserSummarySerializer(read_only=True)

    class Meta:
        model = LeaveDecision
        fields = [
            "id",
            "leave_request_id",
            "decider",
            "decision",
            "comment",
            "decided_at",
            "created_at",
        ]
        read_only_fields = fields


class LeaveRequestSerializer(serializers.ModelSerializer):
    requester = LeaveUserSummarySerializer(read_only=True)
    leave_type = LeaveTypeSerializer(read_only=True)
    decisions = serializers.SerializerMethodField()

    class Meta:
        model = LeaveRequest
        fields = [
            "id",
            "requester",
            "leave_type",
            "start_date",
            "end_date",
            "is_half_day",
            "reason",
            "status",
            "days_count",
            "leave_year",
            "decisions",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_decisions(self, obj: LeaveRequest) -> list[dict]:
        decisions = getattr(obj, "ordered_decisions", None)
        if decisions is None:
            decisions = obj.decisions.select_related("decider", "decider__profile").order_by(
                "-decided_at", "-created_at"
            )
        return LeaveDecisionSerializer(decisions, many=True).data


class LeaveRequestCreateRequestSerializer(serializers.Serializer):
    leave_type_id = serializers.UUIDField()
    start_date = serializers.DateField()
    end_date = serializers.DateField()
    is_half_day = serializers.BooleanField(default=False)
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class LeaveRequestDecideRequestSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=LeaveDecisionChoice.choices)
    comment = serializers.CharField(required=False, allow_blank=True, default="")


class LeaveRequestCancelRequestSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, default="")
