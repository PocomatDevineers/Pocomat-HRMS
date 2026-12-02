from copy import deepcopy

from django.conf import settings as django_settings
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.api.permissions import PasswordChangeNotRequired
from core.api import ErrorEnvelopeSerializer, IsAdminRole, get_client_ip
from core.api.filters import AuditLogFilter
from core.api.serializers import AuditLogSerializer, SystemSettingsSerializer
from core.models import AuditLog
from core.services import business_today, get_policy_value, record_audit, set_policy_value

SYSTEM_SETTINGS_KEY = "system_settings"


def _default_system_settings() -> dict:
    weekly_off = getattr(django_settings, "LEAVE_WEEKLY_OFF_DAYS", [5, 6])
    working_days = max(1, 7 - len(weekly_off))
    email_domain = getattr(django_settings, "COMPANY_EMAIL_DOMAIN", "pocomat.com")
    return {
        "general": {
            "companyName": "POCOMAT Technologies",
            "companyEmail": getattr(django_settings, "DEFAULT_FROM_EMAIL", f"hr@{email_domain}"),
            "companyPhone": "",
            "companyAddress": "Kathmandu, Nepal",
            "fiscalYearStart": "07-16",
            "workingDaysPerWeek": working_days,
            "defaultTimezone": getattr(django_settings, "BUSINESS_TIMEZONE", "Asia/Kathmandu"),
        },
        "leave": {
            "enableLeaveCarryForward": True,
            "maxCarryForwardDays": 1,
            "requireApprovalForCancellation": False,
            "advanceNoticeRequired": 0,
            "retroactiveApplicationAllowed": int(
                getattr(django_settings, "LEAVE_MAX_BACKDATE_DAYS", 7)
            )
            > 0,
            "retroactiveDaysLimit": int(getattr(django_settings, "LEAVE_MAX_BACKDATE_DAYS", 7)),
        },
        "projects": {
            "enableProjectProposals": False,
            "requireApprovalForProjectCreation": True,
            "defaultProjectDuration": 6,
            "allowMemberSelfAssignment": False,
            "enableTaskManagement": False,
        },
        "notifications": {
            "emailNotificationsEnabled": True,
            "notifyOnLeaveApproval": True,
            "notifyOnLeaveRejection": True,
            "notifyOnProjectAssignment": True,
            "notifyOnTaskAssignment": False,
            "notifyOnReportReview": True,
            "dailyDigestEnabled": bool(getattr(django_settings, "REPORT_REMINDER_ENABLED", True)),
            "dailyDigestTime": getattr(django_settings, "REPORT_REMINDER_TIME", "20:00"),
        },
    }


def _deep_merge(base: dict, patch: dict) -> dict:
    result = deepcopy(base)
    for key, val in patch.items():
        if isinstance(val, dict) and isinstance(result.get(key), dict):
            result[key] = _deep_merge(result[key], val)
        else:
            result[key] = deepcopy(val)
    return result


class AuditLogListView(generics.ListAPIView):
    serializer_class = AuditLogSerializer
    filterset_class = AuditLogFilter
    ordering_fields = ["created_at", "action", "target_type"]
    ordering = ["-created_at"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return AuditLog.objects.none()
        return AuditLog.objects.select_related("actor", "actor__profile").order_by("-created_at")

    @extend_schema(
        tags=["Core"],
        summary="List system audit logs (Admin only)",
        responses={
            200: AuditLogSerializer(many=True),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


class SystemSettingsView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    @extend_schema(
        tags=["Core"],
        summary="Get system settings (Admin only)",
        responses={
            200: SystemSettingsSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
        },
    )
    def get(self, request):
        defaults = _default_system_settings()
        stored = get_policy_value(SYSTEM_SETTINGS_KEY, default={})
        merged = _deep_merge(defaults, stored if isinstance(stored, dict) else {})
        return Response(merged, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Core"],
        summary="Update system settings (Admin only)",
        request=SystemSettingsSerializer,
        responses={
            200: SystemSettingsSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
        },
    )
    def patch(self, request):
        serializer = SystemSettingsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        defaults = _default_system_settings()
        stored = get_policy_value(SYSTEM_SETTINGS_KEY, default={})
        previous = _deep_merge(defaults, stored if isinstance(stored, dict) else {})
        merged = _deep_merge(previous, serializer.validated_data)

        set_policy_value(
            key=SYSTEM_SETTINGS_KEY,
            value=merged,
            effective_from=business_today(),
            created_by=request.user,
        )
        record_audit(
            actor=request.user,
            action="policy_setting.updated",
            target_type="PolicySetting",
            target_id=SYSTEM_SETTINGS_KEY,
            before=previous,
            after=merged,
            ip_address=get_client_ip(request),
        )
        return Response(merged, status=status.HTTP_200_OK)
