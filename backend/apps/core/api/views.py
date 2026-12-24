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
from core.api.serializers import (
    AuditLogSerializer,
    PolicyResponseSerializer,
    SystemSettingsSerializer,
)
from core.models import AuditLog
from core.services import (
    business_today,
    get_active_policy_snapshot,
    get_policy_value,
    record_audit,
    set_policy_value,
)

SYSTEM_SETTINGS_KEY = "system_settings"


def _default_system_settings() -> dict:
    weekly_off = getattr(django_settings, "LEAVE_WEEKLY_OFF_DAYS", [5, 6])
    working_days = max(1, 7 - len(weekly_off))
    email_domain = getattr(django_settings, "COMPANY_EMAIL_DOMAIN", "").strip()
    fallback_email = f"hr@{email_domain}" if email_domain else "noreply@pocomat.com"
    return {
        "general": {
            "companyName": "POCOMAT Technologies",
            "companyEmail": getattr(django_settings, "DEFAULT_FROM_EMAIL", fallback_email),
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
    """Admin settings endpoint backed by PolicySetting.

    Note: Values stored in `PolicySetting` via this endpoint are NOT yet used by
    backend services. Active policy values are read from Django settings (see `GET /api/v1/policy`).
    """

    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    @extend_schema(
        tags=["Core"],
        summary="Get system settings (Admin only)",
        description=(
            "Returns the merged system settings JSON stored in `PolicySetting`. "
            "Note: stored `PolicySetting` values are not yet used by backend services; "
            "active runtime policy comes from Django settings (`GET /api/v1/policy`)."
        ),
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
        """Return stored PolicySetting values merged over defaults (not yet used by services)."""
        defaults = _default_system_settings()
        stored = get_policy_value(SYSTEM_SETTINGS_KEY, default={})
        merged = _deep_merge(defaults, stored if isinstance(stored, dict) else {})
        return Response(merged, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Core"],
        summary="Update system settings (Admin only)",
        description=(
            "Persists system settings JSON into `PolicySetting` for the current business date. "
            "Note: stored `PolicySetting` values are not yet used by backend services; "
            "services continue to read active policy from Django settings (`GET /api/v1/policy`)."
        ),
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
        """Persist system settings into PolicySetting (stored values are not yet used by services)."""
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


class PolicyView(APIView):
    """Read-only endpoint exposing active HRMS policy values from Django settings."""

    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Core"],
        summary="Get active HRMS policy values",
        description=(
            "Returns the read-only active company policy values enforced by HRMS services "
            "(working hours, working days, attendance thresholds and correction window, leave rules "
            "and monthly allowances, daily report cutoffs, and business timezone). "
            "Available to all authenticated users regardless of role."
        ),
        responses={
            200: PolicyResponseSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
        },
    )
    def get(self, request):
        payload = get_active_policy_snapshot()
        return Response(PolicyResponseSerializer(payload).data, status=status.HTTP_200_OK)
