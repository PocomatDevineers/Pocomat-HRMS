from rest_framework import serializers

from notifications.models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = [
            "id",
            "type",
            "title",
            "message",
            "related_object_type",
            "related_object_id",
            "is_read",
            "read_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class UnreadCountResponseSerializer(serializers.Serializer):
    unread_count = serializers.IntegerField()


class ReadAllResponseSerializer(serializers.Serializer):
    marked_count = serializers.IntegerField()
