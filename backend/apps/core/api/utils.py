from django.conf import settings
from django.http import HttpRequest


def get_client_ip(request: HttpRequest | None) -> str | None:
    """Extract the client IP address respecting `REST_FRAMEWORK['NUM_PROXIES']`.

    - When `NUM_PROXIES == 0` (direct connection, default): returns `REMOTE_ADDR`,
      ignoring any client-supplied `X-Forwarded-For` header.
    - When `NUM_PROXIES > 0` (behind reverse proxies): extracts the entry at
      `[-NUM_PROXIES]` from `X-Forwarded-For`, matching DRF's throttle `get_ident()`.
    """
    if request is None:
        return None
    num_proxies = int(getattr(settings, "REST_FRAMEWORK", {}).get("NUM_PROXIES", 0) or 0)
    forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
    if num_proxies > 0 and forwarded_for:
        addrs = [addr.strip() for addr in forwarded_for.split(",") if addr.strip()]
        if addrs:
            return addrs[-min(num_proxies, len(addrs))]
    return request.META.get("REMOTE_ADDR")
