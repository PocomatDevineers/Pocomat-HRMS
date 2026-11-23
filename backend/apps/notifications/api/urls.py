from django.urls import path

from notifications.api.views import (
    NotificationListView,
    NotificationMarkReadView,
    NotificationReadAllView,
    NotificationUnreadCountView,
)

urlpatterns = [
    path(
        "notifications/unread-count",
        NotificationUnreadCountView.as_view(),
        name="notifications-unread-count",
    ),
    path(
        "notifications/read-all", NotificationReadAllView.as_view(), name="notifications-read-all"
    ),
    path("notifications", NotificationListView.as_view(), name="notifications-list"),
    path(
        "notifications/<uuid:id>/read",
        NotificationMarkReadView.as_view(),
        name="notifications-mark-read",
    ),
]
