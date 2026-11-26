"""Password reset by mail — the flow that turns a forgotten password from an
agency support ticket into a self-service button.

Covers the parts that matter for a service: no account enumeration, a mail
that actually carries a working link, a token that dies after one use, a
server that says so when it cannot deliver mail, and the throttle that stops
a mail-bomb script.
"""

from __future__ import annotations

import re

import pytest
from django.core import mail
from django.urls import reverse

from apps.accounts.models import Membership, MembershipRole

pytestmark = pytest.mark.django_db

PASSWORD = "Gizli-Sifre-2026!"
NEW_PASSWORD = "Yeni-Sifre-2026!"


def _make_owner(django_user_model, org, email="owner@a.example", **extra):
    user = django_user_model.objects.create_user(
        email=email, password=PASSWORD, role="owner", **extra
    )
    Membership.objects.create(user=user, organization=org, role=MembershipRole.OWNER)
    return user


def _request_reset(api_client, email="owner@a.example"):
    return api_client.post(
        reverse("auth-password-reset-request"), {"email": email}, format="json"
    )


def _link_from_mail(message) -> str:
    match = re.search(r"uid=([A-Za-z0-9_\-]+)&token=([A-Za-z0-9\-]+)", message.body)
    assert match, f"no reset link in the mail:\n{message.body}"
    return match.group(0)


def _confirm(api_client, link: str, new_password: str = NEW_PASSWORD):
    uid, token = link.split("&token=")
    return api_client.post(
        reverse("auth-password-reset-confirm"),
        {
            "uid": uid.replace("uid=", ""),
            "token": token,
            "new_password": new_password,
        },
        format="json",
    )


def test_the_answer_is_the_same_for_a_known_and_an_unknown_address(
    api_client, django_user_model, org_a
):
    """No enumeration: the endpoint must not reveal who has an account."""
    _make_owner(django_user_model, org_a, "owner@a.example")

    known = _request_reset(api_client, "owner@a.example")
    unknown = _request_reset(api_client, "nobody@a.example")

    assert known.status_code == 200, known.content
    assert unknown.status_code == 200, unknown.content
    assert known.json()["data"] == unknown.json()["data"] == {"ok": True}
    # ... but only the real account got a mail.
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ["owner@a.example"]


def test_the_mail_carries_a_reset_link(api_client, django_user_model, org_a):
    _make_owner(django_user_model, org_a, "owner@a.example")

    _request_reset(api_client)

    message = mail.outbox[0]
    assert "Şifre sıfırlama" in message.subject
    assert "/password/reset?uid=" in message.body
    link = _link_from_mail(message)
    assert "uid=" in link and "&token=" in link


def test_the_new_password_works_and_the_old_one_does_not(
    api_client, django_user_model, org_a
):
    _make_owner(django_user_model, org_a, "owner@a.example")
    _request_reset(api_client)
    link = _link_from_mail(mail.outbox[0])

    response = _confirm(api_client, link)
    assert response.status_code == 200, response.content

    assert (
        api_client.post(
            reverse("auth-login"),
            {"email": "owner@a.example", "password": NEW_PASSWORD},
            format="json",
        ).status_code
        == 200
    )
    assert (
        api_client.post(
            reverse("auth-login"),
            {"email": "owner@a.example", "password": PASSWORD},
            format="json",
        ).status_code
        == 401
    )


def test_a_link_cannot_be_used_twice(api_client, django_user_model, org_a):
    """Changing the password invalidates the token — a forwarded mail is
    worthless."""
    _make_owner(django_user_model, org_a, "owner@a.example")
    _request_reset(api_client)
    link = _link_from_mail(mail.outbox[0])

    assert _confirm(api_client, link).status_code == 200

    second = _confirm(api_client, link)
    assert second.status_code == 400
    assert second.json()["error"]["code"] == "auth.reset_token_invalid"


def test_a_broken_link_is_rejected(api_client, django_user_model, org_a):
    _make_owner(django_user_model, org_a, "owner@a.example")
    _request_reset(api_client)
    link = _link_from_mail(mail.outbox[0])

    tampered = link[:-3] + "aaa"
    response = _confirm(api_client, tampered)
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "auth.reset_token_invalid"


def test_a_weak_password_is_rejected(api_client, django_user_model, org_a):
    _make_owner(django_user_model, org_a, "owner@a.example")
    _request_reset(api_client)
    link = _link_from_mail(mail.outbox[0])

    response = _confirm(api_client, link, new_password="123")
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "auth.password_invalid"


def test_a_deactivated_account_gets_no_mail(api_client, django_user_model, org_a):
    _make_owner(django_user_model, org_a, "owner@a.example", is_active=False)

    response = _request_reset(api_client)
    assert response.status_code == 200
    assert mail.outbox == []


def test_a_server_that_cannot_deliver_mail_says_so(api_client, settings):
    """Otherwise the owner waits for a mail that will never come."""
    settings.EMAIL_DELIVERY_ENABLED = False

    response = _request_reset(api_client)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "auth.email_unavailable"


def test_the_request_is_throttled(api_client, django_user_model, org_a):
    _make_owner(django_user_model, org_a, "owner@a.example")

    statuses = [_request_reset(api_client).status_code for _ in range(6)]

    assert statuses[:5] == [200] * 5
    assert statuses[5] == 429


def test_the_other_sessions_of_the_user_die_with_the_password(
    api_client, django_user_model, org_a
):
    """A stolen session must not survive a password reset."""
    _make_owner(django_user_model, org_a, "owner@a.example")
    api_client.post(
        reverse("auth-login"),
        {"email": "owner@a.example", "password": PASSWORD},
        format="json",
    )
    assert api_client.get("/api/v1/me").status_code == 200

    _request_reset(api_client)
    link = _link_from_mail(mail.outbox[0])
    assert _confirm(api_client, link).status_code == 200

    assert api_client.get("/api/v1/me").status_code in (401, 403)
