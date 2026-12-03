from decimal import Decimal

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from accounts.models import UserRole
from leave_request.models import (
    Holiday,
    LeaveBalance,
    LeaveDecision,
    LeaveDecisionChoice,
    LeaveDocument,
    LeaveReasonCategory,
    LeaveRequest,
    LeaveRequestAllocation,
    LeaveType,
)
from leave_request.services import (
    can_access_leave_documents,
    can_revert_leave_request,
    format_month,
    get_balance_pending_days,
    get_leave_revert_deadline,
    is_proof_required,
)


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
            "monthly_allowance",
            "carries_over",
            "carry_over_max_days",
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
    monthly_allowance = serializers.DecimalField(
        max_digits=5,
        decimal_places=1,
        min_value=Decimal("0.0"),
        default=Decimal("1.0"),
    )
    carries_over = serializers.BooleanField(default=False)
    carry_over_max_days = serializers.DecimalField(
        max_digits=5,
        decimal_places=1,
        min_value=Decimal("0.0"),
        default=Decimal("0.0"),
    )


class LeaveTypeUpdateRequestSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100, required=False)
    code = serializers.CharField(max_length=32, required=False)
    is_paid = serializers.BooleanField(required=False)
    tracks_balance = serializers.BooleanField(required=False)
    requires_approval = serializers.BooleanField(required=False)
    monthly_allowance = serializers.DecimalField(
        max_digits=5,
        decimal_places=1,
        min_value=Decimal("0.0"),
        required=False,
    )
    carries_over = serializers.BooleanField(required=False)
    carry_over_max_days = serializers.DecimalField(
        max_digits=5,
        decimal_places=1,
        min_value=Decimal("0.0"),
        required=False,
    )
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
    month = serializers.SerializerMethodField()
    monthly_allowance = serializers.SerializerMethodField()
    carried_in = serializers.SerializerMethodField()
    allocated = serializers.SerializerMethodField()
    used = serializers.SerializerMethodField()
    pending = serializers.SerializerMethodField()
    remaining = serializers.SerializerMethodField()
    pending_days = serializers.SerializerMethodField()
    remaining_days = serializers.SerializerMethodField()

    class Meta:
        model = LeaveBalance
        fields = [
            "id",
            "user",
            "leave_type",
            "month",
            "period_start",
            "monthly_allowance",
            "carried_in",
            "carried_in_days",
            "allocated",
            "allocated_days",
            "used",
            "used_days",
            "pending",
            "pending_days",
            "remaining",
            "remaining_days",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def _pending(self, obj: LeaveBalance) -> Decimal:
        return get_balance_pending_days(obj)

    def _remaining(self, obj: LeaveBalance) -> Decimal:
        return obj.allocated_days - obj.used_days - self._pending(obj)

    def get_month(self, obj: LeaveBalance) -> str:
        return format_month(obj.period_start)

    def get_monthly_allowance(self, obj: LeaveBalance) -> str:
        return f"{obj.leave_type.monthly_allowance:.1f}"

    def get_carried_in(self, obj: LeaveBalance) -> str:
        return f"{obj.carried_in_days:.1f}"

    def get_allocated(self, obj: LeaveBalance) -> str:
        return f"{obj.allocated_days:.1f}"

    def get_used(self, obj: LeaveBalance) -> str:
        return f"{obj.used_days:.1f}"

    def get_pending(self, obj: LeaveBalance) -> str:
        return f"{self._pending(obj):.1f}"

    def get_remaining(self, obj: LeaveBalance) -> str:
        return f"{self._remaining(obj):.1f}"

    def get_pending_days(self, obj: LeaveBalance) -> str:
        return f"{self._pending(obj):.1f}"

    def get_remaining_days(self, obj: LeaveBalance) -> str:
        return f"{self._remaining(obj):.1f}"


class LeaveBalanceCreateRequestSerializer(serializers.Serializer):
    user_id = serializers.UUIDField()
    leave_type_id = serializers.UUIDField()
    month = serializers.CharField(
        required=False,
        help_text="Month in YYYY-MM format (either `month` or `period_start` is required).",
    )
    period_start = serializers.DateField(
        required=False,
        help_text="First day of month in YYYY-MM-01 format.",
    )
    carried_in_days = serializers.DecimalField(
        max_digits=5,
        decimal_places=1,
        min_value=Decimal("0.0"),
        default=Decimal("0.0"),
    )
    allocated_days = serializers.DecimalField(
        max_digits=5,
        decimal_places=1,
        min_value=Decimal("0.0"),
    )
    used_days = serializers.DecimalField(
        max_digits=5,
        decimal_places=1,
        min_value=Decimal("0.0"),
        default=Decimal("0.0"),
    )
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class LeaveBalanceUpdateRequestSerializer(serializers.Serializer):
    allocated_days = serializers.DecimalField(
        max_digits=5,
        decimal_places=1,
        min_value=Decimal("0.0"),
        required=False,
    )
    carried_in_days = serializers.DecimalField(
        max_digits=5,
        decimal_places=1,
        min_value=Decimal("0.0"),
        required=False,
    )
    used_days = serializers.DecimalField(
        max_digits=5,
        decimal_places=1,
        min_value=Decimal("0.0"),
        required=False,
    )
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class LeaveBalanceBulkAllocateRequestSerializer(serializers.Serializer):
    month = serializers.CharField(help_text="Target month in YYYY-MM format.")
    leave_type_id = serializers.UUIDField(required=False, allow_null=True)
    role = serializers.ChoiceField(choices=UserRole.choices, required=False, allow_null=True)
    department_id = serializers.UUIDField(required=False, allow_null=True)
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class LeaveBalanceBulkAllocateResponseSerializer(serializers.Serializer):
    month = serializers.CharField()
    period_start = serializers.DateField()
    leave_type_id = serializers.UUIDField(allow_null=True)
    created_count = serializers.IntegerField()
    skipped_count = serializers.IntegerField()


class LeaveRequestAllocationSerializer(serializers.Serializer):
    month = serializers.SerializerMethodField()
    days = serializers.SerializerMethodField()

    def get_month(self, obj: LeaveRequestAllocation) -> str:
        return format_month(obj.leave_balance.period_start)

    def get_days(self, obj: LeaveRequestAllocation) -> str:
        return f"{obj.days:.1f}"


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
    proof_required = serializers.SerializerMethodField()
    has_proof = serializers.SerializerMethodField()
    documents_count = serializers.SerializerMethodField()
    can_revert = serializers.SerializerMethodField()
    revert_deadline_at = serializers.SerializerMethodField()
    allocations = serializers.SerializerMethodField()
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
            "reason_category",
            "reason",
            "proof_required",
            "has_proof",
            "documents_count",
            "can_revert",
            "revert_deadline_at",
            "status",
            "days_count",
            "allocations",
            "decisions",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def _documents_count(self, obj: LeaveRequest) -> int:
        annotated = getattr(obj, "documents_count_annotated", None)
        if annotated is not None:
            return int(annotated)
        return obj.documents.count()

    def get_proof_required(self, obj: LeaveRequest) -> bool:
        return is_proof_required(obj.reason_category)

    def get_has_proof(self, obj: LeaveRequest) -> bool:
        return self._documents_count(obj) > 0

    def get_documents_count(self, obj: LeaveRequest) -> int:
        return self._documents_count(obj)

    def get_can_revert(self, obj: LeaveRequest) -> bool:
        request = self.context.get("request")
        viewer = getattr(request, "user", None) if request is not None else None
        return can_revert_leave_request(viewer, obj)

    @extend_schema_field(serializers.DateTimeField(allow_null=True))
    def get_revert_deadline_at(self, obj: LeaveRequest) -> str | None:
        deadline = get_leave_revert_deadline(obj)
        if deadline is None:
            return None
        return serializers.DateTimeField().to_representation(deadline)

    def to_representation(self, instance: LeaveRequest):
        data = super().to_representation(instance)
        request = self.context.get("request")
        viewer = getattr(request, "user", None) if request is not None else None
        if viewer is not None and not can_access_leave_documents(viewer, instance):
            data.pop("documents_count", None)
        return data

    def get_allocations(self, obj: LeaveRequest) -> list[dict]:
        allocations = getattr(obj, "ordered_allocations", None)
        if allocations is None:
            allocations = obj.allocations.select_related("leave_balance").order_by(
                "leave_balance__period_start"
            )
        return LeaveRequestAllocationSerializer(allocations, many=True).data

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
    reason_category = serializers.ChoiceField(choices=LeaveReasonCategory.choices)
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class LeaveDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = LeaveDocument
        fields = [
            "id",
            "original_name",
            "content_type",
            "size_bytes",
            "created_at",
        ]
        read_only_fields = fields


class LeaveDocumentUploadRequestSerializer(serializers.Serializer):
    file = serializers.FileField(allow_empty_file=True)


class LeaveRequestDecideRequestSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=LeaveDecisionChoice.choices)
    comment = serializers.CharField(required=False, allow_blank=True, default="")


class LeaveRequestCancelRequestSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, default="")
