from django.http import HttpRequest


def get_client_ip(request: HttpRequest | None) -> str | None:
    """Extract the client IP address from a Django/DRF request."""
    if request is None:
        return None
    forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")
