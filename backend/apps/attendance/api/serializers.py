from rest_framework import serializers

from attendance.models import (
    AttendanceCorrection,
    AttendanceDay,
    AttendanceStatus,
    Device,
    DeviceUserMapping,
)
from attendance.services import is_full_day_attendance


class AttendanceUserSummarySerializer(serializers.Serializer):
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


class AttendanceDaySerializer(serializers.ModelSerializer):
    user = AttendanceUserSummarySerializer(read_only=True)
    is_full_day = serializers.SerializerMethodField()

    class Meta:
        model = AttendanceDay
        fields = [
            "id",
            "user",
            "date",
            "first_in",
            "last_out",
            "worked_minutes",
            "is_full_day",
            "status",
            "is_corrected",
            "source",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_is_full_day(self, obj: AttendanceDay) -> bool:
        return is_full_day_attendance(obj)


class AttendanceCorrectionSerializer(serializers.ModelSerializer):
    user = AttendanceUserSummarySerializer(read_only=True)
    created_by = AttendanceUserSummarySerializer(read_only=True)

    class Meta:
        model = AttendanceCorrection
        fields = [
            "id",
            "user",
            "date",
            "corrected_first_in",
            "corrected_last_out",
            "status_override",
            "reason",
            "created_by",
            "created_at",
        ]
        read_only_fields = fields


class AttendanceCorrectionCreateRequestSerializer(serializers.Serializer):
    user_id = serializers.UUIDField()
    date = serializers.DateField()
    corrected_first_in = serializers.DateTimeField(required=False, allow_null=True)
    corrected_last_out = serializers.DateTimeField(required=False, allow_null=True)
    status_override = serializers.ChoiceField(
        choices=AttendanceStatus.choices,
        required=False,
        allow_null=True,
    )
    reason = serializers.CharField()


class DeviceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Device
        fields = [
            "id",
            "serial_number",
            "name",
            "location",
            "is_active",
            "timezone",
            "last_seen_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class DeviceCreateRequestSerializer(serializers.Serializer):
    serial_number = serializers.CharField(max_length=100)
    name = serializers.CharField(max_length=160)
    location = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    timezone = serializers.CharField(max_length=64, required=False, default="Asia/Kathmandu")
    is_active = serializers.BooleanField(default=True)


class DeviceUpdateRequestSerializer(serializers.Serializer):
    serial_number = serializers.CharField(max_length=100, required=False)
    name = serializers.CharField(max_length=160, required=False)
    location = serializers.CharField(max_length=160, required=False, allow_blank=True)
    timezone = serializers.CharField(max_length=64, required=False)
    is_active = serializers.BooleanField(required=False)


class DeviceUserMappingSerializer(serializers.ModelSerializer):
    device_id = serializers.UUIDField(read_only=True)
    device_serial = serializers.CharField(source="device.serial_number", read_only=True)
    user = AttendanceUserSummarySerializer(read_only=True)

    class Meta:
        model = DeviceUserMapping
        fields = [
            "id",
            "device_id",
            "device_serial",
            "pin",
            "user",
            "start_date",
            "end_date",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class DeviceUserMappingCreateRequestSerializer(serializers.Serializer):
    device_id = serializers.UUIDField()
    pin = serializers.CharField(max_length=64)
    user_id = serializers.UUIDField()
    start_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False, allow_null=True)


class DeviceUserMappingUpdateRequestSerializer(serializers.Serializer):
    pin = serializers.CharField(max_length=64, required=False)
    start_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False, allow_null=True)


class UnmappedPunchGroupSerializer(serializers.Serializer):
    device_id = serializers.UUIDField()
    device_serial = serializers.CharField()
    device_name = serializers.CharField()
    pin = serializers.CharField()
    punch_count = serializers.IntegerField()
    last_seen_at = serializers.DateTimeField()


class RecomputeRequestSerializer(serializers.Serializer):
    date_from = serializers.DateField()
    date_to = serializers.DateField()
    user_id = serializers.UUIDField(required=False, allow_null=True)


class RecomputeResponseSerializer(serializers.Serializer):
    date_from = serializers.DateField()
    date_to = serializers.DateField()
    created = serializers.IntegerField()
    updated = serializers.IntegerField()
    deleted = serializers.IntegerField()
