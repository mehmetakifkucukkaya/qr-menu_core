"""Password reset by e-mail.

Why this exists
---------------
The agency runs this product as a *service*: a restaurant owner who cannot
log in used to become a support ticket, and the only way to help them was the
agency setting a temporary password by hand (Django admin → "Sahibin şifresini
sıfırla"). Every forgotten password turned into agency time.

This module turns that into a self-service button:

    POST /api/v1/auth/password/reset          → sends a one-time link
    POST /api/v1/auth/password/reset/confirm  → sets the new password

Design notes
------------
* **No account enumeration.** The request endpoint answers exactly the same
  way for an unknown e-mail, a deactivated account and a working one. The
  only answer that differs is "the mail server is not configured", which is a
  fact about the *server*, not about the account.
* **Token.** Django's own ``default_token_generator`` (HMAC over the user id,
  the password hash and the last login) with Django's standard
  ``PASSWORD_RESET_TIMEOUT``. Changing the password invalidates the token,
  so a link is single-use in practice.
* **Sessions.** Setting a new password changes the session auth hash, so every
  other open session of that user dies with it - the same behaviour as the
  agency's manual reset in ``team.reset_member_password``.
* **Audit.** The request and the completed reset are written to the audit
  feed of the business the account belongs to, so the agency can answer
  "did the owner ask for this?" without guessing.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

from .models import User

logger = logging.getLogger(__name__)

# The page the link points at. The Next.js app owns this route; the token
# never leaves the e-mail body.
RESET_PATH = "/password/reset"


@dataclass
class PasswordResetError(Exception):
    """A failure the caller should turn into a 400 with a Turkish message."""

    code: str
    message: str
    http_status: int = 400

    def __str__(self) -> str:  # pragma: no cover - debugging aid
        return f"{self.code}: {self.message}"


def email_backend_ready() -> bool:
    """Whether this installation can actually deliver a mail.

    The console backend "works" in the sense that nothing fails, but the
    message never leaves the machine - which is exactly the bug the magic-link
    flow had (ANALYSIS_1 F-04). In production the flag
    (``EMAIL_DELIVERY_ENABLED``) is derived from the SMTP host, so a server
    without a mail host answers 503 instead of pretending a mail is on its
    way: a restaurant owner waiting for a mail that never arrives is a
    support ticket we created ourselves.

    Locally the console backend prints the mail into the backend log, which
    is enough to test the whole flow by hand.
    """
    return bool(getattr(settings, "EMAIL_DELIVERY_ENABLED", False))


def _reset_url(uid: str, token: str) -> str:
    base = (getattr(settings, "PUBLIC_BASE_URL", "") or "").rstrip("/")
    return f"{base}{RESET_PATH}?uid={uid}&token={token}"


def _send_reset_email(*, user: User, uid: str, token: str) -> bool:
    """Render + send the reset mail. Returns True when it went out."""
    context = {
        "reset_url": _reset_url(uid, token),
        "email": user.email,
        "full_name": (user.full_name or "").strip(),
        "ttl_hours": int(
            getattr(settings, "PASSWORD_RESET_TIMEOUT", 259200)
        )
        // 3600,
    }
    subject = "QR Menü — Şifre sıfırlama"
    text_body = render_to_string("accounts/password_reset_email.txt", context)
    html_body = render_to_string("accounts/password_reset_email.html", context)
    message = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[user.email],
    )
    message.attach_alternative(html_body, "text/html")
    try:
        message.send(fail_silently=False)
    except Exception:
        # The endpoint must not tell the caller whether the mail failed (that
        # would be an enumeration oracle), but the operator has to know.
        logger.exception("Password-reset email to %s failed", user.email)
        return False
    return True


def _audit(user: User, action: str) -> None:
    """Write the reset into the audit feed of the user's business.

    Best-effort: an audit failure must never block a password reset.
    """
    try:
        from apps.audit.services import record_event

        from .models import Membership

        membership = (
            Membership.objects.filter(user=user, is_active=True)
            .select_related("organization")
            .order_by("id")
            .first()
        )
        if membership is None:
            logger.info("password_reset %s user_id=%s (no business)", action, user.pk)
            return
        record_event(
            organization=membership.organization,
            action="updated",
            target_type="user",
            target_id=user.pk,
            target_repr=user.email,
            payload={"change": action},
        )
    except Exception:
        logger.exception("password_reset audit failed for user_id=%s", user.pk)


def request_password_reset(*, email: str) -> bool:
    """Send a reset link if the address belongs to an active account.

    Returns True when a mail was sent. A False return is *not* an error the
    caller should show: the endpoint answers the same way either way.
    """
    email = (email or "").strip()
    if not email:
        return False

    user = User.objects.filter(email__iexact=email).first()
    if user is None or not user.is_active:
        # Unknown or deactivated account: the endpoint still answers 200.
        logger.info("password_reset_requested unknown_email=%s", email)
        return False

    # ``urlsafe_base64_encode`` already returns a plain string, so the URL
    # carries a token the browser can hand back unchanged.
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    sent = _send_reset_email(user=user, uid=uid, token=token)
    _audit(user, "password_reset_requested")
    return sent


def confirm_password_reset(*, uid: str, token: str, new_password: str) -> User:
    """Set a new password from a reset link.

    Raises :class:`PasswordResetError` for every failure the caller can
    show to the user.
    """
    uid = (uid or "").strip()
    token = (token or "").strip()
    new_password = new_password or ""

    if not uid or not token:
        raise PasswordResetError(
            "auth.reset_token_invalid",
            "Şifre sıfırlama bağlantısı geçersiz. Lütfen yeni bir bağlantı isteyin.",
        )

    try:
        user_id = force_str(urlsafe_base64_decode(uid))
        user = User.objects.filter(pk=user_id).first()
    except (ValueError, TypeError, UnicodeDecodeError):
        raise PasswordResetError(
            "auth.reset_token_invalid",
            "Şifre sıfırlama bağlantısı geçersiz. Lütfen yeni bir bağlantı isteyin.",
        ) from None

    if user is None or not default_token_generator.check_token(user, token):
        raise PasswordResetError(
            "auth.reset_token_invalid",
            "Şifre sıfırlama bağlantısı geçersiz veya süresi dolmuş. Lütfen yeni bir bağlantı isteyin.",
        )

    from django.contrib.auth.password_validation import validate_password
    from django.core.exceptions import ValidationError as DjangoValidationError

    try:
        validate_password(new_password, user)
    except DjangoValidationError as exc:
        raise PasswordResetError(
            "auth.password_invalid", " ".join(exc.messages)
        ) from None

    user.set_password(new_password)
    # The user picked the password themselves - the forced change is done.
    user.must_change_password = False
    user.save(update_fields=["password", "must_change_password"])
    _audit(user, "password_reset_completed")
    return user
