"""iyzico REST API v2/v3 payment adapter (Türkiye) — D-026.

Implements :class:`PaymentProvider` directly on top of ``httpx`` (no dependency on
the legacy ``iyzipay`` package):

* ``is_test_mode=True`` targets ``https://sandbox-api.iyzipay.com``; ``False``
  targets ``https://api.iyzipay.com``.
* Request authentication uses iyzico's **IYZWSv2** HMAC-SHA256 signature scheme
  (``Authorization: IYZWSv2 <base64>`` + ``x-iyzi-rnd`` header).
* ``create_payment_intent`` calls Checkout Form Initialize and returns the hosted
  form token + redirect URL (``paymentPageUrl``) in ``client_secret``.
* ``retrieve_payment`` queries Checkout Form Detail and normalizes iyzico states
  to canonical ``OrderPayment`` statuses.
* ``refund`` calls ``/v2/payment/refund`` (amount-based refund), automatically
  resolving a Checkout Form token to ``paymentId`` when needed.
* ``verify_webhook`` verifies ``X-IYZ-SIGNATURE-V3`` HMAC-SHA256 signatures in
  constant time and normalizes HPP and direct webhook payloads to canonical
  events (``payment_intent.succeeded`` / ``payment_intent.canceled`` /
  ``charge.refunded``).

Credentials mapping on :class:`apps.payment.models.PaymentSettings`:

* ``api_key`` → iyzico merchant ``apiKey`` (or ``"<apiKey>:<secretKey>"``).
* ``webhook_secret`` → iyzico merchant ``secretKey`` (used for both IYZWSv2
  request signing and V3 webhook HMAC verification).
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import uuid
from datetime import datetime, timezone as dt_timezone
from decimal import Decimal
from typing import Any, Optional

import httpx
from django.conf import settings

from ..errors import PaymentProviderUnavailable
from .base import (
    InvalidSignatureError,
    PaymentIntent,
    PaymentProvider,
    PaymentStatus,
    RefundReceipt,
    WebhookEvent,
)

SANDBOX_BASE_URL = "https://sandbox-api.iyzipay.com"
LIVE_BASE_URL = "https://api.iyzipay.com"

CHECKOUT_FORM_INIT_PATH = "/payment/iyzipos/checkoutform/initialize/auth/ecom"
CHECKOUT_FORM_DETAIL_PATH = "/payment/iyzipos/checkoutform/auth/ecom/detail"
REFUND_V2_PATH = "/v2/payment/refund"


def _ms_epoch_to_iso(value: Any) -> str | None:
    """Convert an iyzico millisecond epoch timestamp to a UTC ISO string."""
    if value in (None, ""):
        return None
    try:
        ms = int(value)
    except (TypeError, ValueError):
        return None
    return datetime.fromtimestamp(ms / 1000.0, tz=dt_timezone.utc).isoformat()


def _parse_decimal(value: Any) -> Decimal | None:
    if value in (None, ""):
        return None
    try:
        return Decimal(str(value))
    except Exception:  # noqa: BLE001
        return None


class IyzicoProvider(PaymentProvider):
    """Concrete iyzico REST API adapter for Turkish merchants."""

    name = "iyzico"

    def __init__(
        self,
        *,
        api_key: str = "",
        webhook_secret: str = "",
        is_test_mode: bool = True,
    ):
        raw_api = (api_key or "").strip()
        raw_secret = (webhook_secret or "").strip()
        if not raw_secret and ":" in raw_api:
            raw_api, raw_secret = raw_api.split(":", 1)
        self.api_key = raw_api.strip()
        self.secret_key = raw_secret.strip()
        self.webhook_secret = self.secret_key
        self.is_test_mode = is_test_mode
        self.base_url = SANDBOX_BASE_URL if is_test_mode else LIVE_BASE_URL
        self.timeout = float(getattr(settings, "PAYMENT_HTTP_TIMEOUT_SECONDS", 15.0))

    # -- request signing & HTTP transport ---------------------------------

    def _build_auth_headers(
        self,
        uri_path: str,
        body_str: str,
        *,
        random_key: str | None = None,
    ) -> dict[str, str]:
        """Compute iyzico ``IYZWSv2`` HMAC-SHA256 authorization headers."""
        rnd = random_key or uuid.uuid4().hex
        data_to_sign = f"{rnd}{uri_path}{body_str}"
        signature = hmac.new(
            self.secret_key.encode("utf-8"),
            data_to_sign.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        auth_raw = f"apiKey:{self.api_key}&randomKey:{rnd}&signature:{signature}"
        auth_b64 = base64.b64encode(auth_raw.encode("utf-8")).decode("ascii")
        return {
            "Authorization": f"IYZWSv2 {auth_b64}",
            "x-iyzi-rnd": rnd,
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    def _post_json(self, uri_path: str, payload: dict[str, Any]) -> dict[str, Any]:
        if not self.api_key or not self.secret_key:
            raise PaymentProviderUnavailable(
                "iyzico api_key ve secret_key (webhook_secret) yapılandırılmamış."
            )

        body_str = json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
        headers = self._build_auth_headers(uri_path, body_str)
        url = f"{self.base_url}{uri_path}"

        try:
            response = httpx.post(
                url,
                content=body_str.encode("utf-8"),
                headers=headers,
                timeout=self.timeout,
            )
        except httpx.TimeoutException as exc:
            raise PaymentProviderUnavailable(
                f"iyzico isteği zaman aşımına uğradı ({self.timeout:.0f}s): {exc}"
            ) from exc
        except httpx.HTTPError as exc:
            raise PaymentProviderUnavailable(
                f"iyzico bağlantı hatası: {exc}"
            ) from exc

        try:
            data = response.json()
        except ValueError as exc:
            raise PaymentProviderUnavailable(
                f"iyzico geçersiz JSON yanıtı döndürdü (HTTP {response.status_code})."
            ) from exc

        if not isinstance(data, dict):
            raise PaymentProviderUnavailable(
                f"iyzico beklenmeyen yanıt biçimi (HTTP {response.status_code})."
            )

        if response.status_code >= 400 or data.get("status") != "success":
            error_code = data.get("errorCode") or response.status_code
            error_message = data.get("errorMessage") or "Bilinmeyen iyzico hatası"
            raise PaymentProviderUnavailable(
                f"iyzico hatası ({error_code}): {error_message}"
            )

        return data

    # -- create -----------------------------------------------------------

    def create_payment_intent(
        self,
        *,
        amount: Decimal,
        currency: str,
        metadata: dict,
    ) -> PaymentIntent:
        price_decimal = Decimal(str(amount)).quantize(Decimal("0.01"))
        price_str = f"{price_decimal:.2f}"
        currency_upper = (currency or "TRY").upper()
        conversation_id = str(
            metadata.get("order_number")
            or metadata.get("order_id")
            or uuid.uuid4().hex
        )
        webhook_base = getattr(
            settings, "PAYMENT_WEBHOOK_BASE_URL", "http://localhost:8000"
        ).rstrip("/")
        callback_url = (
            metadata.get("callback_url")
            or f"{webhook_base}/api/v1/payment/webhooks/iyzico/"
        )

        buyer = metadata.get("buyer") or {
            "id": str(metadata.get("customer_id") or conversation_id),
            "name": str(metadata.get("customer_name") or "Misafir"),
            "surname": str(metadata.get("customer_surname") or "Müşteri"),
            "gsmNumber": str(metadata.get("customer_phone") or "+905300000000"),
            "email": str(metadata.get("customer_email") or "guest@example.com"),
            "identityNumber": "11111111111",
            "registrationAddress": "Masa Siparişi",
            "ip": str(metadata.get("client_ip") or "127.0.0.1"),
            "city": "Istanbul",
            "country": "Turkey",
        }
        address = metadata.get("address") or {
            "contactName": f"{buyer.get('name', 'Misafir')} {buyer.get('surname', 'Müşteri')}".strip(),
            "city": buyer.get("city", "Istanbul"),
            "country": buyer.get("country", "Turkey"),
            "address": buyer.get("registrationAddress", "Masa Siparişi"),
        }

        payload = {
            "locale": "tr",
            "conversationId": conversation_id,
            "price": price_str,
            "paidPrice": price_str,
            "currency": currency_upper,
            "basketId": conversation_id,
            "paymentGroup": "PRODUCT",
            "callbackUrl": callback_url,
            "buyer": buyer,
            "shippingAddress": address,
            "billingAddress": address,
            "basketItems": [
                {
                    "id": conversation_id,
                    "name": f"Sipariş {conversation_id}",
                    "category1": "Yiyecek & İçecek",
                    "itemType": "PHYSICAL",
                    "price": price_str,
                }
            ],
        }

        data = self._post_json(CHECKOUT_FORM_INIT_PATH, payload)
        token = str(data.get("token") or "")
        if not token:
            raise PaymentProviderUnavailable("iyzico yanıtında token bulunamadı.")

        payment_page_url = str(data.get("paymentPageUrl") or "")
        checkout_form_content = str(data.get("checkoutFormContent") or "")
        client_secret = payment_page_url or checkout_form_content or token

        return PaymentIntent(
            provider_payment_id=token,
            client_secret=client_secret,
            amount=price_decimal,
            currency=currency_upper,
            status="requires_action",
            metadata={
                **metadata,
                "token": token,
                "payment_page_url": payment_page_url,
                "checkout_form_content": checkout_form_content,
                "conversation_id": conversation_id,
            },
        )

    # -- retrieve ---------------------------------------------------------

    def retrieve_payment(self, provider_payment_id: str) -> PaymentStatus:
        data = self._post_json(
            CHECKOUT_FORM_DETAIL_PATH,
            {"locale": "tr", "token": provider_payment_id},
        )
        raw_status = str(data.get("paymentStatus") or "").upper()
        if raw_status == "SUCCESS":
            canonical_status = "succeeded"
        elif raw_status == "FAILURE":
            canonical_status = "requires_payment_method"
        elif raw_status == "CANCELLED":
            canonical_status = "canceled"
        else:
            canonical_status = "processing"

        amount_received = None
        paid_at_iso = None
        if canonical_status == "succeeded":
            amount_received = _parse_decimal(
                data.get("paidPrice") if data.get("paidPrice") is not None else data.get("price")
            )
            paid_at_iso = _ms_epoch_to_iso(data.get("systemTime"))

        return PaymentStatus(
            provider_payment_id=provider_payment_id,
            status=canonical_status,
            amount_received=amount_received,
            paid_at_iso=paid_at_iso,
        )

    # -- refund -----------------------------------------------------------

    def refund(
        self,
        *,
        provider_payment_id: str,
        amount: Optional[Decimal] = None,
        reason: str = "admin_action",
    ) -> RefundReceipt:
        if provider_payment_id.isdigit():
            iyzi_payment_id = provider_payment_id
            if amount is None:
                raise PaymentProviderUnavailable(
                    "iyzico paymentId ile tam iade için tutar belirtilmelidir."
                )
            refund_amount = Decimal(str(amount)).quantize(Decimal("0.01"))
        else:
            detail = self._post_json(
                CHECKOUT_FORM_DETAIL_PATH,
                {"locale": "tr", "token": provider_payment_id},
            )
            iyzi_payment_id = str(detail.get("paymentId") or "")
            if not iyzi_payment_id:
                raise PaymentProviderUnavailable(
                    "iyzico ödeme detayında paymentId bulunamadı."
                )
            if amount is not None:
                refund_amount = Decimal(str(amount)).quantize(Decimal("0.01"))
            else:
                resolved = _parse_decimal(
                    detail.get("paidPrice")
                    if detail.get("paidPrice") is not None
                    else detail.get("price")
                )
                refund_amount = (
                    resolved.quantize(Decimal("0.01"))
                    if resolved is not None
                    else Decimal("0.00")
                )

        if refund_amount <= 0:
            raise PaymentProviderUnavailable("İade tutarı sıfırdan büyük olmalıdır.")

        data = self._post_json(
            REFUND_V2_PATH,
            {
                "locale": "tr",
                "conversationId": f"refund-{iyzi_payment_id}-{uuid.uuid4().hex[:8]}",
                "paymentId": iyzi_payment_id,
                "price": f"{refund_amount:.2f}",
                "currency": "TRY",
            },
        )

        returned_amount = _parse_decimal(data.get("price")) or refund_amount
        created_at_iso = _ms_epoch_to_iso(data.get("systemTime")) or ""
        refund_id = str(
            data.get("paymentTransactionId")
            or data.get("paymentId")
            or f"iyz_ref_{iyzi_payment_id}"
        )

        return RefundReceipt(
            provider_refund_id=refund_id,
            amount=returned_amount.quantize(Decimal("0.01")),
            status="succeeded",
            reason=reason,
            created_at_iso=created_at_iso,
        )

    # -- webhook verify ---------------------------------------------------

    def verify_webhook(self, *, payload: bytes, signature_header: str) -> WebhookEvent:
        if not self.secret_key:
            raise InvalidSignatureError(
                "Webhook secret not configured for this tenant."
            )
        if not signature_header or not signature_header.strip():
            raise InvalidSignatureError("Missing iyzico webhook signature header.")

        try:
            decoded = json.loads(payload.decode("utf-8"))
        except (UnicodeDecodeError, ValueError) as exc:
            raise InvalidSignatureError(f"Invalid webhook payload: {exc}") from exc

        if not isinstance(decoded, dict):
            raise InvalidSignatureError("Invalid webhook payload type.")

        event_type = str(decoded.get("iyziEventType") or "")
        status_str = str(decoded.get("status") or "")
        conversation_id = str(decoded.get("paymentConversationId") or "")
        token = str(decoded.get("token") or "")
        iyzi_payment_id = str(decoded.get("iyziPaymentId") or "")
        payment_id = str(decoded.get("paymentId") or "")
        event_time = str(decoded.get("iyziEventTime") or "")

        if token:
            # Checkout Form / HPP V3 signature order
            key_string = (
                f"{self.secret_key}{event_type}{iyzi_payment_id}"
                f"{token}{conversation_id}{status_str}"
            )
        else:
            # Direct Payment V3 signature order
            key_string = (
                f"{self.secret_key}{event_type}{payment_id}"
                f"{conversation_id}{status_str}"
            )

        expected_sig = hmac.new(
            self.secret_key.encode("utf-8"),
            key_string.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()

        if not hmac.compare_digest(
            expected_sig.lower(), signature_header.strip().lower()
        ):
            raise InvalidSignatureError("iyzico webhook imza doğrulaması başarısız.")

        upper_event = event_type.upper()
        upper_status = status_str.upper()
        if "REFUND" in upper_event:
            canonical_type = "charge.refunded"
        elif upper_status == "SUCCESS":
            canonical_type = "payment_intent.succeeded"
        elif upper_status in {"FAILURE", "CANCELLED"}:
            canonical_type = "payment_intent.canceled"
        else:
            canonical_type = event_type or "iyzico.unknown"

        primary_id = token or iyzi_payment_id or payment_id
        provider_event_id = f"iyz_{event_type}_{primary_id}_{event_time}"

        normalized_payload = {
            **decoded,
            "data": {
                "object": {
                    "id": primary_id,
                    "iyzi_payment_id": iyzi_payment_id or payment_id,
                    "conversation_id": conversation_id,
                    "status": status_str,
                }
            },
        }

        return WebhookEvent(
            provider="iyzico",
            event_type=canonical_type,
            provider_event_id=provider_event_id,
            payload=normalized_payload,
        )
