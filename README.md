# QR Menü — `qr-menu_core`

Restoran ve kafeler için çok kiracılı (multi-tenant) **QR Menü, Masa Siparişi ve Mutfak Ekranı** uygulaması.

Mimari kararlar ve geçmiş için [`DECISIONS.md`](./DECISIONS.md) dosyasına bakın.

## Teknoloji Yığını

| Katman | Seçim |
|---|---|
| Backend | Django 5.2 + Django REST Framework 3.16 (`backend/`) |
| Frontend | Next.js 14.2.35 + React 18 + Tailwind CSS + Zustand · Node 24 LTS (`apps/web/`) |
| Veritabanı | PostgreSQL 16 |
| Dağıtım | Docker Compose · Caddy · Cloudflare DNS |
| Kalite Kapısı | `scripts/release_gate.sh` (pytest + tsc + lint + unit testler + Playwright E2E) |

## Modül Durumu

### Pilot & Canlı Kullanıma Hazır Modüller
- **Public Menü (`/m/[businessSlug]` & `/m/[businessSlug]/print`):** Mobil öncelikli dijital menü, TR/EN çoklu dil + fallback, kategori navigasyonu, alerjen/diyet/mevzuat bilgileri, A4 yazdırılabilir menü çıktısı, işletme teması ve iletişim aksiyonları.
- **İşletme Yönetim Paneli (`/admin/*`):** Menü, kategori, ürün, fiyat/eski fiyat, medya kütüphanesi, tema, QR kod üretimi/indirme, analitik, denetim kaydı (`AuditEvent`) ve ekip yönetimi.
- **Rol Bazlı Erişim:** `owner`, `manager`, `staff`, `kitchen` rolleri için merkezi `RoleGateMiddleware` ve plan modüllerine göre filtrelenen admin navigasyonu; zorunlu geçici şifre değişimi ve e-postayla self-serve şifre sıfırlama (`/password/forgot`, `/password/reset`).
- **Sipariş & Mutfak Panosu (`/admin/orders`, `/admin/kitchen`):** Sepet, masa siparişi, ürün satırı notları, 3 sütunlu koyu mutfak ekranı (yoklama, sesli uyarı, wake lock, satır kilitli durum makinesi, zorunlu iptal nedeni).
- **Plan, Limit & Ajans Yönetimi:** 4 paket (`basic`, `pro`, `orders`, `ops`), özellik bayrakları, aylık kullanım sayaçları, ortak Türkçe `UpgradeNotice` (402/403), Türkçe güçlendirilmiş Django Admin ve `manage.py create_tenant`.

### Varsayılan Kapalı / Pilot Dışı / V2 Adayları
- **Self-serve kayıt (`/signup`):** `SIGNUP_ENABLED=False` ile varsayılan kapalı (pilot müşteriler ajans tarafından `create_tenant` veya Django admin üzerinden açılır).
- **Sadakat & Müşteri Hesapları (`apps/account`):** Pilot kapsamında planlarda kapalı; genel kullanıma açılmadan önce ek kiracı izolasyon sertleştirmesi planlıdır.
- **AI PDF Import & AI Çeviri (`apps/pdf_import`, `apps/translate`):** OpenAI/Anthropic entegrasyonu mevcut; kota/zaman aşımı koruması eklenene kadar pilot müşterilerde kapalı tutulur.
- **Online Ödeme (`apps/payment`):** Stripe altyapısı mevcut (`payments_enabled` varsayılan kapalı); **iyzico** adaptörü V2 placeholder (`NotImplementedError`) durumundadır.

## Repo Yapısı

```text
agency-qr-menu/
├── DECISIONS.md                    (mimari karar günlüğü: D-001..D-052)
├── Caddyfile
├── docker-compose.yml              (lokal yığın)
├── docker-compose.production.yml   (production yığın)
├── backend/                        (Django + DRF)
│   ├── config/settings/{base,local,test,production}.py
│   ├── apps/                       (18 Django uygulaması)
│   │   ├── account/ accounts/ analytics/ audit/ billing/ branches/
│   │   ├── core/ health/ media/ menu/ onboarding/ orders/
│   │   └── organizations/ payment/ pdf_import/ qr/ theme/ translate/
│   └── tests/
├── apps/web/                       (Next.js App Router)
│   ├── src/app/(public)/           (/m/[businessSlug], /account)
│   ├── src/app/(admin)/            (/admin/*, /login, /password/*)
│   ├── src/app/signup/
│   └── e2e/                        (Playwright akış testleri)
├── scripts/
│   ├── release_gate.sh             (tam doğrulama kapısı)
│   ├── validate_prod_env.sh        (.env.production doğrulayıcı)
│   ├── backup.sh / restore.sh      (Postgres + medya yedeği & geri yükleme)
│   └── smoke_test.sh
└── docs/
    ├── API_CONTRACT.md
    ├── AGENCY_RUNBOOK.md
    ├── DEPLOYMENT.md
    ├── KITCHEN_GUIDE.md
    └── TROUBLESHOOTING.md
```

## Geliştirme ve Doğrulama

```bash
# Lokal yığını ayağa kaldır
docker compose up -d --build

# Referans alerjen/etiket ve demo verisi (yalnızca DEBUG=True ortamda)
docker compose exec backend python manage.py seed_allergens_tags
docker compose exec backend python manage.py seed_demo

# Yeni pilot müşteri oluşturma
docker compose exec backend python manage.py create_tenant \
  --name "Örnek Kafe" --slug ornek-kafe --owner-email owner@example.com --plan basic

# Backend testleri ve sistem kontrolü
cd backend && python3 -m pytest -q
cd backend && python3 manage.py check

# Frontend tip kontrolü, lint ve build
cd apps/web && npm run type-check && npm run lint && npm run build

# Tam sürüm kapısı (CI ile aynı kapı; tarayıcı testleri olmadan: SKIP_E2E=1)
bash scripts/release_gate.sh
```

## Dokümantasyon

- Dağıtım ve yedekleme: [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md)
- Ajans operasyon rehberi: [`docs/AGENCY_RUNBOOK.md`](./docs/AGENCY_RUNBOOK.md)
- Mutfak ekranı rehberi: [`docs/KITCHEN_GUIDE.md`](./docs/KITCHEN_GUIDE.md)
- API sözleşmesi: [`docs/API_CONTRACT.md`](./docs/API_CONTRACT.md)
- Sorun giderme: [`docs/TROUBLESHOOTING.md`](./docs/TROUBLESHOOTING.md)

## Lisans

MIT — [`LICENSE`](./LICENSE).
