import logging

from rest_framework.throttling import AnonRateThrottle

logger = logging.getLogger(__name__)


class FailOpenAnonRateThrottle(AnonRateThrottle):
    """AnonRateThrottle that fails open (with a warning) if the cache backend is unreachable.

    Prevents a transient Redis outage from causing HTTP 500 errors on login or password reset.
    """

    def allow_request(self, request, view) -> bool:
        try:
            return super().allow_request(request, view)
        except Exception as exc:
            logger.warning(
                "Throttle cache unavailable for scope=%s (%s: %s); allowing request fail-open.",
                self.scope,
                type(exc).__name__,
                exc,
            )
            return True


class LoginRateThrottle(FailOpenAnonRateThrottle):
    scope = "login"


class PasswordResetRateThrottle(FailOpenAnonRateThrottle):
    scope = "password_reset"
