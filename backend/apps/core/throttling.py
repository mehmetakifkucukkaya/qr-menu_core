"""Throttle helpers shared by the public read endpoints (ANALYSIS_1 F-05).

The Next.js server renders every public page by calling Django server-side.
All of those calls come from the Next container's single IP and do not carry
the visitor's address, so a plain per-IP ``AnonRateThrottle`` counts *every
visitor of every business together* and the 61st page view in a minute is an
error page.

The Next server therefore proves who it is with a shared secret
(``INTERNAL_API_TOKEN``, sent as ``X-Internal-Token``) and is exempt from the
throttles that guard **read** endpoints. Browsers and every write endpoint
(orders, magic link, signup, analytics events) keep their per-client limits.
The secret exists only in the two server environments; it is never sent to a
browser.
"""

from __future__ import annotations

import hmac

from django.conf import settings
from rest_framework.throttling import AnonRateThrottle, ScopedRateThrottle

INTERNAL_TOKEN_HEADER = "HTTP_X_INTERNAL_TOKEN"


def is_trusted_internal_request(request) -> bool:
    """True when the request carries the configured ``INTERNAL_API_TOKEN``.

    An unset (empty) server token never matches, even against an empty header.
    """
    expected = getattr(settings, "INTERNAL_API_TOKEN", "") or ""
    if not expected:
        return False
    supplied = request.META.get(INTERNAL_TOKEN_HEADER, "") or ""
    if not supplied:
        return False
    return hmac.compare_digest(supplied.encode("utf-8"), expected.encode("utf-8"))


class InternalExemptAnonRateThrottle(AnonRateThrottle):
    """``AnonRateThrottle`` that lets the trusted SSR caller through."""

    def allow_request(self, request, view):
        if is_trusted_internal_request(request):
            return True
        return super().allow_request(request, view)


def client_ip(request) -> str:
    """The originating visitor's address.

    Behind Caddy every browser shares the proxy's ``REMOTE_ADDR``, so the
    stock DRF throttle counts all visitors of all businesses together - one
    customer's five requests would lock out every other customer. Caddy
    (and Cloudflare in front of it) pass the real address in the first hop
    of ``X-Forwarded-For``.
    """
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "") or ""
    if forwarded:
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    return (request.META.get("REMOTE_ADDR", "") or "").strip()


class ClientIpScopedRateThrottle(ScopedRateThrottle):
    """``ScopedRateThrottle`` keyed on the real visitor, not on the proxy.

    Same rate as the stock throttle, but the bucket belongs to the person
    instead of to the whole installation.
    """

    def get_ident(self, request):
        return client_ip(request) or "unknown"


class EmailScopedRateThrottle(ScopedRateThrottle):
    """``ScopedRateThrottle`` keyed on the address in the request body.

    For "send me a reset link" the meaningful limit is per address: three
    mails an hour to the same account is a person who forgot their password,
    ten is a script. The IP bucket stays as the outer bound.
    """

    def get_cache_key(self, request, view):
        ident = ""
        data = getattr(request, "data", None)
        if hasattr(data, "get"):
            raw = data.get("email") or ""
            if isinstance(raw, str):
                ident = raw.strip().lower()
        if not ident:
            return super().get_cache_key(request, view)
        return self.cache_format % {"scope": self.scope, "ident": ident}
