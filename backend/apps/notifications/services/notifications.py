from collections.abc import Iterable
from datetime import timedelta
from uuid import UUID

from django.conf import settings
from django.utils import timezone

from accounts.models import User
from notifications.models import Notification


def create_notification(
    *,
    recipient: User,
    notification_type: str,
    title: str,
    message: str,
    actor: User | None = None,
    related_object_type: str = "",
    related_object_id: UUID | str | None = None,
) -> Notification | None:
    """Create a single in-app notification inside the current transaction.

    Never notifies the actor about their own action and skips inactive users.
    """
    if recipient is None or not recipient.is_active:
        return None
    if actor is not None and recipient.pk == actor.pk:
        return None

    return Notification.objects.create(
        recipient=recipient,
        type=notification_type,
        title=title.strip(),
        message=message.strip(),
        related_object_type=related_object_type,
        related_object_id=related_object_id,
    )


def notify_many(
    *,
    recipients: Iterable[User],
    notification_type: str,
    title: str,
    message: str,
    actor: User | None = None,
    related_object_type: str = "",
    related_object_id: UUID | str | None = None,
) -> list[Notification]:
    """Create notifications for multiple unique active recipients in one bulk insert.

    De-duplicates recipients within the call and never notifies `actor`.
    """
    actor_id = actor.pk if actor is not None else None
    seen_ids: set = set()
    to_create: list[Notification] = []
    cleaned_title = title.strip()
    cleaned_message = message.strip()

    for recipient in recipients:
        if recipient is None or not recipient.is_active:
            continue
        if actor_id is not None and recipient.pk == actor_id:
            continue
        if recipient.pk in seen_ids:
            continue
        seen_ids.add(recipient.pk)
        to_create.append(
            Notification(
                recipient=recipient,
                type=notification_type,
                title=cleaned_title,
                message=cleaned_message,
                related_object_type=related_object_type,
                related_object_id=related_object_id,
            )
        )

    if not to_create:
        return []
    return Notification.objects.bulk_create(to_create)


def get_unread_count(*, user: User) -> int:
    """Return the count of unread notifications for `user`."""
    return Notification.objects.filter(recipient=user, is_read=False).count()


def mark_notification_read(*, notification: Notification) -> Notification:
    """Mark a single notification as read (idempotent)."""
    if not notification.is_read:
        notification.is_read = True
        notification.read_at = timezone.now()
        notification.save(update_fields=["is_read", "read_at", "updated_at"])
    return notification


def mark_all_notifications_read(*, user: User) -> int:
    """Mark all unread notifications for `user` as read in a single UPDATE query."""
    now = timezone.now()
    return Notification.objects.filter(recipient=user, is_read=False).update(
        is_read=True,
        read_at=now,
        updated_at=now,
    )


def prune_read_notifications(
    *,
    retention_days: int | None = None,
    dry_run: bool = False,
) -> int:
    """Delete read notifications older than `retention_days`. Unread rows are never pruned."""
    days = (
        int(retention_days)
        if retention_days is not None
        else int(getattr(settings, "NOTIFICATION_RETENTION_DAYS", 90))
    )
    cutoff = timezone.now() - timedelta(days=days)
    queryset = Notification.objects.filter(is_read=True, created_at__lt=cutoff)
    if dry_run:
        return queryset.count()
    deleted_count, _ = queryset.delete()
    return deleted_count
