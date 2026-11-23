from rest_framework import serializers


class ErrorBodySerializer(serializers.Serializer):
    code = serializers.CharField(help_text="Machine-readable error code.")
    message = serializers.CharField(help_text="Human-readable error description.")
    details = serializers.DictField(
        child=serializers.JSONField(),
        required=False,
        help_text="Optional structured field or contextual error details.",
    )


class ErrorEnvelopeSerializer(serializers.Serializer):
    error = ErrorBodySerializer()
