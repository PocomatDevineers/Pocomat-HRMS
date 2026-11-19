from typing import Any

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.http import Http404
from rest_framework import exceptions as drf_exceptions
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler


class ApplicationError(Exception):
    """Base domain/service exception rendered in the standard API error envelope."""

    default_code = "application_error"
    default_message = "An application error occurred."
    default_status_code = status.HTTP_400_BAD_REQUEST

    def __init__(
        self,
        message: str | None = None,
        *,
        code: str | None = None,
        status_code: int | None = None,
        details: dict[str, Any] | None = None,
    ):
        self.message = message or self.default_message
        self.code = code or self.default_code
        self.status_code = status_code or self.default_status_code
        self.details = details if details is not None else {}
        super().__init__(self.message)


class ValidationAppError(ApplicationError):
    default_code = "validation_error"
    default_message = "Invalid input."
    default_status_code = status.HTTP_400_BAD_REQUEST


class AuthenticationAppError(ApplicationError):
    default_code = "authentication_failed"
    default_message = "Authentication failed."
    default_status_code = status.HTTP_401_UNAUTHORIZED


class PermissionDeniedAppError(ApplicationError):
    default_code = "permission_denied"
    default_message = "You do not have permission to perform this action."
    default_status_code = status.HTTP_403_FORBIDDEN


class NotFoundAppError(ApplicationError):
    default_code = "not_found"
    default_message = "The requested resource was not found."
    default_status_code = status.HTTP_404_NOT_FOUND


class ConflictAppError(ApplicationError):
    default_code = "conflict"
    default_message = "The request conflicts with the current state of the resource."
    default_status_code = status.HTTP_409_CONFLICT


def _extract_error_code(exc: drf_exceptions.APIException) -> str:
    codes = exc.get_codes()
    if isinstance(codes, str):
        return codes
    if isinstance(codes, dict):
        if "code" in codes and isinstance(codes["code"], str):
            return codes["code"]
        if isinstance(exc, drf_exceptions.ValidationError):
            return "validation_error"
        for value in codes.values():
            if isinstance(value, str):
                return value
            if isinstance(value, list) and value and isinstance(value[0], str):
                return value[0]
    if isinstance(codes, list) and codes and isinstance(codes[0], str):
        return codes[0]
    return getattr(exc, "default_code", "error")


def _extract_message_and_details(
    exc: drf_exceptions.APIException,
    response_data: Any,
) -> tuple[str, dict[str, Any]]:
    if isinstance(exc, drf_exceptions.ValidationError):
        if isinstance(response_data, dict):
            return "Invalid input.", response_data
        if isinstance(response_data, list):
            return "Invalid input.", {"non_field_errors": response_data}
        return str(response_data), {}

    if isinstance(response_data, dict):
        detail = response_data.get("detail")
        if detail is not None:
            extras = {
                k: v for k, v in response_data.items() if k not in ("detail", "code")
            }
            return str(detail), extras
        return str(exc.default_detail), response_data

    if isinstance(response_data, list) and response_data:
        return str(response_data[0]), {"errors": response_data}

    return str(exc.detail) if getattr(exc, "detail", None) else str(exc.default_detail), {}


def custom_exception_handler(exc: Exception, context: dict[str, Any]) -> Response | None:
    """Format all DRF and application exceptions into a single canonical error envelope."""
    if isinstance(exc, ApplicationError):
        return Response(
            {
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                    "details": exc.details,
                }
            },
            status=exc.status_code,
        )

    if isinstance(exc, Http404):
        return Response(
            {
                "error": {
                    "code": "not_found",
                    "message": "The requested resource was not found.",
                    "details": {},
                }
            },
            status=status.HTTP_404_NOT_FOUND,
        )

    if isinstance(exc, DjangoPermissionDenied):
        return Response(
            {
                "error": {
                    "code": "permission_denied",
                    "message": str(exc) or "You do not have permission to perform this action.",
                    "details": {},
                }
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    response = drf_exception_handler(exc, context)
    if response is None:
        return None

    if isinstance(exc, drf_exceptions.APIException):
        code = _extract_error_code(exc)
        message, details = _extract_message_and_details(exc, response.data)

        if isinstance(exc, drf_exceptions.Throttled):
            code = "rate_limit_exceeded"
            if exc.wait is not None:
                details = {**details, "retry_after_seconds": int(exc.wait)}

        response.data = {
            "error": {
                "code": code,
                "message": message,
                "details": details,
            }
        }

    return response
