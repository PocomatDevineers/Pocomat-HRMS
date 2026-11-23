from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.api.permissions import PasswordChangeNotRequired
from core.api import ErrorEnvelopeSerializer
from notifications.api.filters import NotificationFilter
from notifications.api.serializers import (
    NotificationSerializer,
    ReadAllResponseSerializer,
    UnreadCountResponseSerializer,
)
from notifications.models import Notification
from notifications.services import (
    get_unread_count,
    mark_all_notifications_read,
    mark_notification_read,
)


class NotificationListView(generics.ListAPIView):
    serializer_class = NotificationSerializer
    filterset_class = NotificationFilter
    ordering_fields = ["created_at", "is_read", "type"]
    ordering = ["-created_at"]
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Notification.objects.none()
        return Notification.objects.filter(recipient=self.request.user)

    @extend_schema(
        tags=["Notifications"],
        summary="List current user's notifications",
        description=(
            "Returns paginated in-app notifications belonging strictly to the authenticated user, "
            "ordered by `created_at` descending by default. Supports filtering by `is_read` and `type`."
        ),
        responses={
            200: NotificationSerializer(many=True),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


class NotificationUnreadCountView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Notifications"],
        summary="Get unread notification count for current user",
        responses={
            200: UnreadCountResponseSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
        },
    )
    def get(self, request):
        count = get_unread_count(user=request.user)
        return Response({"unread_count": count}, status=status.HTTP_200_OK)


class NotificationMarkReadView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Notifications"],
        summary="Mark a single notification as read",
        description=(
            "Marks one of the current user's notifications as read (idempotent). "
            "Another user's notification ID returns `404`."
        ),
        request=None,
        responses={
            200: NotificationSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Notification not found."
            ),
        },
    )
    def post(self, request, id):
        notification = get_object_or_404(
            Notification.objects.filter(recipient=request.user),
            pk=id,
        )
        updated = mark_notification_read(notification=notification)
        return Response(NotificationSerializer(updated).data, status=status.HTTP_200_OK)


class NotificationReadAllView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired]

    @extend_schema(
        tags=["Notifications"],
        summary="Mark all unread notifications as read for current user",
        request=None,
        responses={
            200: ReadAllResponseSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
        },
    )
    def post(self, request):
        marked = mark_all_notifications_read(user=request.user)
        return Response({"marked_count": marked}, status=status.HTTP_200_OK)
