"""Misafir sipariş → müşteri kaydı (D-054).

Sipariş formu e-posta toplamaz; kimlik telefondur. Bu testler misafir
siparişin müşteri satırı açtığını, aynı numaranın farklı yazımlarının aynı
satıra düştüğünü, teslimatta puan kazandığını ve puan harcamanın hâlâ giriş
gerektirdiğini korur.
"""

from __future__ import annotations

from decimal import Decimal

import pytest

from apps.account.models import (
    Customer,
    LoyaltySettings,
    LoyaltyTransaction,
    normalize_phone,
)
from apps.orders import services
from apps.orders.models import Order

pytestmark = pytest.mark.django_db


def _place(api_client, org, item, *, name="Misafir", phone="+90 532 000 00 00", **extra):
    payload = {
        "organization_slug": org.slug,
        "customer_name": name,
        "customer_phone": phone,
        "items": [{"menu_item_id": item.id, "quantity": 1}],
    }
    payload.update(extra)
    return api_client.post("/api/v1/public/orders", data=payload, format="json")


def _order_of(response) -> Order:
    return Order.objects.get(order_number=response.json()["data"]["order_number"])


def test_a_guest_order_opens_a_customer_row(api_client, org_a, item_a):
    response = _place(api_client, org_a, item_a, name="Ayşe", phone="+90 532 000 00 00")
    assert response.status_code == 201, response.json()

    order = _order_of(response)
    assert order.customer is not None
    customer = order.customer
    assert customer.email is None
    assert customer.full_name == "Ayşe"
    assert customer.phone == "+90 532 000 00 00"
    assert customer.phone_normalized == "5320000000"


def test_the_same_number_in_another_format_reuses_the_row(api_client, org_a, item_a):
    _place(api_client, org_a, item_a, phone="+90 532 000 00 00")
    _place(api_client, org_a, item_a, phone="0532 000 00 00")
    _place(api_client, org_a, item_a, phone="5320000000")

    assert Customer.objects.count() == 1
    assert Order.objects.filter(customer__isnull=False).count() == 3


def test_a_guest_order_links_to_an_existing_account_with_the_same_phone(
    api_client, org_a, item_a
):
    account = Customer.objects.create(
        email="deniz@example.com", full_name="Deniz", phone="+90 532 444 55 66"
    )

    response = _place(api_client, org_a, item_a, name="Deniz", phone="0532 444 55 66")
    assert response.status_code == 201, response.json()

    assert _order_of(response).customer_id == account.id
    assert Customer.objects.count() == 1


def test_a_rejected_order_does_not_open_a_customer_row(api_client, org_a, item_a):
    response = api_client.post(
        "/api/v1/public/orders",
        data={
            "organization_slug": org_a.slug,
            "customer_name": "X",
            "customer_phone": "0532 000 00 00",
            "items": [{"menu_item_id": item_a.id, "quantity": 0}],
        },
        format="json",
    )
    assert response.status_code == 400
    assert Customer.objects.count() == 0


def test_the_guest_shows_up_in_the_admin_customer_list(api_client, org_a, item_a):
    _place(api_client, org_a, item_a, name="Ayşe", phone="0532 111 22 33")
    api_client.force_login(org_a.memberships.get(role="owner").user)

    response = api_client.get("/api/v1/account/admin/customers")
    assert response.status_code == 200
    rows = response.json()["data"]["results"]
    assert [r["full_name"] for r in rows] == ["Ayşe"]
    assert rows[0]["email"] is None
    assert rows[0]["phone"] == "0532 111 22 33"


def test_the_admin_list_finds_a_guest_by_the_normalized_number(api_client, org_a, item_a):
    _place(api_client, org_a, item_a, phone="+90 532 999 88 77")
    api_client.force_login(org_a.memberships.get(role="owner").user)

    response = api_client.get("/api/v1/account/admin/customers?search=5329998877")
    assert response.status_code == 200
    assert response.json()["data"]["count"] == 1


def test_a_delivered_guest_order_earns_points(api_client, org_a, item_a):
    LoyaltySettings.objects.create(
        organization=org_a,
        is_enabled=True,
        points_per_currency_unit=Decimal("1.00"),
    )
    response = _place(api_client, org_a, item_a)
    order = _order_of(response)

    for status in ("confirmed", "preparing", "ready", "delivered"):
        services.transition_status(order, status)

    txn = LoyaltyTransaction.objects.get(order=order, type="earn")
    assert txn.customer_id == order.customer_id
    assert txn.points == 45  # 45.00 TL × 1.00 puan/TL


def test_redeeming_points_still_needs_a_signed_in_customer(api_client, org_a, item_a):
    """Telefonu bilmek puan harcamaya yetmez — giriş şart (D-054)."""
    LoyaltySettings.objects.create(
        organization=org_a,
        is_enabled=True,
        points_per_currency_unit=Decimal("1.00"),
    )

    response = _place(api_client, org_a, item_a, loyalty_points_to_redeem=10)

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "loyalty.not_authenticated"
    assert Customer.objects.count() == 0


def test_a_profile_update_cannot_take_another_customers_phone():
    from apps.account.serializers import CustomerProfileUpdateSerializer

    mine = Customer.objects.create(email="a@example.com", phone="0532 000 00 01")
    Customer.objects.create(email=None, phone="0532 000 00 02")

    serializer = CustomerProfileUpdateSerializer(
        mine, data={"phone": "0532 000 00 02"}, partial=True
    )
    assert serializer.is_valid() is False
    assert "phone" in serializer.errors


def test_a_profile_update_keeps_its_own_phone():
    from apps.account.serializers import CustomerProfileUpdateSerializer

    mine = Customer.objects.create(email="a@example.com", phone="0532 000 00 01")

    serializer = CustomerProfileUpdateSerializer(
        mine, data={"phone": "+90 532 000 00 01"}, partial=True
    )
    assert serializer.is_valid(), serializer.errors


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("+90 532 000 00 00", "5320000000"),
        ("0532 000 00 00", "5320000000"),
        ("5320000000", "5320000000"),
        ("(0532) 000-00-00", "5320000000"),
        ("+1 555 010 9999", "15550109999"),
        ("", ""),
        (None, ""),
    ],
)
def test_normalize_phone(raw, expected):
    assert normalize_phone(raw) == expected
