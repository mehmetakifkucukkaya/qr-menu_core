"""Provider tests (D-026 — Sprint 11A).

10 tests:
1-3: Stripe Provider methods (create_intent, retrieve, refund — all mocked)
4-5: StripeProvider refund full + partial
6: StripeProvider webhook signature verify valid
7: StripeProvider webhook signature verify invalid raises
8: StripeProvider verify_webhook calls construct_event
9: IyzicoProvider raises NotImplementedError on every method
10: Provider registry returns the right provider by organisation settings
"""

from __future__ import annotations

from decimal import Decimal

import pytest

from apps.payment.providers import IyzicoProvider, StripeProvider
from apps.payment.providers.base import InvalidSignatureError
from apps.payment.tests.conftest import stripe_event, stripe_signature


pytestmark = pytest.mark.django_db


def test_stripe_create_payment_intent(mock_stripe_payment_intent, make_payment_settings, organization_a):
    make_payment_settings(organization_a)
    provider = StripeProvider(api_key="sk_test_x", webhook_secret="whsec_x", is_test_mode=True)
    intent = provider.create_payment_intent(
        amount=10, currency="TRY", metadata={"order_number": "X-1"}
    )
    assert intent.provider_payment_id == "pi_test_3Oxxxxxxxxxxxxxx"
    assert intent.client_secret.endswith("_secret_abcdef")
    assert intent.amount == 100


def test_stripe_retrieve_payment(mock_stripe_payment_intent, make_payment_settings, organization_a):
    make_payment_settings(organization_a)
    provider = StripeProvider(api_key="sk_test_x", webhook_secret="whsec_x", is_test_mode=True)
    status = provider.retrieve_payment("pi_test_3Oxxxxxxxxxxxxxx")
    assert status.status == "succeeded"
    assert status.amount_received == 100


def test_stripe_refund_full(mock_stripe_payment_intent, make_payment_settings, organization_a):
    make_payment_settings(organization_a)
    provider = StripeProvider(api_key="sk_test_x", webhook_secret="whsec_x", is_test_mode=True)
    refund = provider.refund(
        provider_payment_id="pi_test_x",
        amount=None,
        reason="admin_action",
    )
    assert refund.provider_refund_id == "re_test_3Oxxxxxxxxxxxxxx"
    assert refund.amount == 100
    assert refund.status == "succeeded"


def test_stripe_refund_partial(mock_stripe_payment_intent, make_payment_settings, organization_a):
    make_payment_settings(organization_a)
    provider = StripeProvider(api_key="sk_test_x", webhook_secret="whsec_x", is_test_mode=True)
    refund = provider.refund(
        provider_payment_id="pi_test_x",
        amount=Decimal("4.50"),
        reason="customer_request",
    )
    # 4.50 TRY is sent to Stripe as 450 minor units; the fake echoes the amount it
    # was given, so a correct conversion round-trips to 4.50. (This used to
    # assert 100, a leftover from the full-refund fixture default.)
    assert refund.amount == Decimal("4.50")


def test_stripe_webhook_signature_verify_valid():
    """A genuinely signed payload verifies (real SDK, real HMAC - nothing patched)."""
    provider = StripeProvider(api_key="sk_test_x", webhook_secret="whsec_x", is_test_mode=True)
    payload = stripe_event("evt_x", "payment_intent.succeeded", id="pi_1")
    event = provider.verify_webhook(
        payload=payload, signature_header=stripe_signature(payload, "whsec_x")
    )
    assert event.event_type == "payment_intent.succeeded"
    assert event.provider == "stripe"
    assert event.provider_event_id == "evt_x"


def test_stripe_webhook_rejects_a_signature_made_with_another_secret():
    provider = StripeProvider(api_key="sk_test_x", webhook_secret="whsec_x", is_test_mode=True)
    payload = stripe_event("evt_x", "payment_intent.succeeded", id="pi_1")
    with pytest.raises(InvalidSignatureError):
        provider.verify_webhook(
            payload=payload, signature_header=stripe_signature(payload, "whsec_attacker")
        )


def test_stripe_webhook_rejects_a_tampered_body():
    provider = StripeProvider(api_key="sk_test_x", webhook_secret="whsec_x", is_test_mode=True)
    payload = stripe_event("evt_x", "payment_intent.succeeded", id="pi_1")
    header = stripe_signature(payload, "whsec_x")
    with pytest.raises(InvalidSignatureError):
        provider.verify_webhook(payload=payload.replace(b"pi_1", b"pi_2"), signature_header=header)


def test_stripe_webhook_signature_verify_invalid_raises():
    provider = StripeProvider(api_key="sk_test_x", webhook_secret="whsec_x", is_test_mode=True)
    import stripe as stripe_module
    from unittest.mock import patch
    from stripe import SignatureVerificationError

    def bad_construct(payload, signature, secret):
        raise SignatureVerificationError("bad sig", sig_header=signature)

    with patch.object(stripe_module.Webhook, "construct_event", side_effect=bad_construct):
        with pytest.raises(InvalidSignatureError):
            provider.verify_webhook(payload=b"{}", signature_header="bad")


def test_iyzico_uses_sandbox_and_live_base_urls_and_valid_iyzwsv2_header(monkeypatch):
    """IyzicoProvider hits sandbox/live URLs with valid IYZWSv2 HMAC-SHA256 auth headers."""
    import base64
    import hashlib
    import hmac
    import httpx

    captured: list[dict] = []

    class _FakeResp:
        status_code = 200

        def json(self):
            return {
                "status": "success",
                "token": "cf_tok_1",
                "paymentPageUrl": "https://sandbox-cpp.iyzipay.com?token=cf_tok_1",
                "checkoutFormContent": "<script>checkout</script>",
            }

    def fake_post(url, *, content, headers, timeout):
        captured.append({"url": url, "content": content, "headers": headers, "timeout": timeout})
        return _FakeResp()

    monkeypatch.setattr(httpx, "post", fake_post)

    sandbox = IyzicoProvider(
        api_key="sandbox-api-key",
        webhook_secret="sandbox-secret-key",
        is_test_mode=True,
    )
    sandbox.create_payment_intent(amount=Decimal("49.90"), currency="TRY", metadata={"order_number": "ORD-1"})

    live = IyzicoProvider(
        api_key="live-api-key:live-secret-key",
        webhook_secret="",
        is_test_mode=False,
    )
    live.create_payment_intent(amount=Decimal("49.90"), currency="TRY", metadata={"order_number": "ORD-2"})

    assert captured[0]["url"] == "https://sandbox-api.iyzipay.com/payment/iyzipos/checkoutform/initialize/auth/ecom"
    assert captured[1]["url"] == "https://api.iyzipay.com/payment/iyzipos/checkoutform/initialize/auth/ecom"

    auth_header = captured[0]["headers"]["Authorization"]
    assert auth_header.startswith("IYZWSv2 ")
    decoded = base64.b64decode(auth_header.split(" ", 1)[1]).decode("utf-8")
    parts = dict(part.split(":", 1) for part in decoded.split("&"))
    rnd = captured[0]["headers"]["x-iyzi-rnd"]
    assert parts["apiKey"] == "sandbox-api-key"
    assert parts["randomKey"] == rnd
    body_str = captured[0]["content"].decode("utf-8")
    expected_sig = hmac.new(
        b"sandbox-secret-key",
        f"{rnd}/payment/iyzipos/checkoutform/initialize/auth/ecom{body_str}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    assert parts["signature"] == expected_sig


def test_iyzico_create_payment_intent_success(monkeypatch):
    import httpx

    class _FakeResp:
        status_code = 200

        def json(self):
            return {
                "status": "success",
                "token": "cf_tok_abc",
                "paymentPageUrl": "https://sandbox-cpp.iyzipay.com?token=cf_tok_abc",
                "checkoutFormContent": "<div id='iyzipay-checkout-form'></div>",
            }

    monkeypatch.setattr(httpx, "post", lambda *a, **kw: _FakeResp())
    provider = IyzicoProvider(api_key="ak", webhook_secret="sk", is_test_mode=True)
    intent = provider.create_payment_intent(
        amount=Decimal("125.50"),
        currency="TRY",
        metadata={"order_number": "ORD-125"},
    )
    assert intent.provider_payment_id == "cf_tok_abc"
    assert intent.client_secret == "https://sandbox-cpp.iyzipay.com?token=cf_tok_abc"
    assert intent.amount == Decimal("125.50")
    assert intent.currency == "TRY"
    assert intent.status == "requires_action"
    assert intent.metadata["conversation_id"] == "ORD-125"


def test_iyzico_create_payment_intent_api_failure_and_timeout_raise_unavailable(monkeypatch):
    import httpx
    from apps.payment.errors import PaymentProviderUnavailable

    provider = IyzicoProvider(api_key="ak", webhook_secret="sk", is_test_mode=True)

    class _ErrorResp:
        status_code = 200

        def json(self):
            return {
                "status": "failure",
                "errorCode": "1001",
                "errorMessage": "Kart reddedildi",
            }

    monkeypatch.setattr(httpx, "post", lambda *a, **kw: _ErrorResp())
    with pytest.raises(PaymentProviderUnavailable, match="1001"):
        provider.create_payment_intent(amount=Decimal("10.00"), currency="TRY", metadata={})

    def _timeout(*a, **kw):
        raise httpx.ReadTimeout("timed out")

    monkeypatch.setattr(httpx, "post", _timeout)
    with pytest.raises(PaymentProviderUnavailable, match="zaman aşımına"):
        provider.create_payment_intent(amount=Decimal("10.00"), currency="TRY", metadata={})


def test_iyzico_retrieve_payment_maps_success_and_failure(monkeypatch):
    import httpx

    responses = iter(
        [
            {
                "status": "success",
                "paymentStatus": "SUCCESS",
                "paidPrice": "120.00",
                "systemTime": 1700000000000,
            },
            {
                "status": "success",
                "paymentStatus": "FAILURE",
            },
        ]
    )

    class _FakeResp:
        status_code = 200

        def __init__(self, data):
            self._data = data

        def json(self):
            return self._data

    monkeypatch.setattr(httpx, "post", lambda *a, **kw: _FakeResp(next(responses)))
    provider = IyzicoProvider(api_key="ak", webhook_secret="sk", is_test_mode=True)

    ok = provider.retrieve_payment("cf_tok_ok")
    assert ok.status == "succeeded"
    assert ok.amount_received == Decimal("120.00")
    assert ok.paid_at_iso is not None

    fail = provider.retrieve_payment("cf_tok_fail")
    assert fail.status == "requires_payment_method"
    assert fail.amount_received is None
    assert fail.paid_at_iso is None


def test_iyzico_refund_resolves_token_and_calls_v2_refund(monkeypatch):
    import json
    import httpx

    calls: list[dict] = []

    class _FakeResp:
        status_code = 200

        def __init__(self, data):
            self._data = data

        def json(self):
            return self._data

    def fake_post(url, *, content, headers, timeout):
        calls.append({"url": url, "body": json.loads(content.decode("utf-8"))})
        if url.endswith("/detail"):
            return _FakeResp({"status": "success", "paymentId": "987654", "paidPrice": "80.00"})
        return _FakeResp(
            {
                "status": "success",
                "paymentId": "987654",
                "paymentTransactionId": "tx_ref_1",
                "price": "80.00",
                "systemTime": 1700000000000,
            }
        )

    monkeypatch.setattr(httpx, "post", fake_post)
    provider = IyzicoProvider(api_key="ak", webhook_secret="sk", is_test_mode=True)
    receipt = provider.refund(provider_payment_id="cf_tok_987", amount=None, reason="admin_action")

    assert len(calls) == 2
    assert calls[1]["url"].endswith("/v2/payment/refund")
    assert calls[1]["body"]["paymentId"] == "987654"
    assert calls[1]["body"]["price"] == "80.00"
    assert receipt.provider_refund_id == "tx_ref_1"
    assert receipt.amount == Decimal("80.00")
    assert receipt.status == "succeeded"


def test_iyzico_refund_direct_payment_id(monkeypatch):
    import json
    import httpx

    calls: list[dict] = []

    class _FakeResp:
        status_code = 200

        def json(self):
            return {
                "status": "success",
                "paymentId": "555123",
                "price": "25.50",
            }

    def fake_post(url, *, content, headers, timeout):
        calls.append({"url": url, "body": json.loads(content.decode("utf-8"))})
        return _FakeResp()

    monkeypatch.setattr(httpx, "post", fake_post)
    provider = IyzicoProvider(api_key="ak", webhook_secret="sk", is_test_mode=True)
    receipt = provider.refund(provider_payment_id="555123", amount=Decimal("25.50"))

    assert len(calls) == 1
    assert calls[0]["body"]["paymentId"] == "555123"
    assert receipt.amount == Decimal("25.50")


def test_iyzico_webhook_v3_verify_hpp_and_direct_valid():
    import json
    from apps.payment.tests.conftest import iyzico_v3_signature

    provider = IyzicoProvider(api_key="ak", webhook_secret="iyz_secret", is_test_mode=True)

    hpp_payload = {
        "iyziEventType": "CHECKOUT_FORM_AUTH",
        "iyziEventTime": 1700000000,
        "iyziPaymentId": "998877",
        "token": "cf_tok_hpp",
        "paymentConversationId": "ORD-77",
        "status": "SUCCESS",
    }
    hpp_event = provider.verify_webhook(
        payload=json.dumps(hpp_payload).encode("utf-8"),
        signature_header=iyzico_v3_signature(hpp_payload, "iyz_secret"),
    )
    assert hpp_event.provider == "iyzico"
    assert hpp_event.event_type == "payment_intent.succeeded"
    assert hpp_event.payload["data"]["object"]["id"] == "cf_tok_hpp"

    direct_payload = {
        "iyziEventType": "API_AUTH",
        "iyziEventTime": 1700000001,
        "paymentId": "112233",
        "paymentConversationId": "ORD-88",
        "status": "FAILURE",
    }
    direct_event = provider.verify_webhook(
        payload=json.dumps(direct_payload).encode("utf-8"),
        signature_header=iyzico_v3_signature(direct_payload, "iyz_secret"),
    )
    assert direct_event.event_type == "payment_intent.canceled"
    assert direct_event.payload["data"]["object"]["id"] == "112233"


def test_iyzico_webhook_v3_rejects_wrong_secret_tampered_body_and_missing_sig():
    import json
    from apps.payment.tests.conftest import iyzico_v3_signature

    provider = IyzicoProvider(api_key="ak", webhook_secret="iyz_secret", is_test_mode=True)
    payload_dict = {
        "iyziEventType": "CHECKOUT_FORM_AUTH",
        "iyziEventTime": 1700000000,
        "iyziPaymentId": "998877",
        "token": "cf_tok_hpp",
        "paymentConversationId": "ORD-77",
        "status": "SUCCESS",
    }
    raw = json.dumps(payload_dict).encode("utf-8")
    valid_sig = iyzico_v3_signature(payload_dict, "iyz_secret")

    with pytest.raises(InvalidSignatureError):
        provider.verify_webhook(payload=raw, signature_header="")

    with pytest.raises(InvalidSignatureError):
        provider.verify_webhook(
            payload=raw,
            signature_header=iyzico_v3_signature(payload_dict, "attacker_secret"),
        )

    tampered = json.dumps({**payload_dict, "token": "cf_tok_other"}).encode("utf-8")
    with pytest.raises(InvalidSignatureError):
        provider.verify_webhook(payload=tampered, signature_header=valid_sig)


def test_provider_registry_returns_correct_provider(make_payment_settings, organization_a):
    make_payment_settings(organization_a, provider_name="stripe")
    from apps.payment.providers.registry import get_provider_for_org

    provider = get_provider_for_org(organization_a)
    assert isinstance(provider, StripeProvider)
    assert provider.name == "stripe"
    assert provider.api_key == "sk_test_dummy_abcdef0123456789"


def test_provider_registry_raises_when_settings_disabled(organization_a):
    """If ``is_enabled=False`` the registry raises ValidationError."""
    make_payment_settings(organization_a, is_enabled=False) if False else None  # noqa
    # Recreate with disabled.
    from apps.payment.models import PaymentSettings

    PaymentSettings.objects.create(
        organization=organization_a,
        provider_name="stripe",
        is_test_mode=True,
        is_enabled=False,
    )
    from apps.payment.providers.registry import get_provider_for_org
    from django.core.exceptions import ValidationError

    with pytest.raises(ValidationError):
        get_provider_for_org(organization_a)


def test_payment_settings_api_key_encrypted_at_rest(make_payment_settings, organization_a):
    """The DB column stores ciphertext — never the plaintext key."""
    settings_obj = make_payment_settings(organization_a, api_key="sk_test_secret_xyz")

    # Decrypt via the property — must equal the original plaintext.
    assert settings_obj.api_key == "sk_test_secret_xyz"

    # The encrypted column itself is NOT the plaintext.
    assert settings_obj.api_key_encrypted != "sk_test_secret_xyz"
    assert len(settings_obj.api_key_encrypted) > 50  # Fernet tokens are long
