# D-054 — mevcut müşteri satırlarının eşleştirme anahtarını doldur, sonra
# kısmi benzersizliği ekle.
#
# Aynı numara iki eski satırda varsa (nadir), ilk satır anahtarı alır,
# diğeri boş bırakılır: kısıt migration'ı kırmasın. Boş kalan satır yalnızca
# "telefonla eşleşme" özelliğini kaybeder — hesabı ve puanı olduğu gibi durur.

from django.db import migrations, models

from apps.account.models import normalize_phone


def backfill(apps, schema_editor):
    Customer = apps.get_model("account", "Customer")
    seen: set[str] = set()
    for customer in Customer.objects.order_by("pk").iterator():
        normalized = normalize_phone(customer.phone)
        if not normalized or normalized in seen:
            Customer.objects.filter(pk=customer.pk).update(phone_normalized="")
            continue
        seen.add(normalized)
        Customer.objects.filter(pk=customer.pk).update(phone_normalized=normalized)


def clear(apps, schema_editor):
    Customer = apps.get_model("account", "Customer")
    Customer.objects.update(phone_normalized="")


class Migration(migrations.Migration):

    dependencies = [
        ("account", "0003_customer_phone_normalized_alter_customer_email"),
    ]

    operations = [
        migrations.RunPython(backfill, clear),
        migrations.AddConstraint(
            model_name="customer",
            constraint=models.UniqueConstraint(
                condition=~models.Q(phone_normalized=""),
                fields=("phone_normalized",),
                name="unique_customer_phone_normalized",
            ),
        ),
    ]
