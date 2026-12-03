import hashlib
from django.conf import settings
from django.core.cache import cache
from django.http import JsonResponse


def get_client_ip_hash(request) -> str:
    """Returns privacy-safe SHA-256 hash of client IP."""
    xff = request.META.get("HTTP_X_FORWARDED_FOR")
    ip = xff.split(",")[0].strip() if xff else request.META.get("REMOTE_ADDR", "unknown")
    return hashlib.sha256(ip.encode("utf-8")).hexdigest()


class SecurityHeadersAndRateLimitMiddleware:
    """Adds strict CSP/Security headers and throttles POST /upload/ requests."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # IP-based Rate Limiting on upload endpoint
        if request.path == "/upload/" and request.method == "POST":
            ip_hash = get_client_ip_hash(request)
            cache_key = f"rl_upload_{ip_hash}"
            count = cache.get(cache_key, 0)

            if count >= settings.UPLOAD_RATE_LIMIT:
                # Lazy import to avoid circular app loading
                from portraits.models import SecurityAuditLog
                SecurityAuditLog.objects.create(event_type="RATE_LIMIT_HIT", ip_hash=ip_hash)
                return JsonResponse(
                    {"error": "Too many uploads. Please wait a minute and try again."},
                    status=429,
                )

            cache.set(cache_key, count + 1, timeout=settings.UPLOAD_RATE_WINDOW)

        response = self.get_response(request)

        # Strict Content Security Policy (No inline JS allowed -> XSS-Proof)
        response["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self' https://cdn.tailwindcss.com; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: blob:; "
            "connect-src 'self'; "
            "frame-ancestors 'none'; "
            "base-uri 'self';"
        )
        response["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        return response