# D-054 — misafir müşteri kimliği: e-posta nullable, telefon eşleştirme alanı.
#
# Kısıt (unique_customer_phone_normalized) bilerek burada DEĞİL: önce mevcut
# satırların phone_normalized değeri doldurulmalı (0004), yoksa kısıt eski
# veride çakışabilir.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("account", "0002_turkish_names"),
    ]

    operations = [
        migrations.AddField(
            model_name="customer",
            name="phone_normalized",
            field=models.CharField(
                blank=True,
                db_index=True,
                default="",
                help_text=(
                    "Yalnızca rakam, ülke/şehir kodu atılmış. Eşleştirme anahtarı."
                ),
                max_length=20,
            ),
        ),
        migrations.AlterField(
            model_name="customer",
            name="email",
            field=models.EmailField(
                blank=True,
                help_text=(
                    "Lowercased on save; canonical sign-in identity. "
                    "NULL = misafir müşteri (kimlik telefon)."
                ),
                max_length=254,
                null=True,
                unique=True,
            ),
        ),
    ]
