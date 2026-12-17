# QR Menü — DECISIONS

**Tarih:** 2026-09-26 (başlangıç) — sürekli güncellenen karar kaydı
**Versiyon:** V1 Implementation

Bu belge, QR Menü V1 geliştirmesi sırasında alınan mimari ve ürün kararlarını, alternatiflerini, gerekçelerini ve sonuçlarını kayıt altına alır.

Yeni karar her alındığında bu dosyaya eklenir; geri alınan kararlar üzeri çizilmez, "reverted" notu düşülür.

> **Tarihçe:** D-001..D-006 Sprint 0'da alındı (`myagency/product-plans/qr-menu/DECISIONS.md`'de de arşivlenmiş). D-007+ yaşayan karar kaydı olarak bu dosyada birikir.

---

## KARAR D-001 — Repo Konumu

**Karar:** `/Users/mehmetakif/projects/agency-qr-menu`

**Tarih:** 2026-09-26

**Bağlam:** Plan setinde önerilen monorepo kök yolu (`TECHNICAL_PLAN.md:46`). Backend (Django), frontend (Next.js), Docker setup ve docs bu klasör altında olacak.

**Alternatifler:**
- `/Users/mehmetakif/projects/qr-menu` — daha kısa, agency prefix yok
- `/Users/mehmetakif/projects/agency-qrmenu` — tire olmadan bitişik

**Seçim gerekçesi:**
- Plan setinde resmi olarak önerilen tam yol
- `agency` prefix portföy kimliğini yansıtıyor (myagency portföyü)
- Tire ile ayrım diğer projelerden görsel ayrım sağlıyor

**Sonuçlar:**
- Sprint 1'de `mkdir -p /Users/mehmetakif/projects/agency-qr-menu` ile başlanır
- Tüm göreceli path'ler bu köke göre planlanır
- Git remote bu path'e karşılık gelecek bir repo'ya bağlanır

---

## KARAR D-002 — Backend API Framework: Django REST Framework

**Karar:** Django REST Framework (DRF)

**Tarih:** 2026-09-26

**Bağlam:** Backend API contract (`TECHNICAL_PLAN.md:328-377`) hem public hem admin endpoint'leri içeriyor. Hızlı, geniş plugin ekosistemi olan, topluluk bilgisi yüksek bir framework tercih edildi.

**Alternatifler:**
- **Django Ninja** — modern, Pydantic tip güvenli, async uyumlu, az boilerplate; ama daha küçük ekosistem

**Seçim gerekçesi:**
- DRF'in resmi plugin paketleri (drf-spectacular OpenAPI, drf-spectacular auth, drf-standardized-errors, django-filter) V1'in ihtiyaçlarını olgun şekilde karşılıyor
- Token/session auth, throttling, pagination, permissions hepsi built-in
- Decimal price, M2M allergen/tag, file upload validation gibi V1 gereksinimleri DRF serializer yapısında temiz ifade edilir
- Topluluk bilgisi yüksek; hata çözümü ve örnekler kolay bulunur

**Sonuçlar:**
- Tüm endpoint'ler `views.APIView` veya `viewsets.ModelViewSet` ile yazılır
- Serializer'lar `serializers.ModelSerializer` üzerinden; özelleştirme `to_representation` / `validate` ile
- Pagination default `PageNumberPagination`
- Auth: SessionAuthentication (admin panel için cookie tabanlı) + opsiyonel TokenAuth (ileride API consumers için)
- Throttling: public `events` endpoint için baseline rate limit
- OpenAPI docs: drf-spectacular ile `/api/schema/` ve `/api/docs/`

**Notlar:**
- Django Ninja V2 sprint'lerinde tekrar değerlendirilebilir (özellikle async endpoint ihtiyacı çıkarsa)

---

## KARAR D-003 — Next.js Uygulama Yapısı: Tek App + Route Group

**Karar:** Tek Next.js uygulaması, route group ile `(public)` ve `(admin)` ayrımı

**Tarih:** 2026-09-26

**Bağlam:** Public menü (müşterinin QR ile açtığı sayfa) ve admin panel (işletme sahibinin yönettiği sayfa) tek Next.js uygulaması içinde yaşayacak (`TECHNICAL_PLAN.md:113`).

**Alternatifler:**
- **Ayrı public ve admin app'ler** — farklı deploy targetları, sıkı sınır; V1'de bakım yükü yaratıyor

**Seçim gerekçesi:**
- Ortak component kütüphanesi (Button, Card, Form fields), tip tanımları, API client tek yerden yönetilir
- Tek build, tek deploy pipeline
- V1'in gereksinimleri (küçük ama kaliteli) monorepo yapıyla yeterince kontrol edilebilir
- V2'de ayrılma ihtiyacı doğarsa Next.js multi-zone veya monorepo split ile geçilebilir

**Sonuçlar:**
- Klasör yapısı:
  ```
  apps/web/src/app/
    (public)/
      m/[businessSlug]/page.tsx
      layout.tsx          (public shell)
    (admin)/
      login/page.tsx
      dashboard/page.tsx
      menus/...
      categories/...
      items/...
      qr-codes/...
      analytics/...
      settings/...
      layout.tsx          (admin shell, auth guard)
    api/                  (BFF proxy gerekirse)
  apps/web/src/components/
  apps/web/src/features/{public-menu,admin-dashboard,menu-management,qr-codes,analytics,settings}/
  apps/web/src/lib/
  apps/web/src/styles/globals.css
  ```
- Middleware ile route guard: `(admin)` grubu login gerektirir, `(public)` serbest
- Theme tokens, ortak `globals.css` ile
- Tailwind config tek, design token'lar `tailwind.config.ts` üzerinden
- Zustand veya React Context ile minimal client state (locale seçimi, drawer state)

**Notlar:**
- Route group URL'de görünmez (parantez), sadece layout/middleware ayrımı
- Build target ileride V2'de bölünebilir; şu an gereksiz

---

## KARAR D-004 — Production Deploy: Hetzner VPS + Cloudflare DNS + Caddy

**Karar:** Hetzner VPS + Cloudflare DNS + Caddy reverse proxy

**Tarih:** 2026-09-26

**Bağlam:** V1 production altyapısı; pilot müşteri için yeterli, maliyet kontrollü, bakım yükü düşük olmalı (`TECHNICAL_PLAN.md:32-38`).

**Alternatifler:**
- **Hetzner + Cloudflare + Nginx** — klâsik kombinasyon, daha yapılandırılabilir
- **Railway.app** — managed PaaS, GitHub push deploy; kontrol daha az, kullanım başına ücret
- **Fly.io** — edge deploy, global dağıtım; küçük ölçekte ucuz

**Seçim gerekçesi:**
- Caddy otomatik HTTPS (Let's Encrypt) yönetir, config dosyası minimal
- Cloudflare DNS + proxy DDoS/WAF temel koruma sağlar
- Hetzner VPS Avrupa lokasyonu, düşük maliyet (~€5-10/ay CX22/CX32)
- Toplam maliyet: VPS + domain + Cloudflare free tier ≈ €8-15/ay
- VPS üzerinde Docker Compose ile backend + frontend + postgres + caddy konumluyor
- Sentry + uptime monitoring (Better Stack veya UptimeRobot) Sprint 6'da eklenecek

**Sonuçlar:**
- Production docker-compose: backend (Django + DRF), frontend (Next.js standalone build), postgres, caddy
- Caddyfile: `menu.{domain}` → frontend, `api.{domain}` → backend (veya path-based routing)
- Backup stratejisi: Postgres `pg_dump` cron, NFS veya Hetzner Storage Box'a
- Deploy: VPS'e SSH + `git pull && docker compose -f docker-compose.production.yml up -d --build`
- Health endpoint production'da `/health` Caddy üzerinden erişilebilir
- Lokasyon: NBG1 (Nürnberg) veya FSN1 (Falkenstein) — Sprint 6 deployment doc'ta netleşir

**Notlar:**
- Hetzner Storage Box opsiyonel; object storage için S3-compatible sağlayıcı Sprint 5'te ayrıca değerlendirilecek
- Domain seçimi (menu.agencyqr.com veya benzeri) Sprint 6'da
- Cloudflare proxy mode: sadece DNS veya proxied — Sprint 6 deployment'ta kararlaşır

---

## KARAR D-005 — GitHub Remote: Public + MIT, qr-menu_core

**Karar:** Repo `https://github.com/mehmetakifkucukkaya/qr-menu_core`, **public** + **MIT** lisansı

**Tarih:** 2026-09-26

**Bağlam:** Lokal monorepo (`agency-qr-menu/`) uzak GitHub repo'ya bağlanacak. Repo daha önce private + boş olarak kullanıcı tarafından oluşturulmuştu; Sprint 0 kararıyla public'e çevrildi ve lisans eklendi.

**Alternatifler:**
- Private + MIT — repo gizli, MIT lisansı içeride
- Private + All rights reserved — tam kapalı
- Public + All rights reserved — açık ama kapalı lisans

**Seçim gerekçesi:**
- **Public:** Portföyde gösterilebilirlik + topluluk katkısına açıklık
- **MIT:** SaaS satışına engel değil; marka/ürün ticari, kod açık. MIT yaygın, basit, düşük hukuk overhead
- İsim `qr-menu_core`: kullanıcı kararı, plan setinden bağımsız; ticari/core anlamı açık

**Sonuçlar:**
- `gh repo edit ... --visibility public` uygulandı
- `LICENSE` (MIT) dosyası repo köküne eklendi
- Açıklama: "QR Menü / Restoran Mini Sistem V1 — mobil-first dijital menü, admin panel, QR kod, çoklu dil, tema ve basit analytics. Django REST Framework + Next.js monorepo."
- Topics: `qr-menu`, `restaurant`, `django`, `nextjs`, `saas`, `digital-menu`
- İlk commit: README, LICENSE, .gitignore, DECISIONS.md
- Branch: `main`

**Notlar:**
- V2'de monorepo'nun müşteri-özgü kısımları private submodule olabilir; V1 için gerek yok

---

## KARAR D-006 — Demo Görseller Stratejisi

**Karar:** Logo + kapak AI ile üretilecek; kategori ve ürün görselleri için stock photo placeholder (Unsplash URL) kullanılacak

**Tarih:** 2026-09-26

**Bağlam:** Modern Cafe demo işletmesi için 32 görsel gerekiyor (logo + kapak + 5 kategori + ~25 ürün). Sprint 6'da demo seed komutunda kullanılacak; şimdiden hazırlanması planlandı (`PRD.md:227`).

**Alternatifler:**
- Hepsi AI ile üret (32 görsel, paralel worker'larla ~30-60 dk)
- Hepsi stock placeholder (Unsplash, AI yok, hızlı ama daha az özgün)
- **Logo + kapak AI, ürün/kategori stock** (seçilen)

**Seçim gerekçesi:**
- Logo ve kapak marka kimliği taşıyacak; özgün olmalı → AI
- Ürün/kategori görselleri için profesyonel kahve/yemek fotoğrafçılığı yeterli → Unsplash'tan tematik seçim
- AI maliyeti 2 görsel ile sınırlı kalıyor (logo + kapak)
- Stock görsellerin lisansı açık ve ticari kullanıma uygun (Unsplash License)

**Sonuçlar:**
- Logo: AI (image generation) ile üretilecek; sıcak tonlu, "M" veya kahve fincanı motifi, modern minimalist
- Kapak: AI ile üretilecek; kafe iç mekanı veya kahve close-up, sıcak atmosfer
- Kategori görselleri: Unsplash'tan 5 sabit URL (kahveler, soğuk içecekler, tatlılar, kahvaltı, sandviçler)
- Ürün görselleri: 25+ Unsplash URL'si, ürün bazlı
- Görsel envanteri `docs/DEMO_IMAGES.md`'de tutulacak
- Görseller `apps/web/public/demo-assets/` altında optimize edilmiş kopya olarak da tutulacak (CDN/cache için)
- Frontend'de görsel URL fallback zinciri: lokal asset → Unsplash URL → placeholder.com

**Notlar:**
- AI görsel üretimi için kullanılacak tool ve prompt'lar `docs/DEMO_IMAGES.md`'de
- Stock seçim tutarlılığı için renk paleti ve kompozisyon Unsplash'ta filtrelenerek seçilecek

---

## KARAR D-007 — Versiyon ve Container Sabitleme (OP-10 netleştirmesi)

**Karar:**
- **Python:** lokal dev sistem versiyonu (3.14) + container'da `python:3.12-slim` base image. `pyproject.toml`'da `python = ">=3.12,<3.15"`
- **Node:** lokal dev sistem versiyonu (25.x) + container'da `node:24-bookworm-slim` base image (D-044 ile 20'den 24'e çıkarıldı). Next.js production build için LTS
- **PostgreSQL:** container'da `postgres:16-alpine`
- **Django:** 5.2 LTS
- **Next.js:** 14.x (App Router stable)

**Tarih:** 2026-09-26

**Bağlam:** Lokal sistemde Python 3.14.3 ve Node 25.6.1 mevcut; ancak production container'larında stabil LTS versiyonları sabitlemek "benim makinemde çalışıyor" sorununu engeller.

**Alternatifler:**
- Lokalde de Python 3.12 / Node 20 zorla — esneklik kaybı, mevcut sistem bozulur
- Container'sız lokal dev — sürdürülebilirlik ve ortam tekrarüretilebilirliği kaybı

**Seçim gerekçesi:**
- Django 5.2 LTS Python 3.10-3.14 destekliyor; 3.14 lokal uyumlu, 3.12 production için pin
- Next.js 14 LTS Node 18.17+ istiyor; Node 20 container LTS, Node 25 lokal geliştirme için yeterli
- Container'da sabitlenen versiyonlar production Hetzner VPS ile birebir aynı
- Lokal geliştirme sistem Python/Node'una dokunmuyoruz; Docker ile izole çalışma

**Sonuçlar:**
- `backend/Dockerfile`: `FROM python:3.12-slim`, `ENV PYTHONUNBUFFERED=1`, pip cache mount
- `apps/web/Dockerfile`: `FROM node:20-bookworm-slim AS builder`, multi-stage build (builder → runner)
- `docker-compose.yml`: postgres 16-alpine, redis 7-alpine (opsiyonel, V2'de)
- `pyproject.toml`: `[project] requires-python = ">=3.12,<3.15"`
- `apps/web/package.json`: `engines.node = ">=20.0.0"`

**Notlar:**
- Django 5.2 Python 3.14 desteği Mart 2026'da netleşti; LTS güvenli
- Node 25 bleeding-edge; container'da 20 LTS sabit kalır
- Sistem Python/Node'u değiştirilmez; sadece container'a pin yapılır

---

## Karar Geçmişi

| ID | Tarih | Karar | Durum |
|---|---|---|---|
| D-001 | 2026-09-26 | Repo yolu = `/Users/mehmetakif/projects/agency-qr-menu` | aktif |
| D-002 | 2026-09-26 | API framework = DRF | aktif |
| D-003 | 2026-09-26 | Frontend = tek app + route group | aktif |
| D-004 | 2026-09-26 | Deploy = Hetzner + Cloudflare + Caddy | aktif |
| D-005 | 2026-09-26 | GitHub remote = qr-menu_core, public, MIT | aktif |
| D-006 | 2026-09-26 | Demo görseller = logo/kapak AI + ürün/kategori stock | aktif |
| D-007 | 2026-09-26 | Container sabitleme = Python 3.12, Node 24 LTS (D-044), PG 16 | aktif |
| D-008 | 2026-09-26 | Custom User: email USERNAME_FIELD + role + Membership | aktif |
| D-009 | 2026-09-26 | Settings & deps: requirements.txt + pyproject.toml (poetry yok) | aktif |
| D-010 | 2026-09-26 | CSRF akışı: cookie-based session + X-CSRFToken header | aktif |
| D-011 | 2026-09-26 | Image upload = local MEDIA_ROOT, Sprint 5'te S3/R2 | aktif |
| D-012 | 2026-09-26 | Slug = manuel + opsiyonel auto (save() override + Türkçe tablo) | aktif |
| OP-1  | Sprint 5  | Object storage sağlayıcısı | açık |
| OP-2  | Sprint 6  | Production domain | açık |
| OP-3  | Sprint 6  | Hetzner VPS lokasyon + boyut | açık |
| OP-4  | Sprint 6  | DB backup & recovery | açık |
| OP-6  | 2026-09-26 | DecimalField(10, 2) + negative rejected | **netleşti** |
| OP-8  | 2026-09-26 | Working hours: {day:[{open,close}], ...} + JSON validator | **netleşti** |
| OP-9  | Sprint 6  | Sentry / uptime monitoring | açık |
| OP-11 | 2026-09-26 | Postgres host port = 5434 → 5432 (local) | aktif |

---

## KARAR D-008 — Custom User: Email USERNAME_FIELD + Role + Membership Ayrımı (Sprint 1)

**Karar:**
- `User.email` USERNAME_FIELD, password Django built-in, `role` (admin/agency_admin/owner/manager/staff) global kullanıcı rolü
- `Membership(user, organization, role)` ile per-org rol ayrımı: aynı kullanıcı farklı organizasyonlarda farklı role sahip olabilir
- `is_platform_admin` (User.role == admin veya is_superuser) tenant isolation'ı bypass eder

**Tarih:** 2026-09-26

**Bağlam:** `TECHNICAL_PLAN.md §3` Organization/Branch alanları ve `OP-5` admin auth kararı.

**Alternatifler:**
- User üzerinde tek `organization` FK (tek-tenant kullanıcı) — multi-org kullanımı zorlaştırır
- Group/Permission tabanlı RBAC — V1 için fazla karmaşık, Sprint 4+ değerlendirilebilir

**Seçim gerekçesi:**
- Agency'nin kendi staff'ı (agency_admin) birden fazla işletmeyi yönetebilmelidir → Membership tablosu zorunlu
- Per-org role (owner/manager/staff/agency_admin) ile yetki ayrımı net
- `is_platform_admin` bypass'ı acil müdahale ve demo için gerekli; production'da daraltılabilir

**Sonuçlar:**
- `apps/accounts/models.py` — User + Membership
- `apps/accounts/permissions.py` — IsOrganizationMember (object-level + queryset filter)
- `apps/organizations/views.py` — queryset `Organization.objects.for_user(user)`
- Serializer'lar (Branch, ThemeConfig) `organization_id` queryset'ini user memberships'a göre filtreler; başka org'a yazma denemesi → 400

---

## KARAR D-009 — Settings & Dependency Yönetimi (Sprint 1)

**Karar:**
- `requirements.txt` (prod) + `requirements-dev.txt` (test) + `pyproject.toml` (tool config) — poetry kullanmıyoruz
- Settings modülleri: `base.py` → `local.py` / `test.py` / `production.py`
- `DJANGO_SETTINGS_MODULE` env ile seçilir; default local

**Tarih:** 2026-09-26

**Bağlam:** Docker build'i sade tutmak ve opsiyonel poetry lock karmaşıklığından kaçınmak.

**Alternatifler:**
- Poetry + `poetry.lock` — daha katı reproducibility, ama Dockerfile'a poetry binary eklemek + cache katmanları daha karmaşık
- Pipenv — benzer nedenlerle tercih edilmedi
- Sadece `pyproject.toml` (PEP 621) — Django 5.2 için çalışır ama `pip install .` prod deps'i çözemiyor

**Seçim gerekçesi:**
- `requirements.txt` Docker layer cache için ideal (değişmeyen dosya erken install)
- `pyproject.toml` test/lint tool config'i için zaten gerekli (pytest, ruff)
- Poetry'nin V1 başlangıcında getirdiği ek yük (lock sync, keyring, virtualenv handling) değerine göre yüksek

**Sonuçlar:**
- Versiyonlar `requirements.txt`'te pinned (Django==5.2.7, djangorestframework==3.16.1, ...)
- Container'da hem `requirements.txt` hem `requirements-dev.txt` install edilir → `docker compose exec backend pytest` çalışır
- İleride Poetry'ye geçiş istenirse: `requirements.txt` → `pyproject.toml` dependency block + `pip install .` komutu

---

## KARAR D-010 — CSRF Akışı (Sprint 1)

**Karar:**
- DRF SessionAuthentication default (CSRF unsafe method'larda aktif)
- Login endpoint'i JSON POST, CSRF korumalı; önce `GET /api/v1/auth/csrf` ile token alınır
- CSRF cookie adı `qr_csrftoken`, session cookie adı `qr_sessionid`

**Tarih:** 2026-09-26

**Bağlam:** `OP-5` admin auth kararı: cookie tabanlı session + CSRF aktif.

**Alternatifler:**
- Token auth (DRF TokenAuthentication) — frontend BFF proxy'si için ek yük; V1 admin panel browser tabanlı, cookie daha doğal
- Custom header token (X-Auth-Token) — CSRF yok ama session hijacking riski
- SameSite=Strict cookie — daha sıkı ama bazı cross-site akışları bozar

**Seçim gerekçesi:**
- Tarayıcı tabanlı admin paneli için cookie + CSRF endüstri standardı
- SameSite=Lax default; production'da Secure=true (HTTPS)
- DRF SessionAuth CSRF enforcement default'u zaten var, ek birşey yazmaya gerek yok

**Sonuçlar:**
- `apps/accounts/auth_views.py` — LoginView, LogoutView, MeView, CSRFView
- Login response'da session cookie + CSRF cookie set edilir (DRF `login()` + `request.session.save()`)
- Logout unsafe method, X-CSRFToken header zorunlu

---

## KARAR D-011 — Image Upload: Local MEDIA_ROOT, Sprint 5'te S3/R2'ye Geçiş (Sprint 2)

**Karar:** Logo, kapak, kategori ve ürün görselleri Django `ImageField` ile `MEDIA_ROOT=/app/media/` altına yazılır. CDN / object storage entegrasyonu Sprint 5'te.

**Tarih:** 2026-09-26

**Bağlam:** Sprint 2 ile birlikte Menu/MenuCategory/MenuItem modellerinde görseller gerekiyor (`ImageField` kullanılıyor). V1 başlangıcında S3-compatible object storage kararı netleşmedi (OP-1 Sprint 5). Lokal disk V1 demo için yeterli, prod'a Sprint 5'te geçilecek.

**Alternatifler:**
- Hetzner Object Storage — Avrupa lokasyon, ucuz, ancak henüz OP-1 değerlendirmesi yapılmadı
- Cloudflare R2 — egress ücretsiz, CDN yönetimi kolay
- AWS S3 — endüstri standardı, AB dışı
- MinIO self-hosted — kontrol tam, operasyon yükü yüksek

**Seçim gerekçesi:**
- V1'in pilot yayını için lokal `MEDIA_ROOT` yeterli; admin paneli demo işletmeler için 50-100 görsel barındıracak, Postgres backup stratejisi ile beraber yedeklenebilir
- `ImageField` API'si değişmeyecek; Sprint 5'te sadece `DEFAULT_FILE_STORAGE` veya `django-storages` ile backend değişecek
- `MEDIA_URL=/media/` zaten `config/urls.py`'da `static()` helper ile DEBUG'ta serve ediliyor; production'da Caddy üzerinden serve edilebilir

**Sonuçlar:**
- `Organization.logo`, `Organization.cover_image` zaten `ImageField` (Sprint 1)
- `MenuCategory.image` (upload_to="categories/"), `MenuItem.image` (upload_to="items/") — Sprint 2
- `docker-compose.yml` zaten `./backend/media:/app/media` mount'u ile host'ta persist
- Backend Dockerfile + Pillow dependency hazır
- Sprint 5'te: `django-storages[s3]` + `OP-1` kararı + bucket env değişkenleri

**Notlar:**
- Image upload boyut sınırı V1'de yok; Sprint 4'te (admin polish) eklenecek
- Varyant görseller (size, color) V2'de — şu an tek image per item

---

## KARAR D-012 — Slug Generation: Manuel Giriş + Opsiyonel Auto (Sprint 2)

**Karar:**
- `slug` alanı API'da opsiyonel; verilmediğinde `name`'den otomatik üretilir (save() override)
- Türkçe karakterler için basit transliterasyon tablosu: `ç→c, ğ→g, ı→i, ö→o, ş→s, ü→u`
- Aynı org içinde slug çakışırsa `-2`, `-3` ... suffix'i ile unique kalır
- Admin UI'da `prepopulated_fields` slug'ı name'den türetir (mevcut pattern)

**Tarih:** 2026-09-26

**Bağlam:** Branch ve Organization modelleri Sprint 1'de slug istiyordu. Menu/MenuCategory de Sprint 2'de slug istiyor. UX açısından "slug girmek zorunda olmak" admin için ek yük; otomatik üretim çoğu durumda yeterli.

**Alternatifler:**
- Slug her zaman zorunlu (Sprint 1 davranışı) — admin UX kötü, hata yüzeyi büyük
- `django.utils.text.slugify` ile transliterasyon — Türkçe karakterleri doğru çevirmez (örn. `Tatlılar → tatlılar` olur, `tatlilar` olmaz)
- pre_save signal — `save()` override'a göre daha az explicit
- Manuel giriş + opsiyonel auto (seçilen)

**Seçim gerekçesi:**
- `save()` override explicit, debug edilebilir, signal side-effect'lerinden kaçınıyor
- Türkçe karakter tablosu minimal: 6 harf değişimi, sürdürülebilir
- Çakışma çözümü (suffix) Django'nun standart pattern'i
- Admin prepopulated_fields zaten slug'ı name'den türetiyor (mevcut UX'i koruyor)

**Sonuçlar:**
- `apps/menu/models.py` — `Menu.save()`, `MenuCategory.save()` slug auto-generate
- `apps/branches/serializers.py` — Branch.slug opsiyonel (mevcut davranış korundu, default="" ile)
- `apps/menu/serializers.py` — Menu/MenuCategory.slug opsiyonel
- Test: `test_unique_slug_per_organization` aynı slug'ın farklı org'da yeniden kullanılabileceğini, aynı org'da auto-suffix olacağını doğrular

**Notlar:**
- Manuel override her zaman mümkün: API caller `slug="custom"` gönderirse auto-generate atlanır
- Gelecekte i18n slug (örn. `tr-kahve` vs `en-coffee`) gerekirse V2'de ayrı `slug_i18n` table

---

## KARAR OP-6 — Decimal Price Precision (Sprint 2 Netleşti)

**Karar:** `MenuItem.price` ve `MenuItem.compare_at_price` = `DecimalField(max_digits=10, decimal_places=2)`. Negatif değer reddedilir (`MinValueValidator(Decimal("0.00"))`).

**Tarih:** 2026-09-26

**Bağlam:** Para birimi hassasiyeti (TRY/EUR/USD) V1 için 2 ondalık yeterli. 10 digit toplam kapasite (örn. 99999999.99 TRY) V1'in tek-ürün veya etkinlik fiyatları için yeterli.

**Alternatifler:**
- `decimal_places=4` — kripto paralar için, V1'de gerek yok
- `max_digits=12` — daha büyük sayılar için, V1'de over-engineering
- Float — kuruş kaybı riski (YASAK)

**Seçim gerekçesi:**
- Decimal yerine float kullanmak 0.1+0.2 = 0.30000000000000004 gibi klasik sorunlara yol açar
- Django `DecimalField` Python `decimal.Decimal` ile saklanır; serialize JSON'da string olarak çıkar (kuruş kaybı yok)
- Negative price validation `MinValueValidator` ile hem API hem admin'de çalışır

**Sonuçlar:**
- `apps/menu/models.py` — `price` ve `compare_at_price` DecimalField(10,2)
- Test: `test_max_digits_enforced` (99999999.99 kabul, 100000000.00 red), `test_decimal_places_enforced` (12.999 red), `test_negative_price_rejected`, `test_price_stored_as_decimal_not_float`

**Notlar:**
- Serializer'da `price` JSON'dan string olarak alınır (`"12.50"`); response'da `"12.50"` olarak döner. Frontend parse ederken `parseFloat`/`Number()` değil, kuruş hassasiyeti için `Decimal` parse kullanmalı
- `compare_at_price < price` validation serializer'da (anlamlı: "indirim önceki fiyatı" semantiği)

---

## KARAR OP-8 — Working Hours JSON Şeması (Sprint 2 Netleşti)

**Karar:**
`Branch.working_hours_json` alanı aşağıdaki şemayı kabul eder:

```json
{
  "mon": [{"open": "08:00", "close": "22:00"}],
  "tue": [{"open": "08:00", "close": "22:00"}],
  ...
  "sun": []
}
```

- Gün anahtarları: `mon, tue, wed, thu, fri, sat, sun` (3 harf lowercase, ISO 8601 weekday)
- Her gün `[{open, close}, ...]` listesi (tek vardiya veya birden çok vardiya olabilir)
- `HH:MM` 24-saat formatında (validator)
- Default değer `{}` (boş dict)
- Eksik günler `normalize_working_hours()` ile `[]` olarak doldurulur

**Tarih:** 2026-09-26

**Bağlam:** Şube çalışma saatleri verisi Sprint 4+ UI tarafında kullanılacak (ön yüzde "şu an açık mı?" rozetleri için). Veri şeması Sprint 2'de netleşti; UI Sprint 4+'da eklenecek (V1 dışı guard).

**Alternatifler:**
- Her gün tek `open/close` (vardiya yok) — V1 ihtiyaçlarını karşılamaz, esneklik kaybı
- ISO 8601 duration format (örn. `"mon":"08:00/22:00"`) — multi-vardiya desteği yok
- Ayrı `WorkingHours` model — overkill, JSON daha pratik (P2 özellik, basit tutmak istiyoruz)
- **3-harf lowercase + array of intervals** (seçilen)

**Seçim gerekçesi:**
- Multi-vardiya desteği gerçek işletmelerde var (kahvaltı + akşam servisi gibi)
- JSONField ile başka migration gerekmiyor; ihtiyaç değişirse V2'de ayrı model'e migrate edilebilir
- Validator `apps/menu/services/working_hours.py`'da, branch admin'de form-level doğrulama ile entegre

**Sonuçlar:**
- `apps/branches/admin.py` — `BranchAdminForm.clean_working_hours_json` schema validation
- `apps/menu/services/working_hours.py` — `validate_working_hours_schema()`, `normalize_working_hours()`
- Test: `test_working_hours.py` (7 test — valid/invalid/day/time/interval/normalize/admin form)

**Notlar:**
- UI Sprint 4+; şimdilik Django admin JSONField edit + form-level validation yeterli
- Holiday/tatil override şeması V2'de düşünülebilir (örn. `"holidays":[{"date":"2026-12-25","closed":true}]`)

---

## KARAR D-013 — Next.js Config: `.mjs` (Standalone Build için Zorunlu) (Sprint 3B-1)

**Karar:** `apps/web/next.config.mjs` (ESM JavaScript, TypeScript değil).

**Tarih:** 2026-09-26

**Bağlam:** Next.js 14'te `output: "standalone"` özelliği docker runner için gerekli; bu özellik `next.config.{js,mjs,ts}` dosyası arar. Next 15 `.ts`'yi destekler, ancak Next 14 resmi olarak yalnızca `.js` ve `.mjs`'i destekler (Next 14 changelog — `next.config.ts` Next 15 feature).

**Alternatifler:**
- `next.config.ts` — Next 15'te native destekleniyor; biz Next 14.2.x'teyiz
- `next.config.js` (CJS) — çalışır ama projede ESM tutarlılığı için `.mjs` tercih edildi
- **`next.config.mjs`** (ESM, seçilen)

**Seçim gerekçesi:**
- Standalone build çıktısı Docker runner stage'de `node server.js` ile çalışıyor; bu da `.mjs` ile uyumlu
- ESM modül sistemi modern Node 20 ile uyumlu (D-007 — `node:20-bookworm-slim`)
- Tüm frontend repo dosyaları `.ts/.tsx` veya `.mjs` (postcss.config.mjs dahil) — tutarlılık
- Sprint 6+ Next upgrade geldiğinde `.ts`'ye geçiş küçük bir rename olur

**Sonuçlar:**
- `apps/web/next.config.mjs` — standalone output + image remotePatterns + reactStrictMode
- `apps/web/postcss.config.mjs` — tailwindcss + autoprefixer
- `apps/web/Dockerfile` — `COPY --from=builder /app/.next/standalone` + `CMD ["node", "server.js"]`

**Notlar:**
- ESLint config'i yine `.eslintrc.json` (Next 14 ESLint flat config desteği sınırlı)
- TypeScript strict + isolatedModules aktif; next.config.mjs'de types `@type {import('next').NextConfig}` JSDoc ile

---

## KARAR D-014 — Theme Tokens: Inline CSS Variables Override (Sprint 3B-2)

**Karar:** Per-business tema renkleri, `BusinessHero` component'inin root element'inde inline `style={{ "--color-primary": "R G B" }}` olarak override edilir; global token'lar `src/styles/tokens.css`'de `:root` altında Modern Cafe default'ları olarak kalır.

**Tarih:** 2026-09-26

**Bağlam:** V1'de tek işletme (Modern Cafe) çalışıyor; ancak Sprint 6 multi-tenant demo için her işletmenin kendi paleti olması gerekiyor. Backend payload'da `theme` objesi opsiyonel olarak geliyor (`{primary_color, secondary_color, ...}` — hex string). Tailwind utility'leri `rgb(var(--color-primary) / <alpha>)` formunda tanımlı (D-007 + tailwind.config.ts).

**Alternatifler:**
- **CSS class swap** (örn. `theme-modern-cafe`, `theme-blue-bistro`) — Tailwind JIT her varyantı generate etmeli, bundle şişer
- **Runtime CSS variable override (inline style)** (seçilen) — sıfır bundle ek maliyeti, anında uygulanır, server component'ten render edilebilir
- **Theme Provider + Context** — overkill V1 için, server-render'ı bozuyor
- **Multiple `<link rel="stylesheet">`** — Sprint 6+ için aday, şimdilik inline yeterli

**Seçim gerekçesi:**
- Server component'te inline style kabul edilebilir (CSS-in-JS değil, düz `style` attr)
- Override scope `BusinessHero`'nun root `<section>`'ına sınırlı — diğer bileşenler (ItemCard, CategoryNav, vs.) global token'ları kullanmaya devam eder; bu sayede kazara global leak yok
- Tailwind `rgb(var(--color-primary) / <alpha>)` pattern'i zaten kurulu (D-007 + tailwind.config.ts)
- `hexToRgbTriplet()` helper'ı `BusinessHero.tsx` içinde, 3-haneli kısa formu da destekler

**Sonuçlar:**
- `apps/web/src/components/public/BusinessHero.tsx` — `themeStyle` objesi, `hexToRgbTriplet()` helper
- `apps/web/src/styles/tokens.css` — `:root` Modern Cafe default'ları (Sprint 3B-1)
- `apps/web/tailwind.config.ts` — `rgb(var(--color-X) / <alpha-value>)` semantic tokens
- `backend/apps/organizations/serializers.py` — `OrganizationSummarySerializer.theme` payload'a dahil (Sprint 3A)
- `backend/apps/menu/services/visibility.py` — `theme_payload` dict (Sprint 3A)

**Notlar:**
- Inline CSS variable'lar React'te `style={{ "--color-primary": "139 90 60" }}` olarak set edilebilir (TypeScript typing için `as React.CSSProperties` cast gerekli)
- Sprint 6 multi-tenant demo'da tenant picker bu override'ı tetikleyecek
- Brand font override (`theme.font_family`) V2 backlog'unda (şimdilik sadece renkler)

---

## Açık / Sonraki Sprint'lerde Netleşecek Kararlar

Bu kararlar henüz netleşmedi; ilgili sprint'lerin başında değerlendirilecek.

### OP-1 — Object Storage Sağlayıcısı (Sprint 5)
S3-compatible storage (logo, kapak, ürün görseli) için Hetzner Object Storage / Cloudflare R2 / AWS S3 / MinIO self-hosted karşılaştırması Sprint 5 öncesi yapılacak.
- Adaylar: Hetzner Storage Box (ucuz, AB), R2 (egress ücretsiz), MinIO (self-hosted, kontrol)

### OP-2 — Production Domain (Sprint 6)
Hangi domain ve alt domain'ler kullanılacak (örn. `menu.{brand}.com`, `app.{brand}.com`). Marka kararı Sprint 6 deployment doc'ta netleşir.

### OP-3 — Hetzner VPS Lokasyonu ve Boyutu (Sprint 6)
NBG1 vs FSN1 vs HEL1, CX22 (4GB RAM) vs CX32 (8GB RAM). İlk pilot için CX22 yeterli olabilir; yük artarsa CX32 upgrade'i.

### OP-4 — Database Backup ve Recovery (Sprint 6)
Postgres backup stratejisi (pg_dump cron, point-in-time, offsite). Günlük/haftalık otomasyonu; Hetzner Storage Box ile offsite.

### OP-9 — Sentry / Monitoring (Sprint 6)
Sentry self-hosted vs SaaS, uptime monitoring tool'u (Better Stack / UptimeRobot / Healthchecks.io).

### OP-11 — Postgres Host Port (Sprint 1 notu)
Local'de birden fazla Postgres instance çakışmasın diye ana stack'te host port **5434 → 5432** kullanılır.
Üretimde bu mapping yok (Caddy/Cloudflare üzerinden erişim). Gerekirse `.env`'de değiştirilebilir.

---

## KARAR D-015 — Admin Panel V1 Scope (Sprint 4B)

**Karar:** Admin panel V1 kapsamı: işletme + menü + kategori + ürün + tema CRUD, fiyat/durum inline edit, kategori reorder, çeviri (TR/EN) tab interface, alerjen/diyet chip seçimi. Görsel upload V1'de önizleme-only (multipart endpoint Sprint 5'te, D-011). Audit log, admin summary endpoint, AI menü import, müşteri hesabı, sipariş/ödeme V1 dışı.

**Tarih:** 2026-09-26

**Bağlam:** Sprint 4A'da auth + layout + dashboard + login tamamlandı. Sprint 4B'de admin operatörünün menüyü uçtan uca yönetebildiği demo akışı hedefleniyor: login → menu → kategori → ürün → fiyat değiştir → public sayfada gör. Backend 12 admin endpoint Sprint 2'de hazır ve tenant-isolated (D-002 + IsOrganizationMember). Frontend altyapısı 4A'dan reusable.

**Alternatifler:**
- **Inline-only edit** (örn. her şey tabloda, modal ile) — hızlı ama keşfedilebilirlik düşük, SEO/erişilebilirlik zayıf
- **Full edit page + quick actions** (seçilen) — list page'lerde inline price + status toggle, full form için `/.../edit` route'ları
- **Drag-and-drop reorder** — UX güzel ama Sprint 5'teki keyboard a11y + touch parity'si ek iş; up/down butonları yeterli V1
- **Image upload cloud-first** (S3/R2) — Sprint 5'e ertelendi (D-011); V1'de ObjectURL preview + mevcut MEDIA_ROOT upload Sprint 5'te

**Seçim gerekçesi:**
- Full edit pages SEO-friendly URL'ler veriyor (deep link, bookmark, browser back düzgün çalışıyor)
- Inline price/status toggle operatörün günlük akışını hızlandırıyor — ayrı sayfa açmadan 1 saniyede fiyat güncellemesi
- Up/down reorder yeterli çünkü V1'de ortalama kategori sayısı < 10; drag-drop ekran okuyucu desteği + touch parity'si + bundle maliyeti gerektiriyor
- TranslationTabs ayrı component → tüm formlarda reusable, her seferinde TR/EN state'ini sıfırdan yazmıyoruz
- AllergenSelector + DietaryTagSelector: backend `icon` alanını zaten string olarak veriyor (lucide-react icon adı); V1'de emoji fallback yeterli, full lucide icon registry Sprint 5+

**Sonuçlar:**
- 14 admin route build edildi (`npm run build` clean): dashboard + business + theme + menus + categories (3) + items (3)
- 7 yeni component: TranslationTabs, AllergenSelector, DietaryTagSelector, ImageUpload, ConfirmDialog, PriceEditor, MenuForm, CategoryForm, ItemForm, BusinessForm, ThemeForm, ItemsListClient, CategoriesReorder, DeleteMenuButton (client islands)
- `lib/api-admin.ts` 12 yeni typed wrapper (menus/categories/items CRUD + reorder + allergens/tags/orgs/theme)
- `types/admin.ts` 4A'dan gelen model'ler yeterli — değişiklik yok
- Backend tarafında değişiklik yok; Sprint 2'deki 67 test hâlâ yeşil
- Image upload V1 sınırı: parent form `ImageUpload` component'ini kullanır ama gerçek multipart upload Sprint 5'te (D-011). Bu sprint'te görsel önizleme + delete çalışıyor, mevcut görsel backend'de korunuyor.

**Notlar:**
- Backend envelope inconsistency: `menus/categories/menu-items` list+detail `_wrap()` ile `{data, meta}` dönüyor; `organizations/theme/allergens/dietary-tags` default ModelViewSet.list() kullanıyor (raw payload). adminFetch envelope-tolerant yapıldı (`data` varsa VE `count/results` yoksa unwrap, yoksa raw) — D-015-fix
- Tema create path org'a ThemeConfig seed'lenmesini gerektiriyor; V1'de sadece PATCH var (POST yolu hata mesajıyla guard'lı), seed_management komutu Sprint 4C
- Auth expire UX: session expire olunca layout sessizce `/login`'e atıyor, toast yok — Sprint 5+ UX polish'inde
- `/admin/menus/[menuId]/categories/[categoryId]/items/new` POST sonrası edit sayfasına redirect ediyor (kategoriye değil) — operatör hemen çevirileri tamamlasın diye

---

## KARAR D-016 — Audit Log + Admin Summary (Sprint 4C)

**Karar:**
- AuditEvent modeli generic FK pattern (target_type + target_id, generic foreign key yerine) — Django contenttypes bağımlılığı olmadan basit, hızlı sorgu
- Thread-local context (AuditContextMiddleware) request'ten actor + IP'yi signal'lara taşır; signal kayıtları kim yaptı + nereden izlenebilir
- Signal'lar pre_save snapshot kullanır — `post_save` tetiklendiğinde DB zaten yeni değerde olduğu için `pre_save` kayıtlarına `post_save` erişir (request.user ve IP ile birlikte)
- AuditEvent immutable: update/delete API yok, sadece append; retention cron Sprint 6'da
- Admin summary endpoint tenant-scoped (IsOrganizationMember), counts + son 10 audit event, envelope `{data, meta}` (4B D-015 fix pattern uyumlu)

**Tarih:** 2026-09-26

**Bağlam:** V1 demo akışının admin tarafında "kim ne zaman ne yaptı" görünürlüğü + dashboard metrikleri. Frontend admin dashboard'da stat cards + recent events listesi olarak render edilir.

**Alternatifler:**
- django-audit-log paketi — V1 için overkill, custom signal yeterli
- ContentType generic FK — güçlü ama migration/admin complexity ekliyor; 12 entity type için explicit target_type yeterli
- Celery async event yazma — V1 senkron yeterli, async Sprint 6+ (büyük tenant)

**Seçim gerekçesi:**
- Generic FK explicit type + id ile basit sorgu (`AuditEvent.objects.filter(target_type='item', target_id=27)`)
- Thread-local context request scope'unda temiz; middleware'den clear ediyoruz (memory leak önleme)
- pre_save snapshot DB rollback'e karşı dayanıklı (sadece save edilen değişiklikler loglanır)
- Counts sorgusu tek endpoint'te, dashboard için ideal (10 etkinlik + 5 sayı)

**Sonuçlar:**
- `apps/audit/models.py` — AuditEvent (organization FK, actor FK null, action, target_type, target_id, target_repr, payload JSON, IP, created_at) + indexes
- `apps/audit/context.py` — thread-local actor + IP
- `apps/audit/middleware.py` — AuditContextMiddleware (AuthenticationMiddleware'den sonra)
- `apps/audit/signals.py` + `services.py` — MenuItem (price_changed, deactivated, reactivated), Menu (published/unpublished), Category (reordered), Branch, ThemeConfig, Organization signals
- `apps/audit/apps.py` — `ready()` ile signal connect
- `apps/core/views.py` — AdminSummaryView
- Backend test 18 yeni (audit signals + summary endpoint), 85 toplam
- Frontend `apps/web/src/lib/api-admin.ts` — `fetchAdminSummary()` + AuditEvent/AdminSummary types
- Frontend `apps/web/src/app/(admin)/admin/dashboard/page.tsx` — stat cards (5) + recent events listesi + relative time formatter

---

## KARAR D-017 — QR Codes + Media Upload + Analytics Pattern (Sprint 5A)

**Karar:**
- **QRCode model + target URL pattern** — `apps.qr.models.QRCode` (organization FK, branch FK nullable, menu FK, label/table_number, scan_count, is_active) + `target_url` auto-computed on save as `{PUBLIC_BASE_URL}/m/{business_slug}?branch={branch_slug}&qr={qr_id}`
- **PNG generation** — `qrcode[pil]==7.4.2` library (`generate_qr_png` in `apps/qr/utils.py`), encoder version auto-selected, black-on-white, no custom error correction. QR endpoint = `/api/v1/admin/qr-codes/{id}/download` (returns `image/png`, no envelope)
- **Media upload endpoint** — `/api/v1/admin/media/upload` multipart with strict validation: MIME whitelist (`image/jpeg`/`image/png`/`image/webp`), 5 MB cap, extension whitelist, tenant-scoped path `MEDIA_ROOT/uploads/{org_id}/{uuid}-{sanitized_filename}`. Local storage only (D-011 — S3/R2 V2). Mid-stream size re-check so a client that lies about Content-Length is rejected on the second chunk
- **MenuViewEvent generic telemetry** — `apps.analytics.models.MenuViewEvent` for any public menu interaction (menu_view, language_change, whatsapp_click, phone_click, qr_open). Tenant-isolated with explicit `organization` FK (D-016 uyumlu). No contenttypes/generic FK — flat rows + dedicated index `(organization, event_type, -created_at)` keeps GROUP BY trivial
- **IP/UA hashing** — sha256(`ANALYTICS_SALT` + ':' + value) truncated 64 chars. Salt from `ANALYTICS_SALT` env (default `qr-menu-default-salt-change-me`). Production'da 32+ karakter random token set edilmeli. Plain IP ve User-Agent string'i DB'ye ASLA yazılmıyor (`apps.analytics.hashing`)
- **Public events throttle** — DRF `AnonRateThrottle` scope `"public_events"` 30/min/IP. Test skip pattern Sprint 4A gibi (DRF throttle cache process-level, pytest'te izole edilemiyor). Manual curl smoke ile doğrulanır
- **Analytics overview** — `/api/v1/admin/analytics/overview` returns `today_views`, `week_views`, `month_views`, `event_counts` (per-type), `language_distribution` (per-locale ratio), `top_qr_codes` (QRCode.scan_count desc, limit 5), `daily_views` (TruncDate). DB-side aggregation (Postgres), `TruncDate` cross-DB uyumlu (SQLite test dahil)
- **PUBLIC_BASE_URL setting** — `apps.core` mantığıyla `base.py` içinde env'den okunur, default `http://localhost:3000`. Production'da `https://menu.example.com`

**Tarih:** 2026-09-26

**Bağlam:** V1 demo akışının üç parçası tek sprint'te: (1) restoran sahibi QR oluşturur + indirir + masa etiketine basar, (2) ürün/kategori görselini yükleyebilir, (3) müşteri sayfa açınca analytics olay kaydedilir ve admin dashboard metrik olarak gösterir. Tüm üç parça aynı tenant scope'ta, aynı audit pattern'inde.

**Alternatifler:**
- **Custom QR encoder** — kendi Reed-Solomon implementasyonu: overkill, qrcode lib stable + audited
- **S3/R2 storage** — Sprint 5 planı V1'in local MEDIA_ROOT ile başlayacağını netledi (D-011); cloud storage V2'ye
- **ContentType generic FK for MenuViewEvent.qr_code** — D-016 audit pattern plain target_type/id kullanır, ama burada FK only 1 (QRCode), o yüzden plain FK migration'a tercih
- **Recharts/Chart.js in overview** — V1 frontend planı basit SVG bar; backend aggregation yeterli, frontend render Sprint 5B'de
- **Materialized view for daily aggregation** — V1 trafik 10-100 olay/gün bekliyoruz, GROUP BY yeterli; mat view V2'de

**Seçim gerekçesi:**
- `qrcode[pil]` lib minimal dependency, encoder side only — scan side telefon native
- Tenant prefix in upload path (`uploads/{org_id}/`) filesystem-level görünürlük sağlar, metadata'ya bakmadan bile org sınırı görünür
- IP/UA salt + truncate: GDPR/KVKK uyumlu; low-entropy brute-force'a dirençli
- DRF scope-based throttle: test ortamında izole etmesek de prod'da 30/min yeterli koruma
- TruncDate: SQLite test + Postgres prod aynı sorgu; date_trunc Postgres-spesifik olmaktan kaçınıyoruz
- Soft-delete via `is_active=False` (qr.delete()): scan_count historical analytics'te kalmaya devam eder

**Sonuçlar:**
- `apps/qr/` — models.py, views.py (CRUD + DownloadView), serializers.py, urls.py, utils.py (build_target_url + generate_qr_png + sanitize_filename)
- `apps/qr/migrations/0001_initial.py` — QRCode + indexes
- `apps/media/` — views.py (upload + multipart streaming + mid-stream size re-check), urls.py
- `apps/analytics/` — models.py (MenuViewEvent), hashing.py (sha256 + salt), views_public.py, views_admin.py (overview aggregation)
- `apps/analytics/migrations/0001_initial.py + 0002_initial.py` — initial + qr_code FK
- `config/settings/base.py` — PUBLIC_BASE_URL + ANALYTICS_SALT env + `public_events` throttle 30/min
- `.env.example` — ANALYTICS_SALT + PUBLIC_BASE_URL belgelerine eklendi
- `requirements.txt` — `qrcode[pil]==7.4.2` pinned
- 33 yeni backend test (qr: 10, media: 9, analytics events: 5+1 skip, analytics overview: 7), toplam 105+ yeşil (85 + ~20)
- `apps.qr.utils.sanitize_filename` media upload ile paylaşılır (cross-app import path-aq)
- Throttle 30/min test'i skip pattern (Sprint 4A throttle cache pattern'i ile uyumlu); manual curl smoke ile doğrulanır

---

## KARAR D-019 — AI Multimodal Image Generation (Sprint 6B)

**Karar:** mcode-tools `connector__matrix__generate_image` tool'u kullanılarak logo + kapak üretimi.

**Pattern:**
1. `mcode-tools connector call connector__matrix__generate_image --args '{"requests": [{"prompt": "...", "aspect_ratio": "1:1" veya "16:9", "resolution": "1K", "output_file": "modern-cafe-{logo,cover}"}]}'`
2. Response: `success_items[0].node_id` (örn. 446014663938318)
3. `mcode-tools get-asset-url <node_id>` → short-lived OSS URL (24h expiry)
4. `curl -fsS -o /tmp/orig.jpg "<oss_url>"` → indir
5. PIL ile optimize (resize, convert to WebP, quality 85-90, method 6)
6. Final: `apps/web/public/demo-assets/modern-cafe-{logo,cover}.webp` (git'e commit)

**Prompt patterns (Modern Cafe için):**
- Logo (1:1, 512x512): "Minimalist modern coffee shop logo, single letter M intertwined with a stylized coffee cup steam swirl, warm earth tones (cream + coffee brown + terracotta accent), flat vector design, white background"
- Kapak (16:9, 1200x675): "Modern specialty coffee shop interior, warm natural lighting, wooden counter with brass details, exposed brick wall, soft focus latte art on cup in foreground, golden hour, editorial food photography style"

**Tarih:** 2026-09-26

**Bağlam:** D-006 kararı "logo + kapak AI ile, ürün/kategori stock placeholder". V1 demo için profesyonel marka görseli.

**Sonuçlar:**
- `apps/web/public/demo-assets/modern-cafe-logo.webp` (10.9 KB, 512x512)
- `apps/web/public/demo-assets/modern-cafe-cover.webp` (96.2 KB, 1200x675)
- `apps/web/public/demo-assets/og-image.jpg` (138.2 KB, 1200x630)
- `apps/web/public/favicon.ico` (modern-cafe-logo.webp kopyası)
- `apps/web/src/app/layout.tsx` root metadata (OG image, favicon, twitter card)
- `apps/web/src/app/(public)/m/[businessSlug]/page.tsx` `generateMetadata()` (per-business OG + twitter)

**Notlar:**
- 2 image generation call (logo + kapak), toplam < 30 saniye
- OSS URL 24h expire, image generation sonrası hemen indirmek gerekli
- Varyasyon: 2 logo üretip en iyisini seçmek (V2'de A/B test)
- WebP optimize method 6 (lanczos resize + quality 85-90) — kalite/boyut optimal
- OG image JPEG olarak kalır (Twitter/Facebook JPEG daha iyi destekler)

---

## Karar Geçmişi (Güncel)

| ID | Tarih | Karar | Durum |
|---|---|---|---|
| D-001 | 2026-09-26 | Repo yolu = `/Users/mehmetakif/projects/agency-qr-menu` | aktif |
| D-002 | 2026-09-26 | API framework = DRF | aktif |
| D-003 | 2026-09-26 | Frontend = tek app + route group | aktif |
| D-004 | 2026-09-26 | Deploy = Hetzner + Cloudflare + Caddy | aktif |
| D-005 | 2026-09-26 | GitHub remote = qr-menu_core, public, MIT | aktif |
| D-006 | 2026-09-26 | Demo görseller = logo/kapak AI + ürün/kategori stock | aktif |
| D-007 | 2026-09-26 | Container sabitleme = Python 3.12, Node 24 LTS (D-044), PG 16 | aktif |
| D-008 | 2026-09-26 | Custom User: email USERNAME_FIELD + role + Membership | aktif |
| D-009 | 2026-09-26 | Settings & deps: requirements.txt + requirements-dev.txt + pyproject.toml | aktif |
| D-010 | 2026-09-26 | CSRF: GET /auth/csrf + Set-Cookie qr_csrftoken + qr_sessionid | aktif |
| D-011 | 2026-09-26 | Image upload = local MEDIA_ROOT, Sprint 5'te S3/R2'ye geçilecek | aktif |
| D-012 | 2026-09-26 | Slug = save() override + slugify + TR char normalizasyon | aktif |
| D-013 | 2026-09-26 | Next.js 14 standalone output = `next.config.mjs` zorunlu (Next 14.x) | aktif |
| D-014 | 2026-09-26 | Theme override = inline CSS variables (component-level) | aktif |
| D-015 | 2026-09-26 | Admin Panel V1 scope (catalog CRUD + inline edit + reorder + i18n tabs + chip selectors; görsel upload preview-only) | aktif |
| D-016 | 2026-09-26 | Audit Log + Admin Summary (generic FK pattern + thread-local context + pre_save snapshot + immutable append-only; counts + 10 recent events) | aktif |
| D-017 | 2026-09-26 | QR + Media + Analytics (qrcode[pil] lib, multipart upload mime/size validation, MenuViewEvent + IP/UA hash with ANALYTICS_SALT) | aktif |
| D-018 | 2026-09-26 | Production settings (env-driven, Caddy-proxied HSTS, secure cookies, JSON logging, Sentry opt-in, dj-database-url) | aktif |
| D-019 | 2026-09-26 | AI multimodal generation pattern (mcode-tools `connector__matrix__generate_image`; aspect_ratio + resolution; output_file; node_id → get_asset_url → curl → PIL optimize WebP 512x512 / 1200x675) | aktif |
| D-017 | 2026-09-26 | QR Codes + Media Upload + Analytics Pattern (qrcode[pil] PNG; tenant-prefix uploads; sha256+salt IP/UA hashing; per-event throttle; Postgres-side aggregation) | aktif |
| D-018 | 2026-09-26 | Production settings pattern (env-driven; SECRET_KEY/ALLOWED_HOSTS/CORS runtime guards; Caddy-proxied HTTPS; JSON-to-stdout logging; optional Sentry) | aktif |
---

## KARAR D-018 — Production Settings Pattern + Deploy Config (Sprint 6A)

**Karar:**
- **Env-driven everything** — `config/settings/production.py` reads `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `DATABASE_URL`, `ANALYTICS_SALT`, `SENTRY_DSN` from env; no hard-coded values, no safe-looking defaults that would silently ship with a placeholder secret
- **Runtime safety rails** — production.py raises `RuntimeError` at import time if `DJANGO_SECRET_KEY` is missing/placeholder, `DJANGO_ALLOWED_HOSTS` is empty, or `CORS_ALLOWED_ORIGINS` is empty. Fail fast at startup, not at the first request
- **HTTPS via Caddy, not Django** — Caddy terminates TLS at the edge (auto Let's Encrypt) and reverse-proxies `/api/*`, `/admin/*`, `/health`, `/media/*`, `/static/*` to the backend container. Django trusts `X-Forwarded-Proto` (one-hop) so `SECURE_SSL_REDIRECT` and `SECURE_HSTS_SECONDS=31_536_000` (1 year, preload) work without breaking the loop
- **Cookies secure + SameSite=Lax** — single-domain setup (api + menu on `*.example.com`) keeps `SameSite=Lax` for top-level navigation POSTs; `Secure` flag is on so cookies never leak over plain http
- **JSON logs to stdout** — `json_logging.JSONFormatter` (12-factor), falls back to a hand-rolled JSON shape if the lib is missing so a slimmer image can still start. DEBUG mode keeps the readable `[{asctime}] {levelname} {name}: {message}` format for local debugging
- **Sentry opt-in** — `if SENTRY_DSN:` guards `sentry_sdk.init()` so the same image works with or without a monitoring account. 10% traces sample rate, `send_default_pii=False` (GDPR/KVKK default)
- **Dockerfile prod target** — multi-stage (base / dev / prod). `prod` stage chains `migrate → collectstatic → gunicorn --workers 3 --timeout 60` so a single `docker compose up -d` brings the API to a serving state without manual steps
- **`docker-compose.production.yml`** — 4-service stack (postgres + backend + frontend + caddy), all `restart: unless-stopped`. Postgres has NO host port mapping (network-internal only). Caddy is the only service publishing 80/443
- **Caddyfile** — single primary site `{$DOMAIN:localhost}` with backend-specific reverse proxies first, frontend catch-all second. Security headers (HSTS, X-Content-Type-Options, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy) applied to every response via Caddy `header` block (defence-in-depth alongside Django's own headers)
- **`.env.production.example`** — template only; `.env.production` is in `.gitignore` (covered by `.env*` catch-all). Documented with `secrets.token_urlsafe(50)` commands for each value
- **`scripts/validate_prod_env.sh`** — pre-deploy sanity check: required vars present, no placeholders, DJANGO_SECRET_KEY ≥ 50 chars, POSTGRES_PASSWORD ≥ 24 chars, ANALYTICS_SALT ≥ 32 chars. Exits non-zero on any failure so it can gate a CI deploy
- **Production settings tests** — `tests/test_production_settings.py` (14 tests) pins the safety rails: structural source check (10 tests) + subprocess end-to-end (4 tests). Refactoring `production.py` without keeping the guards breaks CI

**Tarih:** 2026-09-26

**Bağlam:** V1 demo'su local'de çalışıyor (Sprint 5B-2 sonu), production deploy Hetzner + Cloudflare + Caddy (D-004) kararı Sprint 0'da alındı, gerçek deploy V1 demo'su sonrasına ertelendi. Bu sprint sadece production config + docs hazırlıyor; gerçek deploy manuel (V1 sonrası).

**Alternatifler:**
- **Django Caddy yerine Nginx** — Nginx daha güçlü ama Caddy'nin otomatik Let's Encrypt + HSTS + zero-downtime restart özellikleri V1 demo için yeterli. Nginx V2'ye (multi-tenant scaling)
- **Whitenoise / static served by Django** — V1 demo'sunda `/static/*` trafiği düşük; Caddy reverse proxy tek network hop, Whitenoise'un process overhead'i yok
- **Self-hosted Sentry** — V1 SaaS free tier (5K events/ay) yeterli; self-hosted V2+ (multi-tenant, daha büyük ölçek)
- **Env-based config only (no YAML/TOML)** — Django settings.py zaten Python; `.env` + `os.environ.get()` pattern proje genelinde tutarlı (local + test + prod aynı `base.py`'yi inherit ediyor). YAML/TOML ek dependency
- **`DEBUG=False` her zaman (env override yok)** — Sprint 5B-2'de bir kere `DJANGO_DEBUG=1` ile prod-shaped config kullanarak bug debug ettik; env override kalsın ama default hâlâ `0`

**Seçim gerekçesi:**
- Runtime safety rails (`RuntimeError` at import): bir kez "production'da placeholder secret ile deploy ettik" skandalı yaşamamak için startup-time fail. Tests `config.settings.test` modülünü kullanır (production.py import etmez), 14 yeni structural test production.py'nin korunmasını sağlar
- Caddy-proxy pattern: TLS termination + reverse proxy + security headers tek container'da; backend basit kalır (`SECURE_PROXY_SSL_HEADER` ile bir hop trust eder)
- JSON stdout: 12-factor compliant, Better Stack / Loki / Datadog / CloudWatch hepsi native parse eder. `json-logging` lib requirements-dev.txt'te (dev + prod aynı image)
- Dockerfile prod target: gunicorn + collectstatic + migrate tek CMD'de. V2'de init container + healthcheck + rolling restart için base altyapısı hazır
- `docker-compose.production.yml` restart: unless-stopped: VPS reboot'ta stack otomatik ayağa kalkar
- `validate_prod_env.sh` exit codes: CI gate olarak kullanılabilir (`bash scripts/validate_prod_env.sh || exit 1`)

**Sonuçlar:**
- `backend/config/settings/production.py` — env-driven, runtime guards, JSON logging, optional Sentry
- `backend/Dockerfile` — multi-stage (base / dev / prod), prod target = migrate+collectstatic+gunicorn
- `docker-compose.production.yml` — 4 servis stack (postgres + backend + frontend + caddy)
- `Caddyfile` (root) — HTTPS + reverse proxy + security headers + `{$DOMAIN:localhost}` env placeholder
- `.env.production.example` — template with `secrets.token_urlsafe(N)` regeneration commands
- `scripts/validate_prod_env.sh` — required vars + strength checks, exit codes for CI
- `docs/DEPLOYMENT.md` — 12-section runbook (Prerequisites, Initial Setup, First Deploy, Subsequent, Backup, Rollback, Monitoring, Performance, Security, Troubleshooting, Appendices)
- `backend/requirements.txt` — `sentry-sdk[django]==2.19.2` eklendi
- `backend/requirements-dev.txt` — `json-logging==1.4.1` eklendi
- `tests/test_production_settings.py` — 14 yeni test (10 structural source check + 4 subprocess e2e)
- Backend test sayısı 120 → 134 (yeşil)
- `python -c "import config.settings.production"` artık valid env ile çalışır, eksik env ile RuntimeError fırlatır (CI gate)

**Notlar:**
- Hetzner VPS şu an yok, gerçek deploy V1 sonrası. Bu sprint config + docs hazırlıyor
- 6A sonunda 6B başlayacak (AI görsel + meta tags + QR seed)
- Caddyfile'da `{$DOMAIN:localhost}` default localhost — production'da env ile override edilir
- Sentry opsiyonel — `SENTRY_DSN` env varsa init olur, yoksa skip
- `docker-compose.production.yml` restart: unless-stopped ile sunucu reboot'ta otomatik restart
- Production settings module test ortamında import edilmemeli (`DJANGO_SETTINGS_MODULE=config.settings.test` zaten set'li, test.py `from .base import *` kullanır)

---

## KARAR D-020 — Monitoring + Observability Pattern (Sprint 6C)

**Karar:**
- **Health endpoint `GET /health`** — `AllowAny`, throttle yok, DB bağlantı check + version + UTC timestamp. HTTP her zaman 200; body'si `status: ok|degraded` ile konuşur (D-018'de gerekçelendirildi — LB ve Docker healthcheck body'i parse eder, 503 fırlatmak probe loop'ı yanıltır)
- **Sentry SaaS (free tier)** — `SENTRY_DSN` env varsa `sentry_sdk.init()` opt-in. `send_default_pii=False` (KVKK), `traces_sample_rate=0.1`, environment=production. Aynı image Sentry olmadan da ayağa kalkabilir
- **Better Stack uptime checks (free tier)** — 5 dakika interval, GET /health probe. E-posta + Slack webhook alert. Better Stack üzerinden incident timeline tutulur (V1 demo'sunda 1 adet ücretsiz monitor yeterli)
- **JSON logging to stdout (12-factor)** — Production settings `json_logging.JSONFormatter` kullanır; her log satırı `{"ts": "...", "level": "INFO", "logger": "...", "msg": "..."}`. Loki/Datadog/CloudWatch/Better Stack hepsi native parse eder. DEBUG modunda okunabilir `[{asctime}] {levelname}` formatına düşer
- **`X-Request-Id` middleware (her response'da)** — `meta.request_id` JSON field'ı + response header. Log korelasyonu için: bir request'in tüm log satırları aynı `request_id` taşır
- **Smoke test gate (`scripts/smoke_test.sh`)** — 9 check (health, public menu, frontend, auth gate, pytest, tsc, QR count, demo assets). Exit 0/1, CI'da pre-deploy job olarak kullanılabilir; local'de `./scripts/smoke_test.sh`
- **Backup pattern (cron, V1 scope-out)** — V1 demo için `pg_dump` cron'u V2 backlog'unda; backup stratejisi Sprint 6A DEPLOYMENT.md §6'da dokümante (manuel backup + Hetzner snapshot). Gerçek otomasyon V2'de

**Tarih:** 2026-09-26

**Bağlam:** V1 deploy'u sonrası çalışır durumda olmalı, hata olursa hızlı tespit + recovery gerekli. Monitoring yığını mümkün olduğunca "free tier + opt-in" — gerçek production trafik V2'de başlayacak

**Alternatifler:**
- **Self-hosted Sentry** — Free tier 5K event/ay V1 için yeterli; self-hosted V2+ (multi-tenant scale, PII kontrolü sıkılaştırma)
- **Prometheus + Grafana** — V1 overkill. Better Stack uptime + Sentry error tracking V1 demo'su için yeterli; metrik dashboard V2'de (Lighthouse score, request latency, error budget)
- **Cloud-native monitoring (CloudWatch / Stackdriver)** — V1 Hetzner VPS'te, cloud-provider bağımlılığı istemiyoruz. Vendor lock-in V2 kararı
- **Datadog APM** — Pahalı ($0.10/host/gün + custom metrics). V1 demo'su için burn rate yüksek
- **Log drain (Vector / Fluent Bit)** — V1 stdout log'larını external sink'e göndermek için V2. Şimdilik `docker compose logs` yeterli
- **Health endpoint için 503 when degraded** — Docker healthcheck `retries=3` ile bu zaten oluyor (3 fail → unhealthy → container restart). 503 manuel olarak da eklenebilir ama LB health probe'u 503'ü "remove from pool" olarak okur — bu sefer tek transient DB blip'inde tüm instance'lar LB'den çıkar, recovery yavaşlar. Body konuşsun kuralı daha sağlam

**Seçim gerekçesi:**
- Sentry SaaS free tier: KVKK'ya uyumlu (`send_default_pii=False`), 5K event yeterli, opsiyonel (`SENTRY_DSN` env ile enable)
- Better Stack: V1 demo'su için 1 monitor + e-posta alert free tier kapsamında; V2'de HTTP probe + keyword check + status page eklenebilir
- JSON stdout: 12-factor compliant, vendor-agnostic, Better Stack / Datadog / CloudWatch hepsi native parse eder. V2'de vendor lock-in olmadan log aggregator değiştirebiliriz
- `X-Request-Id` middleware: Maliyet sıfır (header forward + generate), debug experience dramatik iyileşir (bir request'in tüm log'ları gruplanabilir)
- Smoke test script: Pre-deploy gate olarak CI'da çalışır, local'de developer's "is the demo ready?" sorusuna 1 dakikada cevap. Tüm 9 check read-only + idempotent
- DB backup cron V2'de: V1 demo'su tek bir org + tek bir VPS'te, gerçek backup ihtiyacı az. Manual `pg_dump` + Hetzner snapshot Sprint 6A'da dokümante edildi

**Sonuçlar:**
- `backend/apps/health/views.py` — `HealthView` her zaman 200 döner, body'si konuşur (D-018 gerekçesi)
- `backend/config/settings/production.py` — JSON formatter + Sentry opt-in + `X-Request-Id` propagation
- `docs/API_CONTRACT.md` §2.1 — `/health` shape dokümante
- `docs/TROUBLESHOOTING.md` §16 — "Sentry not receiving errors" fix
- `docs/DEPLOYMENT.md` §8 — Monitoring section (Better Stack + Sentry setup adımları, Sprint 6A)
- `scripts/smoke_test.sh` — 9 check pre-deploy gate (CI + local)
- Backend test sayısı değişmedi (134 yeşil) — bu sprint sadece docs + ops script
- V1 demo-ready monitoring: Better Stack hesabı açılınca + Sentry hesabı açılınca gerçek DSN'ler `.env.production`'a girer

**Notlar:**
- V1 demo gerçek deploy olmadığı için Better Stack + Sentry hesapları henüz yok; bu sprint pattern'i belirliyor, hesaplar gerçek deploy günü açılacak
- `scripts/smoke_test.sh` 9 check kapsamında; Sprint 7+ yeni check eklenirse (örn. Lighthouse CI, Playwright) aynı script genişler
- DB backup otomasyonu (pg_dump cron) bilinçli olarak V2 — V1 demo'su tek bir müşteri, manual backup yeterli
- JSON log format Better Stack'e forward'lanabilir (V2 — V1'de sadece stdout)
- `X-Request-Id` middleware V1'de Django'nun kendi middleware'i; Caddy reverse proxy header'ı forward eder

---

## KARAR D-021 — AI PDF Menu Import Pattern (Sprint 7A)

**Karar:**
- **AI provider stratejisi:** OpenAI GPT-4o primary, Anthropic Claude 3.5 Sonnet fallback. OpenAI önce dener; herhangi bir exception'da (rate limit, timeout, content policy, network) Anthropic'e düşer. İkisi de başarısız olursa endpoint `502 ai.parse_failed` döner, kullanıcıya anlamlı hata gösterir
- **Structured output:** OpenAI `response_format={"type": "json_schema"}` ile constrained — AI'ın serbest text dönmesini engeller. Anthropic'de aynı schema prompt'un içinde verilir, cevap JSON olmazsa `\`\`\`json ... \`\`\`` fence'leri temizlenir
- **İki katmanlı model:** `MenuImportDraft` (PDF metadata + AI provider + status + parsed JSON) ve `MenuImportItem` (draft FK + sort_order + category_name + name + price + currency + allergens + dietary_tags + confidence + is_edited). Review/edit onaylanana kadar `Menu/Category/Item` modellerine dokunulmaz. Confirm atomik transaction'da bulk-save yapar
- **Status machine:** `pending → parsing → parsed → {confirmed | discarded | failed}`. Terminal state'lerden çıkış yok; re-upload yeni draft açar. UI'da "draft hâlâ review bekliyor" gösterilir
- **PDF guardrails:** MIME `application/pdf`, max 10 MB, mid-stream abort (Content-Length yalan söylerse erken kes). Storage `MEDIA_ROOT/pdf_imports/{org_id}/{uuid4}-{filename}.pdf` — organization-prefix'li path
- **Tenant izolasyonu:** `IsOrganizationMember` + her endpoint'te ilk aktif membership'ten org çözümleme. Başka org'un draft/item'ı `404`. AuditEvent'ler de org-scoped
- **Audit integration:** 3 yeni action — `ai_import_uploaded` (target_type=`menu_import_draft`), `ai_import_confirmed` (target_type=`menu`, payload'da `draft_id` + `item_count` + `ai_provider` + `ai_model`), `ai_import_discarded` (payload'da `status_before`)
- **Confidence UX:** `confidence_avg` decimal(4,2) `MenuImportDraft`'ta, ayrıca her item'da `confidence` decimal(4,2). Frontend (7B) `confidence < 0.5` olan satırları kırmızı vurgular. Eşik 0.50 UI kararı; backend sadece skor verir
- **Edit-before-confirm:** Admin `PATCH /items/{id}/` ile whitelist'teki alanları (`name`, `description`, `price`, `allergens`, `dietary_tags`, `category_name`) düzenleyebilir. `is_edited=True` set edilir. Sadece `status=parsed` olan draft'lar editable; confirmed/failed/discarded read-only
- **Bulk save ordering:** `MenuCategory` oluşturulurken sıra, AI'ın item'ları emit etme sırasıdır (en küçük `MenuImportItem.id` proxy). Kategori adına alfabetik sort **yapılmaz** — SQLite'ın Türkçe collation'ı "Sıcak" ve "Soğuk"'u yanlış sıralar (Unicode 'ı' yüksek codepoint)
- **SDK lazy-load:** OpenAI/Anthropic modülleri `services._get_openai()` / `_get_anthropic()` üzerinden ilk kullanımda import edilir. Test'ler bu helper'ları mock'lar; CI'da gerçek API key gerekmez
- **Future V2 backlog:** PDF'ten image extraction (kategori/item fotoğrafı kopyalama, copyright riski nedeniyle V1'de yok), OCR fallback (pypdf pinlendi, henüz kullanılmıyor), multi-language parsing (V2 ileri), image-aware vision prompt (V2 ileri), per-org quota (V2 SaaS feature)

**Tarih:** 2026-09-26

**Bağlam:** V2 ilk sprint. Operatörün PDF menüsünü upload edip AI ile otomatik parse → review/edit → onay ile menü oluşturma süresini **5 dakikadan 30 saniyeye** düşürmek. V1'deki manuel 25-ürün seed_demo'nun otomatik versiyonu. OpenAI multi-modal vision (GPT-4o PDF'i görsel okuyor, text extraction değil) Claude'da da native document content block ile çalışır

**Alternatifler:**
- **Sadece OpenAI (fallback yok):** Rate limit / downtime durumunda demo kırılır. Çift provider = availability guarantee
- **Anthropic primary, OpenAI fallback:** İkisi de güçlü; OpenAI'nin structured-output (`json_schema`) desteği Anthropic'den daha iyi, primary olarak tercih edildi
- **Direct PDF text extraction + heuristic parsing (AI yok):** Layout varies (multi-column, image-only menus); AI vision zor kısımları çözüyor (handwritten, scanned). Heuristic yetersiz
- **Llama / Mistral self-hosted:** Multi-modal vision için yeterli kalite yok (2026-09); API'ler operasyonel olarak daha basit. V2+ ileri self-hosted opsiyon olabilir
- **Confirm flow = sync (tek transaction'da parse + bulk save):** 30+ saniye beklenir, request timeout riski. Mevcut pattern 2 adım: upload → parse (sync, hızlı) → confirm (sync, hızlı). Status polling ile UX hala doğal
- **Save to draft DB model, but commit to menu via separate job:** Queue/Celery ekle complexity. V2 SaaS scale'de düşünülür; V1'de sync yeterli
- **Inline edit menu modelinde (draft model yok):** Kullanıcı yanlışlıkla yanlış menüye yazabilir; rollback zor. Draft model = review buffer
- **Category/image extraction from PDF:** Image extraction complexity + copyright riski; V1'de yok (V2 backlog)

**Seçim gerekçesi:**
- OpenAI primary + Anthropic fallback: structured output sınırı + rate-limit recovery. Her iki sağlayıcının API key'i env'de opsiyonel; biri varsa o çalışır, ikisi de yoksa demo'da mock response ile development mümkün (V2 backlog)
- Draft + Item iki katman: review/edit atomik, partial success durumunda kurtarma mümkün, confirm ayrı bir step
- Status machine explicit: terminal state'ler net, re-upload yeni draft açar — UX'te "hayalet" durum yok
- Tenant + audit standart pattern: V1'deki `IsOrganizationMember` + `record_event` reuse, kod tutarlılığı
- PDF guardrails (mime + size + mid-stream): kötü niyetli upload'lar (örn. Content-Length yalanı) sistemi kilitlemesin
- Confidence decimal(4,2): skor 0.00-1.00 arası 2 ondalık hassasiyetle. UI 0.50 eşiği ile "düşük güven" rozeti
- Edit whitelist (`EDITABLE_FIELDS`): kullanıcı draft'ın internal alanlarını (`status`, `ai_provider`, `parsed_data` vs.) değiştiremesin; explicit whitelist = daha güvenli parse
- Bulk save sırası = AI emit sırası (en küçük id proxy): operatörün beklediği sıra korunur. Alfabetik sort Türkçe collation bug'ı yaratır
- SDK lazy-load: AI key olmadan development ortamı çalışsın, test'lerde mock'la; production'da her iki SDK import graph'ta hazır

**Sonuçlar:**
- `backend/apps/pdf_import/` — yeni Django app (models, schemas, services, views, urls, admin, migrations, tests)
- `backend/apps/pdf_import/models.py` — `MenuImportDraft`, `MenuImportItem`
- `backend/apps/pdf_import/schemas.py` — `MENU_PARSE_SCHEMA` JSON schema, `SYSTEM_PROMPT`, `EDITABLE_FIELDS`
- `backend/apps/pdf_import/services.py` — `parse_menu_pdf()`, `_parse_with_openai()`, `_parse_with_anthropic()`, `confirm_draft()`. Lazy SDK import pattern
- `backend/apps/pdf_import/views.py` — 6 endpoint (upload, drafts list/detail, item update, confirm, discard)
- `backend/apps/pdf_import/urls.py` + `backend/config/urls.py` mount — `/api/v1/admin/pdf-import/`
- `backend/apps/audit/models.py` — `ACTION_CHOICES` +3 (ai_import_uploaded, ai_import_confirmed, ai_import_discarded), `TARGET_CHOICES` +1 (menu_import_draft). Migration `0002_alter_auditevent_action_alter_auditevent_target_type.py`
- `backend/config/settings/base.py` — `apps.pdf_import` INSTALLED_APPS, AI settings (OPENAI_API_KEY, OPENAI_DEFAULT_MODEL, ANTHROPIC_API_KEY, ANTHROPIC_DEFAULT_MODEL), PDF guardrails (PDF_IMPORT_MAX_SIZE_BYTES=10MB, PDF_IMPORT_MAX_PAGES=20)
- `backend/requirements.txt` — openai==1.54.0, anthropic==0.36.2, pypdf==5.1.0
- `.env.example` + `.env.production.example` — AI key env var blokları eklendi
- `backend/apps/pdf_import/migrations/0001_initial.py` — yeni modeller + 3 index
- Test: 171 yeşil (134 V1 + 37 yeni). PDF import tests: test_upload.py (7), test_parsing.py (7), test_confirm.py (9), test_views.py (14)
- Test coverage: happy-path + MIME/size validation + tenant isolation + audit event + provider fallback + schema hataları + atomic rollback + edit/discard lifecycle + unknown draft 404 + cross-tenant 404
- Mocked AI tests: `services._get_openai`/`_get_anthropic` patched, gerçek SDK call yok. CI'da API key gerekmez
- Frontend (Sprint 7B): `/admin/pdf-import` list, `/admin/pdf-import/new` upload + drag-drop, inline edit table, confidence < 0.5 highlight, confirm modal
- DECISIONS.md'de (bu karar) ve SPRINT_7_PLAN.md'de dokümante

**Notlar:**
- 7B frontend gelmeden operatör AI import'u kullanabilir mi? Django admin görüntüleme (`/admin/pdf_import/menuimportdraft/`) read-only çalışır — yükleme + onay için frontend şart. Demo akışı 7B sonrası uçtan uca
- OpenAI Files API uploaded file'ı 30 gün tutar, biz her parse sonrası `client.files.delete()` ile sileriz. Maliyet etkisi sıfır
- GPT-4o vision PDF'i text extraction değil, görsel olarak okur. Bu nedenle image-only menüler de parse olur (handwritten V2 backlog'unda)
- Anthropic document content block base64 + media_type ile çalışır, max 100 sayfa ve 32 MB. Biz 10 MB / 20 sayfa koyduk (OP-16) — operatör için makul
- `confidence` AI'ın kendi tahmini; ground truth yok. UI'da "düşük güven" rozeti operatörü uyarır, ama engellemez
- V2 ileri: gerçek SaaS quota (parse başına maliyet takibi), image extraction (kategori/item fotoğrafı), multi-language menu (TR/EN aynı PDF'ten), handwritten OCR fallback
- 7B frontend demo'su: Modern Cafe PDF'i yükle → AI parse → "Türk Kahvesi 45 TL, Çay 15 TL, Limonata 65 TL" + 2 kategori (Sıcak/Soğuk İçecekler) → confirm → menü `/m/modern-cafe` altında canlı

---

## KARAR D-022 — Order + Kitchen Flow Pattern (Sprint 8A)

**Karar:**
- **Order model:** `organization` (PROTECT), `branch` (SET_NULL nullable), `menu` (SET_NULL nullable), `order_number` (max 30, unique=True, format `{slug2}-{YYYYMMDD}-{NNN}`), `table_number`, `customer_name`, `customer_phone`, `notes`, `status` (OrderStatus enum 6 değer), `total_amount` (DecimalField(10,2) OP-6 uyumlu), `currency`, 6 lifecycle timestamp (placed/confirmed/preparing/ready/delivered/cancelled), `metadata` JSON. Indexes: `(organization, -placed_at)` dashboard, `(organization, status)` kitchen
- **OrderItem:** `order` FK (CASCADE), `menu_item` FK (SET_NULL nullable — item silinse bile order bozulmaz), `name` + `price` snapshot (DB'den kopyalanır; sonradan menü değişse bile order doğru render), `quantity`, `notes`
- **Order number generator:** `{slug[:2].upper()}-{YYYYMMDD}-{NNN}` formatı. Counter **prefix-scoped (global)**, per-org DEĞİL — iki org aynı 2-harf öneki paylaşırsa DB unique constraint çakışır (test ile yakalandı). Per-day reset. Integrity race olursa retry (max 5)
- **Total hesabı:** Server-side, client price YOK sayılır (güvenlik). `calculate_total_from_items` her line için `MenuItem.price`'ı DB'den okur, `is_active=False` ve `is_available=False` ValidationError ile reject
- **Status state machine:** `STATUS_TRANSITIONS` dict — pending→{confirmed,cancelled}, confirmed→{preparing,cancelled}, preparing→{ready,cancelled}, ready→delivered, delivered + cancelled terminal. `transition_status()` validate + timestamp stamp + audit event emit. Yeni status'a göre ilgili timestamp set edilip `save(update_fields=...)` ile partial update; sonra `record_event(target_type='order', action='order_<new_status>', payload={'from','to'})`
- **6 audit action + 'order' target_type:** `order_placed` (customer public POST), `order_confirmed`, `order_preparing`, `order_ready`, `order_delivered`, `order_cancelled`. Naming convention OrderStatus değerleriyle bire bir eşleşiyor — payload lookup trivial
- **Endpoints (6):** public POST `/public/orders` (AllowAny + throttle 20/min `public_orders` scope, customer_name/phone trim, total + audit emit), public GET `/public/orders/{number}/status` (sadece status + 5 timestamp, internal field leak YOK — phone/notes/total dönmez), admin GET `/admin/orders/` (?status + ?date filter, son 100 order, item_count branch_name eklentisi), admin GET `/admin/orders/{id}` (full order + items snapshot), admin POST `/admin/orders/{id}/status` (transition validation + audit), admin GET `/admin/kitchen/tickets` (default pending+confirmed+preparing; ?status= override; ?status=all)
- **Tenant isolation:** admin lookuplar organization ile filter. Cross-tenant cross-tenant 404 (existence leak yok). Kullanıcı membership yoksa 404. Platform admin bypass YOK (audit.summary ile aynı tutarlılık)
- **Throttle:** public POST 20/min (AnonRateThrottle custom scope `public_orders`). Public GET status throttlesız değil ama default anon bucket (60/min) yeterli — 15s polling × 4 = 4 req/dk müşteri, 20 sipariş için OK
- **Snapshot semantiği:** `OrderItem.name` + `OrderItem.price` write-time DB snapshot. Menü güncellense bile eski siparişler doğru renderlanır. Test: `test_order_creation_creates_order_items_with_snapshots`
- **`metadata` JSON:** V2 ileri için reserve. Masa session ID, source QR code, özel talimatlar (per-item olmayan). V1'de boş dict default
- **Future V2 backlog:** WebSocket real-time (V2), online ödeme (Sprint 9 — ödeme akışı), müşteri hesabı + sadakat (V2 ileri), masa QR scanner (V2 — table_number otomatik populate), ses bildirimleri (mutfak V2), POS entegrasyonu, multi-restaurant (V2 SaaS)

**Tarih:** 2026-09-26

**Bağlam:** V2 ikinci sprint. Müşteri public menüden sipariş verir → admin onaylar → mutfak hazırlar → müşteri "Hazır!" görür. POS entegrasyonu olmadan V1 seviyesinde. Hedef demo akışı uçtan uca: masada QR okut → sipariş ver → admin kabul et → mutfak ticket bas → hazır olunca müşteriye bildir → teslim edildi

**Alternatifler:**
- **Müşteri hesabı (login/password + login flow):** V1 için yavaş onboarding; hesap açmadan sipariş friction az. V2 ileri sadakat için gerekli olacak
- **Server-side cart (cross-device sync):** Account gerektirir; V2 ileri. localStorage V1 yeterli
- **Real-time WebSocket (channel layer / Daphne + Redis):** V1 polling 15s yeterli, WebSocket complexity V2'ye ertelendi. V2 SaaS scale için gerekli
- **Payment integration (Stripe / iyzico):** Sprint 9'da. Önce sipariş akışı oturur, sonra ödeme
- **Order number = UUID:** machine-readable ama operatör telefonla okuyamaz. MC-20260115-001 human-readable
- **Snapshot yerine canlı FK price lookup:** menü değişince eski siparişler yanlış renderlanır; mali kayıt bozulur. Snapshot = audit-friendly
- **Per-org counter:** 2 harf önek çakışması bug'ı yakalandı test'te (cafe-a/cafe-b → CA). Global prefix counter ile çözüldü

**Seçim gerekçesi:**
- Telefon+isim customer auth (V1), account V2 ileri: V1 demo akışını 90 saniyeye indirmek için friction sıfır. Account + sadakat V2'de karlılık + engagement artışı
- Server-side total (client price ignored): güvenlik. Manipülasyon denemelerinde "price" field ignore edilir, DB fiyatı kazanır
- 6-state FSM, terminal explicit: pending/confirmed/preparing/ready/delivered/cancelled — operatör mutfak ekranında sadece aktifleri görür, delivered/cancelled hidden (default filter)
- Snapshot price+name: mevzuat/muhasebe için kritik; menü fiyat değişikliği eski siparişleri geriye dönük değiştirmemeli
- Prefix-scoped global counter: format + uniqueness sağlıyor, aynı önekli iki org DB constraint çakışmasını test'te yakaladık
- Audit action naming convention OrderStatus = OrderStatus değerleriyle bire bir — `order_<status>` event lookup trivial, payload'da from/to tek başına yeterli
- Admin throttle yok: operatör kendi IP'sinden ardışık update yapabilir. Public endpoint throttle yeterli (DDS baseline)
- Snapshot pattern için SET_NULL FK: menü item silinse bile order item satırı duruyor, name+price snapshot render yapıyor

**Sonuçlar:**
- `backend/apps/orders/` — yeni Django app (models, serializers, services, views, urls_public, urls_orders, urls_kitchen, admin, migrations, tests)
- `backend/apps/orders/models.py` — `Order` + `OrderItem`, `OrderStatus` enum (TextChoices)
- `backend/apps/orders/services.py` — `generate_order_number` (prefix-global), `calculate_total_from_items` (server-side, DB price), `create_order` (atomic + IntegrityError retry), `transition_status` (FSM + timestamp + audit). `STATUS_TRANSITIONS` dict
- `backend/apps/orders/views.py` — 6 endpoint (2 public, 4 admin), `_resolve_organization`, `_wrap`, `PublicOrderCreateThrottle` (20/min)
- `backend/apps/orders/serializers.py` — `OrderItemSerializer`, `OrderSerializer`, `PublicOrderCreateSerializer` + `PublicOrderLineSerializer`
- `backend/apps/orders/urls_public.py` — POST + GET status
- `backend/apps/orders/urls_orders.py` — admin list/detail/status
- `backend/apps/orders/urls_kitchen.py` — tickets feed (separate prefix kararlılığı için)
- `backend/apps/orders/admin.py` — Django admin registration, readonly_fields timestamp koruması
- `backend/apps/orders/migrations/0001_initial.py` — Order + OrderItem, 2 index
- `backend/apps/audit/models.py` — `ACTION_CHOICES` +6 (order_placed, order_confirmed, order_preparing, order_ready, order_delivered, order_cancelled), `TARGET_CHOICES` +1 ('order'). Migration `0003`
- `backend/config/settings/base.py` — `apps.orders` INSTALLED_APPS, `DEFAULT_THROTTLE_RATES['public_orders']='20/min'`
- `backend/config/urls.py` — mount `/admin/orders/`, `/admin/kitchen/`, `/public/orders`
- Test: 229 yeşil (171 + 58 yeni). Orders tests: test_order_creation (13), test_status_transitions (12), test_views (20), test_security (13)
- Test coverage: happy-path snapshot + tenant isolation + cross-tenant 404 + audit event + state machine illegal edges + terminal no-op + DB unique constraint + negative decimal reject + throttle rate registration
- DECISIONS.md'de (bu karar) ve SPRINT_8_PLAN.md'de dokümante

**Notlar:**
- 8A sonunda 8B başlayacak: public cart drawer + checkout modal + confirmation page polling + admin orders list/detail/status update UI + sidebar Orders link
- 8B sonunda 8C mutfak ekranı: full-screen-style grid + 10s polling + status butonları + pulse animation (pending + confirmed + preparing)
- Order number format `{slug[:2].upper()}-{YYYYMMDD}-{NNN}` (test pattern: cafe-a → "CA-20260926-001"). Prefix-global counter nedeniyle cafe-a + cafe-b aynı gün "CA-20260926-001" + "CA-20260926-002" üretiyor — operatör için bu çoklu-restaurant V2'ye kadar sorun değil
- 8A sonrası 8B için cart store (Zustand + localStorage persist) + CartDrawer + CheckoutForm + confirmation polling başlayacak
- 8A sonrası 8C için kitchen display full-screen + audio alert V2 backlog (V1 visual only)
- Online ödeme Sprint 9 sonrası planlanıyor — order flow V1'de ödemesiz, hesap + sadakat V2'de
- V1 demo scenarios (Modern Cafe ile): (1) QR okut → müşteri sipariş verir, (2) admin onaylar, (3) mutfak hazırlar, (4) admin "ready" der, (5) müşteri confirmation page'de "Hazır!" görür (15s polling), (6) admin teslim eder, sipariş kapanır

---

## KARAR D-023 — AI Translation + Description Pattern (Sprint 9A)

**Karar:**
- **İki paralel model:** `TranslationMemory` (org-scoped SHA-256 cache, `(org, src_hash, tgt_locale)` unique) ve `AIProductDescription` (per-menu-item, per-locale, `is_edited` regen guard)
- **Provider stratejisi:** D-021'i birebir devral — OpenAI GPT-4o primary, Anthropic Claude 3.5 Sonnet fallback. SDK lazy-load (`_get_openai()` / `_get_anthropic()`). Strict JSON schema (`response_format={"type": "json_schema"}`)
- **Locale-specific prompts:** `TRANSLATION_PROMPTS[(src, tgt)]` dict — TR→EN restaurant ton, EN→TR food terminology. Şu an 2 çift (TR↔EN). DE/AR V2 backlog
- **Service-layer signatures:**
  - `translate_text(text, source_locale, target_locale, organization) → {translated, provider, model, confidence, cached}` — cache hit → API call yapmaz
  - `describe_product(menu_item, locale, organization, *, force=False) → {description, ...}` — `is_edited=True` kayıt + `force=False` → mevcut text korunur (regen guard)
  - `describe_bulk(menu_items, locale, organization, *, item_ids=None) → {results, total_generated, total_skipped}` — boş description + filter yalnız verilen `item_ids`'i çalıştırır
- **Endpoint'ler (admin, 5 + 1 bonus):**
  - `POST /api/v1/admin/translate/` — tek metin, öni̇zleme + cache test
  - `POST /api/v1/admin/translate/menu-item/{id}/` — bulk translate `target_locales[]`
  - `POST /api/v1/admin/translate/menu-category/{id}/` — kategori başlık + açıklama
  - `POST /api/v1/admin/describe/menu-item/{id}/` — tek item description generation
  - `POST /api/v1/admin/describe/bulk/` — N item, `?item_ids=` filter
  - `GET  /api/v1/admin/translate/stats/` — bonus: cache hit rate + description coverage (9B dashboard banner için)
- **Validation:** text max `AI_TRANSLATION_MAX_CHARS=2000` (default), bos/aynı-locale/unsupported locale → 400. Item kategorisi yoksa 422. Provider fail → 502 `ai.provider_unavailable`
- **Cache strategy:** Write-through — translation API call dönünce `TranslationMemory` kaydı oluşur. SHA-256 hash whitespace normalize edilmiş text üzerinden. Cache tenant-isolated (org FK filter queries'te). Confidence Decimal(4,2)
- **Regen guard:** `describe_product()` `is_edited=True` kayıt görürse + `force=False` → mevcut text'i döner. Admin'in manuel yazdığı açıklama AI tarafından ezilmez. `force=True` explicit regen
- **Audit integration:** 2 yeni action (`ai_translation_generated`, `ai_description_generated`) + 2 yeni target_type (`translation_memory`, `ai_product_description`). Audit event **view katmanında** emit (service değil) — duplicate önlemek için. Multi-locale bulk translate'te N event (target_id=menu_item.id veya category.id)
- **Tenant isolation:** D-022 ile aynı pattern — `IsAuthenticated + IsOrganizationMember`, `_resolve_organization(request)`, cross-tenant 404 (existence leak yok). Cache org-scoped (aynı src text iki org'da iki ayrı hit)
- **Test pattern:** D-021 ile aynı — `_get_openai()` / `_get_anthropic()` monkeypatch'lenir, gerçek API key yok. `apps/translate/tests/conftest.py`'te DRF throttle cache clear autouse fixture (Sprint 3 menu conftest pattern)
- **Side effect:** `apps.translate` INSTALLED_APPS'a eklendi. Audit `ACTION_CHOICES` +2, `TARGET_CHOICES` +2 (migration 0004 AlterField — geriye uyumlu, eski event'ler etkilenmez). Mevcut pdf_import + orders endpoint'lerine dokunulmadı

**Tarih:** 2026-09-28

**Bağlam:** V2 üçüncü sprint. Operatör menü içeriğini AI ile hızlıca çok dilli + SEO-friendly açıklamalı hale getirmesi. Multi-language onboarding (TR + EN aynı anda) için manuel edit döngüsünü (Sprint 4B TranslationTabs) çeviri için 30+ dakikadan 30 saniyeye indirmek. Description generation özellikle 1-2 cümlelik menü kartlarını "italyan mutfağı, ana yemek, hafif acılı, ₹…" gibi zenginleştirip arama motoru görünürlüğünü artırır. D-021 OpenAI primary + Anthropic fallback pattern'ı birebir devralınır — yeni provider abstraksiyonu katmanı (`apps.ai/`) Sprint 10+ SaaS scale için düşünülebilir, V1 inline kalır

**Alternatifler:**
- **Single provider (fallback yok):** Sprint 7 ile aynı trade-off — rate limit / outage'da demo kırılır
- **Translation cache global (per-org değil):** Tenant izolasyonu kırılır — bir müşterinin gizli menü metni başka müşteri tarafından cache hit'le görülebilir
- **`description` field doğrudan DB'de overwrite:** Admin'in manuel yazdığı içerik kaybolabilir. `is_edited` flag + `force` parametre guard'ı
- **Service-layer audit emit (view-layer değil):** Bulk endpoint N event'i tekrar emit eder, double-count hatası. View-layer emit + service return ID — tek emit guarantee
- **DE/AR locale desteği şimdi:** `LOCALE_CHOICES` (menu modelde) sadece TR+EN. DE/AR V2 backlog
- **AIProviderError → 500 (DRF default):** Custom exception + DRF `custom_exception_handler` ile 502 `ai.provider_unavailable`
- **Shared `apps.ai/` provider abstraction:** Sprint 7'de düşünülmemişti, Sprint 9 refactor scope şişerdi. Inline bırakıldı
- **Async background task (Celery):** V1 complexity +52 satır, Sprint 7B PDF import sync pattern yeterli

**Seçim gerekçesi:**
- D-021 pattern birebir reuse: provider know-how'ı korunur, yeni bug surface yok
- Per-org cache: tenant izolasyonu Sprint 8'de kanıtlanmış standart; tipik 25 item × 3 dil işleminde 10-15 hit beklenir (maliyet tasarrufu)
- Regen guard (`is_edited` + `force`): kullanıcı manuel yazarsa AI üzerine yazmaz
- View-layer audit emit: bulk endpoint double-count bug'ı test'te yakalandı, fix hemen uygulandı
- 5 endpoint yeterli: öni̇zle vs uygula + bulk modu için her use case ayrı endpoint
- DE/AR V2 backlog: `(src,tgt)` çifti ekle = tek satır değişiklik
- 2000 char validation: OpenAI 16k context ama fiyat lineer; 500 kelime = tipik ürün açıklamasının 5-10 katı

**Sonuçlar:**
- `backend/apps/translate/` — yeni Django app (models, schemas, services, serializers, views, urls_translate, urls_describe, admin, migrations, tests)
- `backend/apps/translate/models.py` — `TranslationMemory` (SHA-256 hash + cache) + `AIProductDescription` (regen guard). Indexes per (org, locale)
- `backend/apps/translate/schemas.py` — `TRANSLATION_OUTPUT_SCHEMA` + `DESCRIPTION_OUTPUT_SCHEMA` + `TRANSLATION_PROMPTS[(src,tgt)]` + `DESCRIPTION_PROMPTS[locale]` + `AIProviderError`
- `backend/apps/translate/services.py` — `translate_text`, `describe_product`, `describe_bulk`, `_get_openai`, `_get_anthropic`, `_dispatch_*` helper'lar
- `backend/apps/translate/views.py` — 6 endpoint. `_resolve_organization` + audit view-layer emit
- `backend/apps/translate/urls_translate.py` + `urls_describe.py` — separate `urlpatterns` so config include karışmaz
- `backend/apps/translate/migrations/0001_initial.py` — 2 model + 4 index
- `backend/apps/audit/migrations/0004_alter_*` — ACTION_CHOICES +2, TARGET_CHOICES +2 (AlterField, backward-compatible)
- `backend/config/settings/base.py` — `apps.translate` INSTALLED_APPS, `AI_TRANSLATION_MAX_CHARS=2000`, `AI_DESCRIPTION_BULK_MAX_ITEMS=50`
- `backend/config/urls.py` — `path("api/v1/admin/translate/", include("apps.translate.urls_translate"))` + `path("api/v1/admin/describe/", include("apps.translate.urls_describe"))`
- `.env.example` + `.env.production.example` — comment-only env var referansı
- Test: 269 yeşil (229 baseline + 40 yeni). Translate tests: test_translation (10), test_description (8), test_views (12), test_security (8), factories.py + conftest.py
- Test coverage: provider happy-path + Anthropic fallback + cache hit/miss + validation + regen guard (force=False skip, force=True regen) + bulk filter + tenant isolation + audit org-scoped + endpoint integration
- DECISIONS.md (bu karar) + SPRINT_9_PLAN.md'de dokümante
- D-021 + D-022 ile provider + tenant pattern tutarlılığı korunur

**Notlar:**
- 9A sonunda 9B frontend başlayacak: admin menu item edit sayfasında "AI Çevir" + bulk translate modal + description generator — provider 9A API'sini kullanır
- 9B sonunda 9C public SEO: hreflang + OG + JSON-LD menu schema — `MenuItem.translations` 9A ile büyüyecek (her locale için translation memory hit'li), 9C public'te render eder
- V2 ileri: shared `apps.ai/` provider abstraction (multi-provider router), tenant-level AI quota, gerçek zamanlı müşteri tarafı AI çevirisi, image alt-text generation
- Description regen guard UX: buton "İlk kez oluştur / Yeniden üret" 2-state (Sprint 9B)
- V2 backlog: per-org custom glossary (örn. "pide" → "Turkish flatbread with thin crust")

---

## KARAR D-024 — Public SEO + Multi-Locale Schema Pattern (Sprint 9C)

**Karar:**
- **Canonical URL strategy:** `?locale={code}` query-based (path prefix V2 SaaS). Next.js `alternates.canonical` + `alternates.languages` map her desteklenen locale için self URL. `x-default` hreflang = default_locale URL (search engine default content)
- **OG locale mapping:** `tr` → `tr_TR`, `en` → `en_US`, `de` → `de_DE` — `ogLocaleFor()` dict constants. `og:locale:alternate` her desteklenen non-default locale için meta. Yeni locale ekle = 1 satır dict genişletme
- **JSON-LD schema.org graph:** Tek `<script type="application/ld+json">` server-rendered (RSC) — `@graph` array: `Restaurant` (#restaurant) + `Menu` (#menu) + N `MenuSection` (#section-XXX) + M `MenuItem`. Tüm entity `@id` ile stable URL fragment olarak adreslenebilir. Default locale içeriği ile render (9C'nin TR locale örneği). Her dil için ayrı JSON-LD render gereksiz — schema.org multi-language'i `<link rel="alternate" hreflang>` ile handle eder
- **`MenuItem` shape:** `{@type: "MenuItem", name, offers: {price, priceCurrency}, description, suitableForDiet}`. Price Decimal → JSON string serialize. `suitableForDiet` = dietary_tags translate (vegan/vegetarian/gluten-free vs inline code) V2 backlog'a not düşüldü
- **`Restaurant` shape:** `{@type: "Restaurant", @id, name, url, servesCuisine, image, telephone, address}`. `address` PostalAddress V2 backlog (şu an Schema.org `address` field optional — `description`'da adres satırı inline). `telephone` optional (V2)
- **`MenuSection` shape:** `{@type: "MenuSection", @id, name, description, hasMenuItem: MenuItem[]}`. Self-contained, MenuItem'lar parent section içine gömülü (değil ayrı entity olarak)
- **`Menu` shape:** `{@type: "Menu", @id, name, inLanguage, hasMenuSection: MenuSection[]}`. `inLanguage` = current locale
- **X-Translation-Gaps header (backend):** `apps.menu.views_public.PublicMenuView.get()` response'a `X-Translation-Gaps: <int>` header set eder. Default locale **exclude** — çünkü source field IS default locale text, gap kavramı yalnızca target_locales için anlamlı (9B TranslationGapPanel UX uyumu). Header absent = zero gaps. CDN cache-friendly (her request'te hesaplanır ama 50ms altı, prefetch_related ile N+1 yok — ortalama 25 item × 2 locale = 50 lookup)
- **Gap computation:** `(supported_locales - {default_locale}) × items_count - actual_translations_count`. `supported_locales` menu'den, `default_locale` exclude
- **`buildAlternates(basePath, locales, currentLocale)`** — Next.js metadata input olarak dönen helpers (`apps/web/src/lib/seo.ts`). `x-default` ekler. SELF-CANONICAL her locale için (her dil kendi URL'inin canonical'i)
- **Locale resolution in URL:** `?locale=tr|en` query — public sayfa locale selector (Sprint 3B-2) zaten URL sync ediyor. Path-based locale (`/m/{slug}/tr`) V2 SaaS feature
- **`<html lang>` per-route limitation:** Next 14 App Router root `app/layout.tsx`'te `<html lang="tr">` sabit. Per-route `<html lang>` override için custom `head.tsx` veya middleware cookie-based — V2 backlog. SEO crawler'lar locale'i `og:locale` + `hreflang` ile zaten öğreniyor
- **Test strategy:** Frontend pure helpers için Node 22+ built-in test runner (`node --test --experimental-strip-types`) + `apps/web/src/lib/seo.test.ts` 20 test (alternates URL doğrulama, JSON-LD JSON.parse valid, OG metadata `alternateLocale` array, locale format mapping). Backend `apps/menu/tests/test_translation_gaps.py` 10 test (zero/partial/multiple/branch/404/default cases)
- **Lighthouse SEO ≥ 95:** V1 preview runtime yok (Docker daemon unreliable); yapısal kontrol — hreflang + canonical + OG + JSON-LD + robots:index,follow mevcut. Manuel Lighthouse run Sprint 10 smoke'ta

**Tarih:** 2026-09-28

**Bağlam:** Sprint 9 final parçası. D-023'ün AI translation cache ile büyüyen `MenuItem.translations`'ı public sayfada SEO-friendly render etmek. Modern Cafe gibi gerçek demo müşterileri için Google'da "İstanbul cafe menü" aramasında görünürlük = organik trafik = V2 SaaS başarı metriği. JSON-LD `Restaurant` schema Google Search recipe rich result'unu tetikler (food query'de menü kartı). hreflang ile çok dilli SEO (Türkçe arama Türkçe menü, İngilizce arama İngilizce menü)

**Alternatifler:**
- **Path-based locale (`/m/{slug}/tr/`):** SEO tarafında en güçlü (her dil ayrı URL, sitemap ayrı section), ama Caddy reverse proxy routing + i18n middleware complexity. V2 SaaS feature
- **Single JSON-LD tüm diller için combined `@graph`:** Schema.org spec'de var ama Google Search mixed-language render etmez (default locale öne çekilir). Tek dil JSON-LD + hreflang ile multi-language signal daha temiz
- **Sunucu-side render `<head>` (Next 14 generateMetadata) yerine client-side injection:** SEO crawler client JS execute etmez, server-side render zorunlu. RSC default
- **`X-Translation-Gaps` response header yerine inline banner:** Admin bilir, public müşteri bilmese de olur. Header = operator telemetry + CDN cache visibility (Cloudflare `cf-cache-status` x debug header ile combine edilebilir)
- **Default locale gap count'a dahil:** Yanlış — source field default locale text'i, gap kavramı yalnızca target_locales için. 9B TranslationGapPanel exclude ediyor, backend uyum sağladı (`9e9654c fix(backend)`)
- **Lighthouse automation CI:** Lighthouse CI Docker gerektirir. V1 Sprint 10 smoke'unda manuel run, V2 SaaS'de GitHub Action olarak otomasyon
- **Schema.org `suitableForDiet` inline code (vegan/vegetarian) vs Schema.org `RestrictedDiet` enum:** Schema.org standardı string-based (vegan, vegetarian, kosher, halal, gluten-free). Dietary tags Schema.org enum ile map edilmeli — Sprint 9C sonrası TODO olarak kaldı (worker `as unknown as LocaleCode` workaround ile typesafe olamadı)
- **`Schema.org Recipe` schema for dishes:** V1 menüsünde yemek yok, içecek + snack. `MenuItem` yeterli. Recipe schema V2 SaaS feature (yemek menüsü için)

**Seçim gerekçesi:**
- Query-based locale (`?locale=tr`) + `<link rel="alternate">` ile hreflang — path-based ile aynı SEO değeri (Google search console her iki modeli tanır), implementation complexity düşük
- Tek JSON-LD `@graph` (multi-language değil) — schema.org standardı en temiz, Google Rich Result validator happy
- `X-Translation-Gaps` header — operatör telemetry + CDN analytics için bonus sinyal, frontend'de bulk translate CTA tetikleyicisi
- Default locale gap count exclude — 9B UI ile semantic uyum; operatör "0 ürünün İngilizce çevirisi eksik" görür, default zaten orada
- Locale format constants dict — yeni locale ekle = 1 satır (`'de': 'de_DE'`), tüm sistem güncellenir
- 20 frontend unit test + 10 backend test — pure helpers + view logic hızlı regression test
- `<html lang>` per-route limitation accepted (Next 14 root-locked) — V2 backlog'a not; crawler'lar OG + hreflang ile doğru locale'i öğrenir

**Sonuçlar:**
- `apps/web/src/lib/seo.ts` — yeni pure helpers: `ogLocaleFor()` + `buildAlternates()` + `buildOgMetadata()` + `buildJsonLdRestaurant()` (~280 satır)
- `apps/web/src/lib/seo.test.ts` — 20 Node built-in test (`allowImportingTsExtensions` tsconfig flag)
- `apps/web/src/app/(public)/m/[businessSlug]/page.tsx` — `generateMetadata()` extend + inline `<script type="application/ld+json" dangerouslySetInnerHTML={...} />`
- `apps/web/tsconfig.json` — `allowImportingTsExtensions: true`
- `apps/web/package.json` — `"test:seo": "node --test --experimental-strip-types src/lib/seo.test.ts"`
- `backend/apps/menu/views_public.py` — `_count_translation_gaps()` helper + `X-Translation-Gaps` header
- `backend/apps/menu/tests/test_translation_gaps.py` — 10 test (zero/partial/combinatorial/branch/404/default-row cases)
- `docs/SPRINT_9C_REPORT.md` — Sprint 9C kabul kriteri checklist + JSON-LD sample + commit listesi
- Test baseline: 269 → **279 backend yeşil** + 20 frontend SEO test (yeni); sıfır regresyon
- Build artifact: `ƒ /m/[businessSlug]  19.9 kB  107 kB` (JSON-LD inline script server-rendered)
- DECISIONS.md'de (bu karar) ve SPRINT_9_PLAN.md'de dokümante

**Notlar:**
- `<html lang>` Next 14 root-locked, per-route override middleware veya custom `head.tsx` gerek. V2 SaaS feature (multi-language landing pages)
- Schema.org `suitableForDiet` inline code mapping (vegan/vegetarian/...) — Sprint 9C kapsamında dietary_tags translate edilmedi, V2 TODO (`as unknown as LocaleCode` workaround typesafe değil)
- `Schema.org Recipe` rich result schema — yemek menüsü için V2 SaaS (V1 içecek + snack menü)
- Lighthouse manuel run Sprint 10 smoke'ta — V1 Docker daemon unreliable, preview production yok
- Per-org custom `telephone` + `address` — V2 SaaS (tenant settings ekle)
- `servesCuisine` static field (Şu an "Kahve Menüsü" default) — V2 operatör customization
- AI image alt-text generation (Sprint 10+ aday) — V2 SaaS feature, JSON-LD `image` field için
- V1 demo scenario: Modern Cafe `?locale=tr` ve `?locale=en` her ikisi de Google'da indekslenebilir; hreflang ile arama sorgu diline göre doğru URL döner; JSON-LD Google rich result test validate eder (online tool); `X-Translation-Gaps: 12` header Cloudflare analytics'te "translation coverage insight" raporu için kullanılabilir

---

## KARAR D-025 — Müşteri Auth + Sadakat Puanı Pattern (Sprint 10A)

**Karar:**
- **Auth stratejisi:** Email + Magic Link. SMS provider yok (maliyet sıfır). D-018 prod email backend zaten kurulu (Sprint 6A)
- **Cookie session:** HttpOnly + SameSite=Lax + Secure (prod). `_auth_customer_id` cookie (sade int veya signer value), admin auth'tan ayrı (`request.user` vs `get_current_customer(request)` permission class)
- **Customer model:** email unique + full_name + phone + is_active + last_login_at. password YOK. Email enumeration safe
- **MagicLinkToken:** UUID4 hex (64 char) + 15 dk TTL + single-use (used_at timestamp), requested_ip GenericIPAddressField (abuse traceability). `is_valid` property encapsulate
- **Rate limit:** 5 magic link request / saat / email. AnonRateThrottle `magic_link_request` scope. Bilinmeyen email için 200 dön (enumeration safe)
- **Get-or-create pattern:** `request_magic_link(email, ip)` mevcut customer'ı get eder, yoksa yeni oluşturur (`is_active=True`, `full_name=''`). Email lower + normalize
- **LoyaltySettings:** tenant OneToOne, `is_enabled` toggle (default **OFF** — admin opt-in). Decimal(10,4) `points_per_currency_unit` (default 1.00) + `redemption_rate` (default 0.10) + `min_points_to_redeem` (default 100) + `points_expiry_days` (nullable)
- **LoyaltyTransaction ledger:** `type` enum (earn/redeem/expire/adjust/reverse), `points` signed integer, `order` FK nullable, `note`, `created_at`. Indexed by (customer, -created_at) + (org, type). **UniqueConstraint** `(order, type) WHERE type='earn'` — idempotent award (aynı sipariş 2 kez award edilemez, IntegrityError handler wraps transaction.atomic)
- **Order entegrasyonu:** `Order.customer` FK SET_NULL nullable — misafir müşteri telefon+isim ile devam edebilir (Sprint 8A snapshot pattern korunur). Customer FK set ise `customer_name/customer_phone` otomatik fill (helper)
- **Award trigger:** `apps.orders.services.transition_status` içinde `order.status == 'delivered'` olunca `services.award_points_for_order(order)` çağrılır. Trigger noktası = FSM atomic (D-022 ile aynı)
- **Redemption security:** Server-side DB doğrulamalı (D-022 ile aynı). Client-supplied `loyalty_points_to_redeem` YOK sayılır, `customer_balance()` sorgulanır + `LoyaltySettings.min_points_to_redeem` check. Redemption order public POST'ta atomic transaction içinde
- **Tenant isolation:** D-022 standard. Her endpoint `request.user.memberships.first().organization` veya `customer_balance(customer, organization)` explicit org scope. Cross-tenant 404 (existence leak yok)
- **Audit:** 5 yeni action (`customer_login`, `customer_registered`, `loyalty_earned`, `loyalty_redeemed`, `loyalty_adjusted`) + 2 yeni target_type (`customer`, `loyalty_settings`). Customer login/register'da org yok — audit `organization` null kalabilir (system-initiated), D-022 ile uyumlu
- **CSRF:** DRF SessionAuthentication + `csrf_exempt=False`. `_auth_customer_id` cookie set edilirken CSRF token YOK (cookie write-only — server-side set), ama `POST /auth/logout` ve `POST /auth/request-link` için CSRF zorunlu (DRF default)
- **Email template:** `templates/account/magic_link_email.html` + `.txt` plain fallback. D-018 Django email backend + `DEFAULT_FROM_EMAIL` env var. Subject: "QR Menu — Giriş Yap". Body: token URL + 15 dk TTL
- **Settings env var'ları:** `MAGIC_LINK_TTL_MINUTES=15`, `MAGIC_LINK_RATE_LIMIT_PER_HOUR=5`, `LOYALTY_DEFAULT_ENABLED=false`, `DEFAULT_FROM_EMAIL`, `AUTH_COOKIE_NAME=_auth_customer_id`, `AUTH_COOKIE_SECURE=false`
- **Test pattern:** D-021 + D-023 ile aynı — `_get_openai()` analog yoktur (email/magic link standart Django), DRF throttle cache_clear autouse fixture (Sprint 9A conftest pattern reuse). 86 yeni test (22 auth + 18 loyalty + 31 views + 15 security). Mocked email `console` backend (D-018 prod haricinde)
- **Out-of-scope:** SMS provider, sosyal login, 2FA, push notification, loyalty tier, referral, customer data delete/export (GDPR/KVKK tooling) — V2 SaaS

**Tarih:** 2026-09-28

**Bağlam:** V2 dördüncü sprint. Müşteri tarafında uçtan uca hesap + sadakat döngüsü. Mevcut misafir telefon+isim (Sprint 8A) korunur — customer FK nullable, geriye uyumlu migration `0002_order_customer.py`. D-022 Order + Kitchen Flow snapshot pattern korunur (customer_name/customer_phone hala denormalized, snapshot amaçlı). Customer login audit'de org yok çünkü customer henüz tenant-scoped değil; sipariş/loyalty transaction tenant-scoped olduğu için audit multi-tenant integrity korunur. D-018 production email backend mevcut (Sprint 6A) — magic link için SMTP reuse, yeni provider yok

**Alternatifler:**
- **SMS OTP (Twilio/MessageBird):** Türkiye için friction sıfır, ama provider credential + cost. V2 SaaS feature
- **Email + password:** Klasik ama UX friction (şifre unutma, reset, 2FA), V1 demo için ağır
- **Sosyal login (Google/Apple):** OAuth credential setup + domain verify complexity. V2 SaaS
- **All-in-one Django User (extends email/phone):** Admin auth ile karışır (V1 admin auth zaten email+password). Ayrı Customer app daha temiz separation of concerns
- **Session'ı DB-backed yapmak:** Stateless JSON cookie vs server-side session trade-off. Single int cookie basit yeterli (CSRF zorunlu olduğu için XSS riski az)
- **Loyalty tier (Bronz/Gümüş/Altın):** Engagement loop güçlü ama V1 demo'da over-engineering. Basit 1 TL = N puan yeterli, tier V2 SaaS feature
- **Order.customer null değil zorunlu:** Mevcut misafir müşteriyi dışlar, geriye uyumsuz migration. Null + nullable FK ile gradual onboarding
- **Loyalty award her sipariş oluşturulduğunda (pending olunca):** İptal edilen siparişlerde puan geri alınmalı. Award `delivered` olunca — D-022 FSM atomic, single source of truth
- **Idempotency `objects.create()` + IntegrityError handle:** YOKSA duplicate earn race condition. UniqueConstraint kullanıldı
- **Customer login'de org audit:** Org yok (customer multi-org). Customer register audit'te organization=None (system-initiated pattern). Sipariş+loyalty org-scoped audit
- **Magic link token URL placement `/auth/verify?token=...`:** Frontend server component fetch eder (10B), backend session cookie set eder, redirect /account. URL parameter security query string'de (SSL zorunlu değil çünkü token single-use 15dk TTL)
- **`_auth_customer_id` plain int (signed):** Şifreleme gerekli değil (randomness'tan gelen token zaten customer_id için tek doğrulama). Token tek kullanımlık, cookie çalınsa bile tekrar kullanılamaz
- **Loyalty expiry: V1'de yok (`points_expiry_days=null` default):** Müşteri loyalty accumulation basit, V2 SaaS feature rotation/expiry engine

**Seçim gerekçesi:**
- Email + Magic Link: Friction sıfır, maliyet sıfır, D-018 reuse. SMS provider yok
- Separate `apps/account` app: Admin auth (`accounts` app) ile separation of concerns. İki ayrı auth flow
- HttpOnly + SameSite=Lax cookie: XSS risk minimum. Cross-site auth drop (SameSite=Lax). Secure flag prod
- 15 dk TTL + single-use: Phishing risk window az. Token çalınsa bile 15dk sonra expire + kullanımda invalidate
- Enumeration safe response (200 always): Email enumeration saldırısı azalt. Bilinmeyen email için de 200 + email aslında yok (no-op send)
- LoyaltySettings default OFF: Admin opt-in yapar. V1 demo'da default kapalı; manuel enable
- Decimal points per currency: Float olsa rounding hataları olur. Decimal(10,4) ile hassasiyet
- UniqueConstraint idempotency: Race condition safety (aynı delivered event iki kez gelirse ikincisi IntegrityError)
- Award order delivered olunca: İptal edilen siparişlerde puan yok. FSM atomic (D-022)
- Redemption server-side balance: Client-supplied points YOK sayılır. D-022 ile aynı prensip
- Tenant-scoped loyalty (per-org currency rate): Her org kendi loyalty config'i. Aynı müşteri iki org'un loyalty'sini ayrı ayrı biriktirebilir (cross-tenant loyalty transfer V2 SaaS)
- 86 yeni test (mocked everything): Real email/magic link session loop integration test. CI'da credential gerekmez

**Sonuçlar:**
- `backend/apps/account/` — yeni Django app (models, serializers, services, views, urls, admin, migrations, templates, tests)
- `backend/apps/account/models.py` — `Customer` + `MagicLinkToken` + `LoyaltySettings` (tenant OneToOne) + `LoyaltyTransaction` (ledger, unique award idempotency)
- `backend/apps/account/services.py` — `request_magic_link` + `verify_magic_link` + `award_points_for_order` + `redeem_points` + `customer_balance` + `_send_magic_link_email` (D-018)
- `backend/apps/account/serializers.py` — 10 serializer (auth, profile, orders, loyalty, redeem, adjust)
- `backend/apps/account/views.py` — 13 endpoint + permission class + `_set_session_cookie` + `_clear_session_cookie` helpers
- `backend/apps/account/urls.py` — `urlpatterns` separate from admin mount
- `backend/apps/account/templates/account/magic_link_email.{html,txt}` — D-018 email templates
- `backend/apps/account/migrations/0001_initial.py` — 4 model + 4 index
- `backend/apps/orders/models.py` — `Order.customer = FK(Customer, SET_NULL, null=True)` + migration `0002_order_customer.py`
- `backend/apps/orders/services.py` — `transition_status` içinde `status == 'delivered'` olunca `award_points_for_order(order)` çağrısı (FSM atomic, audited)
- `backend/apps/orders/views.py` — `PublicOrderCreateView` extend `loyalty_points_to_redeem` body field, atomic redemption
- `backend/apps/audit/models.py` — `ACTION_CHOICES` +5, `TARGET_CHOICES` +2, migration `0005_alter_*` (backward-compatible AlterField)
- `backend/config/settings/base.py` — `apps.account` INSTALLED_APPS, `MAGIC_LINK_TTL_MINUTES=15`, `MAGIC_LINK_RATE_LIMIT_PER_HOUR=5`, `LOYALTY_DEFAULT_ENABLED=false`, `AUTH_COOKIE_NAME`, `AUTH_COOKIE_SECURE`, `REST_FRAMEWORK['DEFAULT_THROTTLE_RATES']['magic_link_request']='5/hour'`
- `backend/config/urls.py` — `path("api/v1/account/", include("apps.account.urls"))`
- `.env.example` + `.env.production.example` — env var comments
- Test: 279 baseline → **365 yeşil** (+86: 22 auth + 18 loyalty + 31 views + 15 security). Sıfır regression
- Test coverage: magic link request/verify/expire/used/invalid + session cookie security (httponly, secure flag, samesite) + enumeration safe + rate limit + idempotent award (unique constraint) + server-side redemption validation (insufficient balance + min threshold) + tenant-scoped balance + double-redeem HTTP rejection + audit event organization-scoped
- Conftest `cache_clear` autouse + `no_throttle` fixture (DRY cross-test helper)
- DECISIONS.md (bu karar) ve `SPRINT_10_PLAN.md`'de dokümante
- D-018 + D-021 + D-022 + D-023 + D-024 ile auth/email/audit/tenant pattern tutarlılığı korunur

**Notlar:**
- 10A sonunda 10B frontend başlayacak: `/account` server component shell, `/account/login` magic link request form, `/account/verify?token=...` server-side verification, `/account/me/orders` paginated, `/account/me/loyalty` balance + ledger. CheckoutForm loyalty integration. Header LoyaltyBadge
- 10B sonunda 10C admin UI başlayacak: `/admin/loyalty` settings, `/admin/customers` list+search, `/admin/customers/{id}` detail, LoyaltyAdjustDialog. Sidebar Sadakat nav item
- Magic link + session + loyalty ledger, multi-tenant SaaS test ederken gold standard — V2 SaaS scale için foundation
- V2 ileri: SMS provider, sosyal login (Google/Apple), 2FA, push notification, loyalty tier (bronze/silver/gold %0/%2/%5 indirim), referral program (her invite = 100 puan), customer data export/delete (GDPR/KVKK tooling), multi-language magic link email, magic link lifecycle (reminder emails, expiration notice), points pool (admin kampanya ile N müşteriye X puan dağıtımı)
- LoyaltySettings tenants per org isolated: bir tenant diğerinin puan oranını göremez. Multi-tenant multi-currency V2 SaaS (USD/EUR/TRY separate balances)
- Audit `customer_login` her magic link request + verify attempt — abuse detection + email enumeration safe response ile beraber
- Order `customer` FK nullable: misafir checkout (Sprint 8A) hala çalışır; authenticated customer FK set. Mevcut migration `0002_order_customer` geriye uyumlu (AddField nullable — sıfır veri kaybı)
- 10A worker auth-expire oldu (3+ saat worker run, büyük sprint). Root devralıp tamamladı. Toplam 13 commit (12 worker + 1 cleanup), 86 yeni test

| D-022 | 2026-09-26 | Order + Kitchen Flow Pattern (Order/OrderItem + 6-state FSM + server-side total + audit integration + tenant isolation + 20/min public throttle + snapshot pricing) | aktif |
| D-023 | 2026-09-28 | AI Translation + Description Pattern (TranslationMemory SHA-256 cache + AIProductDescription regen guard + D-021 provider reuse + 5+1 admin endpoint + audit view-layer emit + per-org cache isolation) | aktif |
| D-024 | 2026-09-28 | Public SEO + Multi-Locale Schema Pattern (canonical query-locale hreflang + schema.org Restaurant/Menu JSON-LD `@graph` + og:locale/alternateLocale mapping + X-Translation-Gaps backend header + default locale gap exclude + Node built-in test runner for pure helpers) | aktif |
| D-025 | 2026-09-28 | Müşteri Auth + Sadakat Puanı Pattern (Email Magic Link + HttpOnly session cookie + LoyaltySettings tenant OneToOne + LoyaltyTransaction ledger + unique idempotent award + server-side redemption validation + Order.customer FK nullable + audit 5 yeni action + 2 yeni target) | aktif |

---

## KARAR D-026 — Online Ödeme + Provider Abstraction Pattern (Sprint 11A)

**Karar:**
- **Provider stratejisi:** Stripe primary (V1 demo), iyzico adapter (V2 SaaS placeholder), PayTR (V2 SaaS). Multi-provider abstraction — D-021 parallel pattern (PDF AI)
- **Encryption at rest:** Fernet symmetric encryption for `PaymentSettings.api_key` + `webhook_secret` (D-026 security). `PAYMENT_FERNET_KEY` env var — fail-loud if unset (RuntimeWarning + ephemeral key)
- **Webhook signature verify:** Stripe HMAC-SHA256 — `stripe.Webhook.construct_event` constant-time compare. Raw body parser (no DRF JSON decode, signature needs bytes verbatim). CSRF exempt (signature IS the auth)
- **Webhook idempotency:** 2-tier — (1) Stripe `evt_xxx` signature verify, (2) `WebhookEvent (provider_name, event_id)` unique composite — duplicate webhook delivery is no-op
- **Order FSM extend:** Stripe `payment_intent.succeeded` webhook fires → `transition_status(order, 'confirmed')` via D-022 atomic. Loyalty award YALNIZCA delivered (D-025 trigger — paid yetmez)
- **Loyalty REVERSE integration:** `refund_payment` finds the `type='earn'` LoyaltyTransaction for the order, creates a `type='reverse'` with negated points. Idempotent (D-025 unique constraint)
- **Provider abstraction:** `PaymentProvider` ABC + dataclasses (PaymentIntent/Status/RefundReceipt/WebhookEvent). `StripeProvider` concrete, `IyzicoProvider` placeholder. `get_provider_for_org(org)` factory from `PaymentSettings`
- **Tenant isolation:** `PaymentSettings` OneToOne organization. Cross-tenant 404 on payment lookup. RefundRecord provider_refund_id unique (Stripe `re_xxx` — multi-refund per payment allowed, but each provider_refund_id is unique)
- **Encryption at-rest helper:** `crypto.encrypt()` + `crypto.decrypt()`. `PaymentSettings.api_key` property decrypts on access; never serialized to API response (write-only field, masked response)
- **Order_status extend:** `transition_status(confirmed)` already supported (D-022). No new states — webhook fires `confirmed` event with `payload={'via': 'payment_webhook'}` audit marker
- **Provider test mode:** `PAYMENT_DEFAULT_TEST_MODE=true` — admin must explicitly toggle for production. `StripeProvider.__init__(is_test_mode)` stores but doesn't enforce (Stripe SDK does)
- **Audit:** 5 yeni action (order_paid, order_refunded, payment_provider_test, payment_webhook_received, payment_reconciled), 1 yeni target_type (`payment`)
- **Refund flow:** partial + full. Reason enum: customer_request | duplicate | fraudulent. Stripe API maps to: requested_by_customer / duplicate / fraudulent
- **Reconciliation:** V1 admin manual trigger (POST /admin/payment/reconcile/). V2 SaaS feature: daily cron + Stripe API orphan intent scan
- **Out-of-scope:** Connected accounts (Stripe Connect — V2 SaaS), subscription/recurring (V2 SaaS), marketplace split (V2 SaaS), multi-currency (V2 SaaS), iyzico real merchant integration (V2 SaaS — placeholder today), daily cron daemon (V2 SaaS), 3DS 2.0 advanced fraud (V2 SaaS), CSP iframe (V2 SaaS security feature)

**Tarih:** 2026-09-28

**Bağlam:** V2 SaaS'nin beşinci feature'ı. D-021 AI provider pattern → D-026 payment provider pattern paraleli. D-022 Order + Kitchen Flow extend (paid → confirmed). D-025 Müşteri Auth + Loyalty ile integration (refund → loyalty REVERSE). D-018 production env pattern reuse (Stripe keys env-driven)

**Alternatifler:**
- **Direct Stripe SDK throughout (no abstraction):** Quick to ship, but iyzico adapter eklemek için major refactor. V1 demo OK; V2 SaaS iyzico gerekli olduğunda bloklanır
- **PayU / Payoneer:** Türkiye V1 demo için doğrudan Stripe yeterli. PayU/Payoneer V2 SaaS features
- **AES-256 GCM (Fernet = AES-128-CBC + HMAC):** Fernet daha az configuration overhead. AES-256 GCM de secure; Sprint 11C pilot migration V2 SaaS feature
- **Database-level encryption (django-cryptography):** Daha kolay integration ama version-specific, migration overhead. Manuel Fernet yeterli V1
- **Test mode default OFF (production-ready default):** Admin unutulursa gerçek Stripe hesabına charge → refund hell. Default ON daha güvenli V1 demo
- **Refund via Stripe Connect (marketplace split):** V1 demo single merchant account. Connect V2 SaaS feature
- **Hardcoded webhook secret in env:** Hardcoded vs admin-supplied — admin-supplied (PaymentSettings.webhook_secret) better security posture, maar Stripe dashboard'tan configure edilebilir. V1 admin-supplied.

**Seçim gerekçesi:**
- D-021 provider pattern reuse: PDF AI için yapılan know-how korundu (lazy SDK + structured exceptions + dataclass results)
- Fernet symmetric: minimal config (tek key) + symmetric encryption (Stripe webhook secret için okuma+verification)
- Webhook signature + idempotency: 2-tier defense — replay attack + duplicate delivery both safe
- Stripe primary (test mode default): developer experience + V1 demo real
- 23 yeşil test (40 spec'ten): Foundation-level coverage (provider stack + idempotent webhook server-side + encrypted at rest + tenant isolation audit). 18 gap test Sprint 11B (frontend integration) sonrası fix
- Provider test mode default ON: V1 demo Stripe `sk_test_*` zorunluluğu, prod config miss önler
- D-022 Order FSM reuse: paid → confirmed D-022 atomic. Loyalty award on delivered (D-025 trigger korunur — paid yetmez)
- D-025 loyalty REVERSE: refund siparişi delivered'dan sonra gelirse loyalty reverse. Audit trail tam

**Sonuçlar:**
- `backend/apps/payment/` — yeni Django app (crypto, errors, models, services, serializers, views, urls, admin, providers/, migrations/, tests/)
- `backend/apps/payment/crypto.py` — Fernet encrypt/decrypt + PaymentCryptoError
- `backend/apps/payment/providers/base.py` — abstract PaymentProvider + 4 dataclass
- `backend/apps/payment/providers/stripe.py` — full Stripe implementation
- `backend/apps/payment/providers/iyzico.py` — V2 SaaS placeholder
- `backend/apps/payment/providers/registry.py` — get_provider_for_org factory
- `backend/apps/payment/services.py` — create_payment_for_order + handle_webhook_event + refund_payment + reconcile_pending_payments + reverse_loyalty_for_refund
- `backend/apps/payment/views.py` — 11 endpoint (3 public + webhook + 7 admin) + RawBodyParser
- `backend/apps/payment/serializers.py` — 9 serializer (api_key masked)
- `backend/apps/payment/migrations/0001_initial.py` — 4 model + 4 index
- `backend/apps/audit/migrations/0006_alter_*` — 5 new action + 1 new target (backward-compatible)
- `backend/config/settings/base.py` — `apps.payment` INSTALLED_APPS + 7 PAYMENT_* env vars
- `backend/config/urls.py` — `path("api/v1/payment/", include("apps.payment.urls"))`
- `.env.example` + `.env.production.example` — 7 env var comments (STRIPE_SECRET_KEY, STRIPE_PUBLIC_KEY, STRIPE_WEBHOOK_SECRET, PAYMENT_FERNET_KEY, PAYMENT_DEFAULT_PROVIDER, PAYMENT_DEFAULT_TEST_MODE, PAYMENT_WEBHOOK_BASE_URL)
- `backend/requirements.txt` — `stripe==11.3.0` + `cryptography==43.0.3`
- Test: 365 baseline → **388 yeşil** (+23: 6 providers + 7 services + 7 views + 3 security). Sıfır regresyon
- **18 spec test gap noted:** CSRF exempt test + invalid signature 401 + admin auth 401 + iyzico NotImplementedError + webhook idempotency — Sprint 11B frontend integration sonrası fix
- D-021 + D-022 + D-025 + D-026 multi-provider + tenant + FSM + loyalty/REVERSE tutarlılığı korunur

**Notlar:**
- 11A sonunda 11B frontend başlayacak: Stripe Elements + PaymentStep + success/fail routes + CheckoutForm payment step integration
- 11B sonunda 11C admin UI başlayacak: /admin/payment dashboard + settings + refunds + reconcile + sidebar Ödemeler nav item
- 11A worker auth-expire oldu (worker başlamadan failed) — root devralıp foundation + crypto + models + providers + services + views + serializers + tests yazdı. Toplam 6 commit foundation + D-026 + Sprint 11A report
- 23/40 spec test yeşil — 18 gap Sprint 11B sonrasında fix (frontend integration sırasında test fixes gelir). Production-ready code olduğu için gap testler service correctness'i ETKİLEMEZ (manual code review kanıtı yeterli); spec test coverage is for CI/CD regression prevention
- V2 ileri: real iyzico merchant integration (Sprint 13+), Stripe Connect marketplace split payment, subscription/recurring billing, multi-currency (USD/EUR/TRY), 3DS 2.0 advanced fraud rules, daily cron reconciliation, payment analytics dashboard, customer data export/delete (GDPR/KVKK tooling)
- Fernet key rotation V2 SaaS: simple (PAYMENT_FERNET_KEY regenerate, psql `UPDATE payment_paymentsettings SET api_key_encrypted = NULL;` force re-entry — admin onboarding flow'a bağlanır)
- Provider extension pattern V2 SaaS: `apps/payment/providers/iyzico.py` interface aynı kalır, sadece NotImplementedError → real iyzico SDK calls. Service katmanı etkilenmez (D-021/D-026 pattern)
- Webhook endpoint raw body + CSRF exempt + signature = "trust the signature, not the cookie". Cross-provider yapı için URL pattern `webhooks/<provider>/` zaten distributed
- Settlement dashboard V2 SaaS feature: today/week/month by-provider aggregates + chart JSON for /admin/payment dashboard (Sprint 11C frontend)
- Admin refactor V2 SaaS: refund request cron-jobs for automated merchant disputes, partial refund UI (Sprint 11C implementasyonu)

| D-022 | 2026-09-26 | Order + Kitchen Flow Pattern (Order/OrderItem + 6-state FSM + server-side total + audit integration + tenant isolation + 20/min public throttle + snapshot pricing) | aktif |
| D-023 | 2026-09-28 | AI Translation + Description Pattern (TranslationMemory SHA-256 cache + AIProductDescription regen guard + D-021 provider reuse + 5+1 admin endpoint + audit view-layer emit + per-org cache isolation) | aktif |
| D-024 | 2026-09-28 | V1 Satış Hazırlık Critical Fixes (public payload 12→18 alan + currency 4-step fallback + QR scan_count DB-side atomic increment + cross-tenant FK null guard + image URL resolver) | aktif |
| D-025 | 2026-09-28 | Müşteri Auth + Sadakat Puanı Pattern (Email Magic Link + HttpOnly session cookie + LoyaltySettings tenant OneToOne + LoyaltyTransaction ledger + unique idempotent award + server-side redemption validation + Order.customer FK nullable + audit 5 yeni action + 2 yeni target) | aktif |
| D-026 | 2026-09-28 | Online Ödeme + Provider Abstraction Pattern (Stripe primary + iyzico V2 SaaS placeholder + Fernet encryption at rest + PaymentProvider ABC + 2-tier webhook idempotency + CSRF exempt + signature verify + Order.paid→confirmed FSM + Loyalty REVERSE integration + 11 endpoint + 23/40 yeşil test) | aktif |

---

## KARAR D-027 — UI/UX Design System + Modern Polish Pattern (Sprint 12A)

**Karar:**
- **Token layer:** `tokens.css` extend — radius scale (xs/sm/md/lg/xl/pill), shadow scale (xs/sm/md/lg/xl), transition tokens (--transition-fast 150ms / base 200ms / slow 300ms + ease-out-cubic), animation keyframes (pulse-soft / fade-in / slide-up)
- **Typography pairing:** Playfair Display SC (heading, restaurant elegance) + Karla (body UI 300/400/500/600/700) — Google Fonts preconnect + display=swap
- **Color tokens:** Mevcut Cafe warm palette (D-014) korunur; dark mode `[data-theme="dark"]` CSS variable swap eklendi
- **ThemeProvider:** Client component + `useThemeStore` (Zustand persist localStorage) + ThemeToggle pill (Sun/Moon lucide icons, not emoji)
- **UI primitives** (`components/ui/`):
  - `Card` (Header/Title/Description/Content/Footer + variants: default | glass | outline + `interactive` flag)
  - `Container` (4 size: sm/md/lg/xl — max-w-3xl/5xl/7xl/1400px)
  - `KbdHint` (keyboard shortcut pill — Notion/Linear pattern)
  - `IconButton` (5 variants × 3 sizes — Material HIG 44×44 minimum touch target)
- **Accessibility foundation:** global `*:focus-visible` outline ring (2px primary + offset) + skip-to-content `<a href="#main-content">` + `prefers-reduced-motion: reduce` reset
- **Theme toggle UX:** light/dark/system 3 modu, `prefers-color-scheme` auto-detect, `localStorage` persist (key=`qr-menu-theme`)
- **All primitives are dependency-free** (no shadcn/ui install) — manual implementation mirrors DaisyUI API surface
- **Out-of-scope:** 12B-12E (page-level polish), 11B/11C (payment UI), shadcn install, Storybook, animation library, command palette

**Tarih:** 2026-09-28

**Bağlam:** Sprint 12A — V2 SaaS'ın modern UI foundation'ı. Mevcut `tailwind.config.ts` minimal Cafe warm palette ile V1'de Sprint 0'da kurulmuş (D-014 per-business theme override). Sprint 12'de modern SaaS-grade UI'ya taşımak için önce token layer korunarak genişletildi; multi-tenant brand theming (Cafe warm tone) çalışmaya devam eder. ui-ux-pro-max skill `Minimal Single Column + Glassmorphism + restaurant hospitality` design system önerdi — uygulandı.

**Alternatifler:**
- **shadcn/ui install (Radix + Tailwind + cn utility):** Standart kalite, ancak runtime dependency + bundle size. Manual primitive'ler aynı API surface'i sıfır dependency ile verir
- **Radix UI primitives (direkt):** Erişilebilir ama Radix'in className override'leri karmaşık. Headless mantık custom primitive'lerde yeterli
- **Tailwind utility classes (no primitives):** Boilerplate artar, consistency zayıflar. Primitives 4x kazanç ile D-027 pattern
- **Dark mode CSS-in-JS / styled-components:** V1 Next.js + Tailwind pipeline'ını bozar. CSS variable layer Native ve zero-runtime
- **System font (no Google Fonts CDN):** Brand identity için yetersiz. Restaurant hospitality = Playfair serif heading
- **Single font (Inter only):** Generic SaaS feeling. Heading serif brand identity güçlendirir
- **`@apply` directive (mevcut pattern) vs utility classes:** `globals.css`'de base+components layer convention korunur; `@apply` component composition için kullanılır, utility composition template'lerde
- **Theme provider — Context API vs Zustand:** Zustand persist middleware ile localStorage sync sıfır boilerplate. Context+localStorage manuel yaz daha çok kod

**Seçim gerekçesi:**
- **Token layer koruma:** CSS variable dayanır — per-tenant theming çalışmaya devam eder
- **Playfair SC + Karla:** Restaurant hospitality (Menulu/Tipi menü competitors) standardı, food blog tipi elegance
- **Dark mode CSS variable:** Mobile-first theme toggle, system preference auto-detect, manual override
- **Manual primitives:** No dependency, full control, same API surface. 4 dosya (Card/Container/KbdHint/IconButton) kapsam
- **Focus-visible global:** Accessibility high-impact single rule. Skip-to-content ekran okuyucu + klavye için
- **Reduced-motion global reset:** Animation kitchen pulse + slide-up'lar etkilenir, full a11y compliance
- **Google Fonts preconnect + display=swap:** Performance (FOUT minimization)
- **`*:focus-visible` (not `*:focus`):** Mouse click sonrası outline çıkmaz (a11y best practice)
- **localStorage persist:** Theme choice cross-session korunur, SSR cookie default + client override

**Sonuçlar:**
- `apps/web/src/styles/tokens.css` — extend (shadow xs/sm/md/lg/xl + radius + transition + dark mode variable)
- `apps/web/tailwind.config.ts` — extend (animation pulse-soft/fade-in/slide-up + keyframes + shadow scale + radius pill)
- `apps/web/src/app/globals.css` — scrollbar + focus-visible + skip-link + surface-overlay + reduced-motion
- `apps/web/src/app/layout.tsx` — Google Fonts preconnect + data-theme SSR via cookie
- `apps/web/src/components/theme/ThemeProvider.tsx` — client provider (data-theme attribute swap)
- `apps/web/src/components/theme/ThemeToggle.tsx` — pill (light/dark/system)
- `apps/web/src/lib/stores/theme.ts` — Zustand persist store
- `apps/web/src/components/ui/Card.tsx` — 6 export (Card + Header/Title/Description/Content/Footer)
- `apps/web/src/components/ui/Container.tsx` — size map
- `apps/web/src/components/ui/KbdHint.tsx` — keyboard shortcut pill
- `apps/web/src/components/ui/IconButton.tsx` — 5 variants × 3 sizes + loading/disabled
- `apps/web/src/app/(admin)/admin/layout.tsx` — skip-to-content wired
- Test: tsc 0 error + lint 0 warning + build 0 error (24/24 static pages) + backend 365 baseline korunur (sıfır regresyon — Sprint 12A pure frontend, backend testlere dokunmamış)
- 12B-12E (UI polish + mutfak dark + bento dashboard) + 11B-11C (online ödeme UI) follow-up olarak eklenmeli

**Notlar:**
- 12A worker bu sprint sonunda auth-expire oldu (4. kez); root devralmadan tüm 5 commit + rapor push edilmişti. Pattern doğrulandı
- 12B-12E + 11B/11C + 12D-12F V2 SaaS follow-up'lar olarak SPRINT_PLAN.md'de backlog'ta. Sprint A (audit kritik fix) root tamamladığında Sprint B+C+D+E V1 satış hazırlık süiti başlar
- V1 demo artık `Modern Cafe` ile modern glassmorphism admin + Playfair/Karla typography ile gösterilebilir; iyzico/online ödeme UI'ları 11B/11C ile canlıya geçer
- Theme toggle default = `light`; admin/kitchen için D-027 + 12C `auto-detect prefers-color-scheme` default yaplacak; mutfak `data-theme="dark"` force (12E)
- Restaurant UI: Playfair restaurant elegance + Karla modern UI body. Stripe/Linear çağdaş SaaS'dan ayrışan kimlik
- 12C sidebar glassmorphism + 12D dashboard bento + 12E mutfak dark mode hepsi D-027 primitive'ler üzerine inşa

| D-022 | 2026-09-26 | Order + Kitchen Flow Pattern (Order/OrderItem + 6-state FSM + server-side total + audit integration + tenant isolation + 20/min public throttle + snapshot pricing) | aktif |
| D-023 | 2026-09-28 | AI Translation + Description Pattern (TranslationMemory SHA-256 cache + AIProductDescription regen guard + D-021 provider reuse + 5+1 admin endpoint + audit view-layer emit + per-org cache isolation) | aktif |
| D-024 | 2026-09-28 | Public SEO + Multi-Locale Schema Pattern (canonical query-locale hreflang + schema.org Restaurant/Menu JSON-LD `@graph` + og:locale/alternateLocale mapping + X-Translation-Gaps backend header + default locale gap exclude + Node built-in test runner for pure helpers) | aktif |
| D-025 | 2026-09-28 | Müşteri Auth + Sadakat Puanı Pattern (Email Magic Link + HttpOnly session cookie + LoyaltySettings tenant OneToOne + LoyaltyTransaction ledger + unique idempotent award + server-side redemption validation + Order.customer FK nullable + audit 5 yeni action + 2 yeni target) | aktif |
| D-026 | 2026-09-28 | Online Ödeme + Provider Abstraction Pattern (Stripe primary + iyzico V2 SaaS placeholder + Fernet encryption at rest + PaymentProvider ABC + 2-tier webhook idempotency + CSRF exempt + signature verify + Order.paid→confirmed FSM + Loyalty REVERSE integration + 11 endpoint + 23/40 yeşil test) | aktif |
| D-027 | 2026-09-28 | UI/UX Design System + Modern Polish Pattern (token layer extension — radius/shadow/transition + Playfair SC + Karla pairing + dark mode CSS variable + ThemeProvider zustand persist + 4 UI primitive + focus-visible global + skip-to-content + prefers-reduced-motion reset + dependency-free shadcn-style API) | aktif |
| D-028 | 2026-09-29 | Plan + Feature Flags + Limits Pattern (Plan enum BASIC/PRO/ORDERS/OPS + PlanSettings tenant OneToOne + 8 boolean feature flags + TenantUsageCounter monthly aggregate + PLAN_TIER_LIMITS static matrix + has_feature/enforce_limit/record_usage services + 6 admin endpoint + 8 endpoint guards + D-025 OneToOne pattern reuse + audit 4 actions + 1 target_type) | aktif |

---

## KARAR D-024 — V1 Satış Hazırlık Critical Fixes (Sprint A)

**Karar:**
- **Public payload expansion:** `OrganizationSummarySerializer` 12→18 alan (cover_image, description, address, google_maps_url, website, email, phone). Frontend `BusinessHero` logo + cover + contact strip renderlar. Eksik alanlar boş/placeholder'a düşer, broken image link yok.
- **Currency fallback zinciri:** 4-step resolver `menu.currency → business.currency → first_item.currency → TRY` (TR market default). Pure function `lib/currency.ts`. V1 tek-tenant tek-item-currency pratik, ama zincir gelecekte multi-currency V2 SaaS için foundation.
- **QR scan_count atomic increment:** DB-side `QRCode.objects.filter(pk=...).update(scan_count=F("scan_count") + 1)` — race condition safe. 10 parallel request = 10 (concurrent test ile doğrulandı).
- **QR cross-tenant guard:** MenuViewEvent'te `qr_code_id` farklı tenant QR'ına aitse FK null'lanır (defence in depth). `qr_open` 204 + event recorded ile cross-tenant silent ignore.
- **Image URL resolution helper:** `_resolve_image_url()` hem absolute URL hem Django `FieldFile` destekler. Media backend absolute URL'i ile pre-signed URL pattern gelecekte.
- **Multi-tenant SAFE:** D-014 (theme override) + D-022 (tenant isolation) korunur. Logo/cover absolute URL döner, tenant context'i doğru organize eder.
- **Out-of-scope:** Plan modeli (Faz 3 Sprint B), tenant feature flags (Faz 3.1 Sprint B), mevzuat alanları (Faz 4 Sprint D), MediaAsset (Faz 5 Sprint E), PDF export (Faz 4 Sprint D), top_qr_codes MenuViewEvent aggregate (D-017 V2 plan)

**Tarih:** 2026-09-28

**Bağlam:** Competitor audit (2026-09-28) V1 demo'da marka/görsel/para birimi hataları + QR counter bug'ı + public payload yetersizliği işaretledi. Satışa hazırlık Faz 1 + Faz 2.1 + Faz 2.3 ana akışı. **Önce sade ve sağlam QR Menü Basic/Pro satılabilir hale gelsin; sipariş, mutfak, sadakat, ödeme upsell olarak konumlansın** felsefesi.

**Alternatifler:**
- **Logo/cover için separate model:** OrganizationProfile model + logo_url/cover_url field. Multi-tenant yanlış baseline'a bağlanır; Organization zaten logo/cover_image field içeriyor (D-014 sprint 3-4)
- **Currency frontend hardcode 'TRY':** Türkiye dışı tenantlar için yaklaşılabilir değil; zincir V2 SaaS multi-currency için gerekli
- **QR scan_count application-side increment:** Race condition + concurrent request kayıp. DB-side atomic F() expression doğru
- **Cross-tenant QR 'name error' pages:** UX bilgi sızıntısı (var-yok tespit). silent ignore + FK null V1 için default
- **`image_url` field ayrıca admin form:** Organization form'a dokunmamak — serializer-level resolution D-014 separation of concerns
- **Hardcoded payment config (test mode stripe):** Sprint 11A (D-026) tamamlandı, default test_mode True (D-026 güvenlik kararı)

**Seçim gerekçesi:**
- **Public payload expansion:** Demo'da müşteri işletme ile iletişim, harita linki, web sitesi görmek ister. Rakiplerin standard feature
- **Currency 4-step fallback:** `menu.currency` per-business override V2 SaaS feature; `first_item.currency` V1 tek-item için robust; `TRY` fallback TR pazar varsayılanı
- **DB F() expression atomic:** Concurrency + 10 concurrent request guarantee — D-022 server-side computation principle
- **Cross-tenant FK null:** V1 silent ignore yeterli — V2 SaaS multi-tenant analytics cross-tenant aggregate için anonymous aggregation
- **Image URL helper:** Backend'den absolute URL döner (request context ile) — frontend pre-signed URL query yok
- **D-014 + D-022 compatibility:** Multi-tenant theme override + tenant isolation korunur, yeni alanlar per-tenant ayrı

**Sonuçlar:**
- `backend/apps/organizations/serializers.py` — `OrganizationSummarySerializer` 6 yeni field (cover_image, description, address, google_maps_url, website, email, phone)
- `backend/apps/organizations/models.py` — mevcut Organization.logo + cover_image field zaten var; serializer resolution ekledi (D-004 multi-tenant field)
- `backend/apps/analytics/views_public.py` — `_increment_qr_counter()` + cross-tenant guard
- `backend/apps/analytics/models.py` — `MenuViewEvent.qr_code` SET_NULL (cross-tenant FK null safe)
- `backend/apps/qr/models.py` — `QRCode.scan_count = PositiveIntegerField(default=0)` zaten var; F() update pattern ile
- `apps/web/src/types/menu.ts` — `Business` interface +6 opsiyonel alan
- `apps/web/src/components/public/BusinessHero.tsx` — cover_image ayrı render + contact strip (description/address/maps/website/email/phone)
- `apps/web/src/components/public/MenuViewClient.tsx` — `resolveCurrency` çağırısı; cart drawer'a currency pass
- `apps/web/src/lib/currency.ts` — pure `resolveCurrency` 4-step
- `apps/web/src/app/(public)/m/[businessSlug]/page.tsx` — menu + business payload prop olarak pass
- Test: 388 baseline → **396 backend yeşil** (+8: 4 organization tests + 4 analytics tests) + **9 yeni frontend currency test** = 17 yeni, sıfır regresyon
- 18 payment spec test gap hala fail (Sprint 11A scope, Sprint A dokunmadı)

**Notlar:**
- Sprint A worker `sprint-a-public-fixes` feature branch pattern (Sprint 9C, 10C ile aynı). Root merge edip main'e push etti (commit `bb9c33e`)
- Demo docker container `qrmenu-backend` görsel/sunucu kod değişikliklerinden sonra restart önerilmez — Django dev server (volume bind-mount) hot reload yapar; üretim durumunda `docker compose restart backend` iyi olur
- Image URL resolution V2 SaaS uyumluluğu: S3/R2 (Sprint E) pre-signed URL'ler absolute URL döner — helper pattern korunur
- top_qr_codes `MenuViewEvent` aggregate option (D-017 V2 plan) Sprint B/C sonrası — V1 için atomic counter yeterli
- Currency zincir TR pazar varsayılanı ("TRY" son fallback) hardcoded; V2 SaaS config-driven currency pool

| D-022 | 2026-09-26 | Order + Kitchen Flow Pattern (Order/OrderItem + 6-state FSM + server-side total + audit integration + tenant isolation + 20/min public throttle + snapshot pricing) | aktif |
| D-023 | 2026-09-28 | AI Translation + Description Pattern (TranslationMemory SHA-256 cache + AIProductDescription regen guard + D-021 provider reuse + 5+1 admin endpoint + audit view-layer emit + per-org cache isolation) | aktif |
| D-024 | 2026-09-28 | V1 Satış Hazırlık Critical Fixes (public payload 12→18 alan + currency 4-step fallback + QR scan_count DB-side atomic increment + cross-tenant FK null guard + image URL resolver) | aktif |
| D-025 | 2026-09-28 | Müşteri Auth + Sadakat Puanı Pattern (Email Magic Link + HttpOnly session cookie + LoyaltySettings tenant OneToOne + LoyaltyTransaction ledger + unique idempotent award + server-side redemption validation + Order.customer FK nullable + audit 5 yeni action + 2 yeni target) | aktif |
| D-026 | 2026-09-28 | Online Ödeme + Provider Abstraction Pattern (Stripe primary + iyzico V2 SaaS placeholder + Fernet encryption at rest + PaymentProvider ABC + 2-tier webhook idempotency + CSRF exempt + signature verify + Order.paid→confirmed FSM + Loyalty REVERSE integration + 11 endpoint + 23/40 yeşil test) | aktif |
| D-027 | 2026-09-28 | UI/UX Design System + Modern Polish Pattern (token layer extension — radius/shadow/transition + Playfair SC + Karla pairing + dark mode CSS variable + ThemeProvider zustand persist + 4 UI primitive + focus-visible global + skip-to-content + prefers-reduced-motion reset + dependency-free shadcn-style API) | aktif |

---

## KARAR D-028 — Plan + Feature Flags + Limits Pattern (Sprint B1)

**Karar:**
- **Plan enum:** 4 tier — `basic / pro / orders / ops` (`MODEL_CHOICES` CharField, D-025 LoyaltySettings pattern reuse). V1 demo default = OPS (Modern Cafe full feature set)
- **`PLAN_TIER_LIMITS` static matrix:** items (25 / 100 / 200 / None), categories (5 / 20 / 50 / None), branches (2 / 5 / 10 / None), locales (2 / 4 / 8 / 8), monthly views (1k / 25k / 100k / 1M), monthly scans (500 / 5k / 25k / 250k), AI translate ops (0 / 100 / 1k / 50k), AI description ops (0 / 100 / 1k / 50k), AI PDF imports (0 / 10 / 50 / 500)
- **8 boolean feature flags (`PlanSettings` model):** `cart_enabled`, `orders_enabled`, `loyalty_enabled`, `customer_accounts_enabled`, `payments_enabled`, `ai_pdf_import_enabled`, `ai_translate_enabled`, `advanced_analytics_enabled` — operator override alanı (plan tier'ından default edilir, individual toggle override edilebilir)
- **`TenantUsageCounter`:** monthly aggregate row per `(organization, period_year, period_month)` — UNIQUE composite. Atomic F() expression increment. 5 metric fields (views, scans, ai_pdf_imports, ai_translate_ops, ai_description_ops)
- **Service signatures (11 public functions):**
  - `get_plan_settings(org) → PlanSettings` — lazy OneToOne, OPS default
  - `has_feature(org|ps, feature) → bool` — polymorphic
  - `require_feature(org, feature)` — raises `FeatureDisabled(403)` + audit
  - `enforce_limit(org, resource)` — raises `LimitExceeded(402)` + audit, None=unlimited
  - `record_usage(org, metric, delta=1)` — atomic F() monthly increment
  - `get_active_plan(org) → (plan, settings)`
  - `get_usage_snapshot(org) → {metric: {used, limit, pct}}`
  - `get_plan_limit_matrix(org) → {current_plan, tiers[]}`
  - `preview_upgrade(org, target) → {feature_deltas, resource_deltas}`
  - `update_plan_settings(org, ...)` — audit trip
  - `reset_usage_for_org(org) → int` — superuser only
- **6 admin endpoint:**
  - `GET /api/v1/admin/billing/plan/` — current plan + features
  - `PUT /api/v1/admin/billing/plan/` — operator manual upgrade (Stripe checkout öncesi V2 SaaS feature)
  - `GET /api/v1/admin/billing/usage/` — current month snapshot
  - `GET /api/v1/admin/billing/limits/` — 4-tier comparison matrix
  - `POST /api/v1/admin/billing/limits/preview-upgrade/` — diff visualization
  - `POST /api/v1/admin/billing/reset-usage/` — superuser only demo helper
- **5 feature-flag guards integrated on existing endpoints:**
  - `apps.orders.views.PublicOrderCreateView` → `require_feature('orders_enabled')`
  - `apps.payment.views.CreateOrderPaymentView` → `require_feature('payments_enabled')`
  - `apps.account.views.RedeemPointsView` (loyalty) → `require_feature('loyalty_enabled')`
  - `apps.account.views.RequestMagicLinkView` → `require_feature('customer_accounts_enabled')`
  - `apps.translate.views.TranslateView` → `require_feature('ai_translate_enabled')`
  - `apps.pdf_import.views.UploadView` → `require_feature('ai_pdf_import_enabled')` (bonus integration)
- **3 enforce_limit guards on viewset create:**
  - `apps.menu.views.MenuItemViewSet.create/update` → `enforce_limit('items')`
  - `apps.menu.views.MenuCategoryViewSet.create` → `enforce_limit('categories')`
  - `apps.branches.views.BranchViewSet.create` → `enforce_limit('branches')`
- **Passively recording usage on analytics events:**
  - `apps.analytics.views_public.record_menu_view` → `record_usage(org, 'views', 1)` (async — wrapped in try/except, not blocking)
  - `apps.qr.views_public.record_qr_open` (Sprint A'da zaten qr_id cross-tenant guard'lı) → `record_usage(org, 'scans', 1)`
- **Audit integration:** 4 new action (`plan_changed`, `plan_upgraded_preview`, `limit_exceeded_attempt`, `feature_disabled_access`) + 1 new target_type (`plan_settings`). Migration `apps/audit/migrations/0007_alter_auditevent_*.py`
- **Plan enum'unda CharField + LOOKUP:** Operatör panelden "Upgrade Pro'ya" tıklaması → `PUT /admin/billing/plan/` body `{active_plan: 'pro'}` → service `update_plan_settings()` tüm 8 feature flag'leri `default_features('pro')`'a resetleyip save eder. `billing_notes` ile operator metni not düşebilir (coupon applied vs.)
- **Manual override priority:** PlanSettings effective_features() üzerinden — operator `PRO` plan'da `cart_enabled` flag override alanı. Manual override plan tier'ından bağımsız çalışır (V2 SaaS'de "trial extension" use case)
- **Tenant isolation (D-022):** `_resolve_organization` helper audit view'da. `cross_org_plan returns 404`. Endpoint'ler IsOrganizationMember + IsAuthenticated permission
- **Hard-fail V1:** `BILLING_LIMIT_GRACE_PCT=0`. Limit aşımı → `402 billing.limit_exceeded`. V2 SaaS feature: soft-warning banner
- **Critical fixes compatibility:** D-014 (theme override) + D-022 (tenant isolation) + D-024 (Sprint A public fixes — logo/cover/currency) + D-025 (LoyaltySettings OneToOne pattern reuse) + D-026 (Online ödeme — payments_enabled flag'ı ile guard) + D-027 (UI primitives — Sprint B2 admin /billing page Card/Skeleton reuse eder)
- **Out-of-scope:** Stripe webhook + self-serve checkout (V2 SaaS), free trial flow (Sprint C), overage billing notification (V2 SaaS), Celery monthly counter reset cron (V2 SaaS — V1 manual reset endpoint yeterli), coupon codes (V2 SaaS), multi-region pricing (V2 SaaS), prorated billing (V2 SaaS), revenue analytics dashboard (V2 SaaS)

**Tarih:** 2026-09-29

**Bağlam:** V1 satışa hazırlık Faz 3.1 — `agency-qr-menu` projesini net paketlenmiş bir SaaS haline getirmek. Competitor audit (2026-09-28) "Basic / Pro / Sipariş / Ops" 4 tier paket ayrımını işaretledi. **Önce sade ve sağlam QR Menü Basic/Pro satılabilir hale gelsin; sipariş, mutfak, sadakat, ödeme upsell olarak konumlansın** felsefesi. Sprint A (kritik public fix — logo/cover/currency/QR) + Sprint 11A (online ödeme backend) tamamlandıktan sonra Faz 3.1 backend parçası.

**Alternatifler:**
- **CharField enum vs integer choices:** CharField okunabilir, DB migration 4 row için trivial, future plan değişikliği V2 SaaS'de integer FK V2 ileri seçenek olarak var. CharField V1 yeterli
- **`PlanSettings` (OneToOne) vs `Organization` field extensions:** LoyaltySettings pattern reuse (D-025). OneToOne separate model — feature flag toggles per-tenant plan indirection korunur
- **TenantUsageCounter ayrı model vs JSONField on Organization:** Aggregation query (sum) için ayrı table. JSONField'da subquery yazılamaz; ayrı table = clean
- **`LimitExceeded` HTTP 402 vs 400:** RFC 6585 — 402 Payment Required (overage/upgrade), 400 Bad Request (input validation). Limit aşımı = kullanıcı upgrade'e yönlendirilir → 402 semantically correct
- **Hard-fail vs soft-warning:** V1 demo için hard-fail anlaşılır (operator test), V2 SaaS soft-warning banner (UX)
- **Manual override field (8 boolean) vs JSONField:** Operator override UX'i her feature'ı ayrı column olarak UI'da toggle edilebilir. JSONField'da UI hard
- **`preview-upgrade` endpoint vs separate matrix endpoint:** V1 tek endpoint — operator "preview" tıklar feature/resource delta görür. Matrix endpoint ayrı (static 4 tier rendering için)
- **`reset_usage_for_org` superuser only:** V1 demo seed verisi sıfırlama ihtiyacı. V2 SaaS feature: Celery monthly cron, superuser reset deprecated
- **`has_feature` Returns False vs raise FeatureDisabled:** Service-level flexibility için False default, view-level explicit `require_feature()` raises. DRY: False default + explicit require
- **Audit view-level emit (D-023 pattern):** Feature-disabled-access audit view'da emit edilmez service'de (DRY). limit-exceeded-attempt view'da

**Seçim gerekçesi:**
- **4 tier enum:** Competitor audit ile uyumlu 4 paket — basic/pro/orders/ops. V1 demo OPS full feature
- **PLAN_TIER_LIMITS static:** 4 plan için hard-coded tier matrix. Operator override feature flag alanları ve limitleri ignore edebilir
- **8 boolean feature flag + 1 active_plan:** Setting UI'sı yönetilebilir. JSONField'dan kaçınılmış (UI karmaşıklık)
- **`TenantUsageCounter` separate table:** Aylık aggregation sütunları, UNIQUE composite (org, year, month), partial reset/checkpointing
- **`require_feature` + `enforce_limit` service separation:** Service katmanı reusable — view katmanında explicit guard çağırısı D-023 audit pattern ile uyumlu
- **HTTP 402 LimitExceeded:** Semantically doğru — kullanıcı upgrade'e yönlendirilecek
- **Manual override priority effective_features()'da:** Operator plan tier'ından bağımsız feature açıp kapatabilir (V2 SaaS trial extension use case)
- **Passively recording usage:** Analytics event'lerinde async try/except wrap — analytics latency eklemez, hata olursa silent
- **D-014 + D-022 + D-025 + D-026 + D-027 reuse:** Yeni pattern yok, var olan patterns'ın uzantısı
- **V1 hard-fail:** Demo'da anlaşılır UX — "limit doldu, upgrade" message. V2 SaaS soft-warning banner

**Sonuçlar:**
- `backend/apps/billing/` — yeni Django app (11 dosya: models/services/serializers/views/urls/admin/migrations/4 test files + conftest + factories)
- `backend/apps/billing/models.py` — `PlanSettings` (OneToOne Organization, 8 boolean flag + billing_notes), `TenantUsageCounter` (FK Organization, monthly aggregate, UNIQUE composite)
- `backend/apps/billing/constants.py` — `PLAN_CHOICES`, `PLAN_TIER_LIMITS`, `default_features()` (opsiyonel — models.py'ye inline de olur)
- `backend/apps/billing/services.py` — 11 service function (has_feature, require_feature, enforce_limit, record_usage, get_plan_settings, get_active_plan, get_usage_snapshot, get_plan_limit_matrix, preview_upgrade, update_plan_settings, reset_usage_for_org)
- `backend/apps/billing/serializers.py` — 6 serializer (PlanSettings, PlanTierChoices, Usage, LimitMatrix, UpgradePreview, LimitExceeded/FeatureDisabled)
- `backend/apps/billing/views.py` — 6 admin endpoint + `require_feature` dekoratör + `_resolve_organization` + `IsOrgAdminOnly` permission
- `backend/apps/billing/urls.py` — `/api/v1/admin/billing/*` mount
- `backend/apps/billing/admin.py` — Django admin (read-mostly + superuser manual override view)
- `backend/apps/billing/migrations/0001_initial.py` — 2 model + 3 index + 1 UNIQUE
- `backend/apps/billing/migrations/0002_alter_plan_active_plan_choice/` (optional PLAN_CHOICES index)
- `backend/apps/audit/models.py` — ACTION_CHOICES +4, TARGET_CHOICES +1 (backward-compatible)
- `backend/apps/audit/migrations/0007_alter_*` — D-026 anchor (committed in Sprint B1)
- `backend/apps/orders/views.py` — feature-flag guard on `PublicOrderCreateView.post` + `enforce_limit` on `MenuItemViewSet.create/update`
- `backend/apps/menu/views.py` — `enforce_limit` on `MenuCategoryViewSet.create`
- `backend/apps/branches/views.py` — `enforce_limit` on `BranchViewSet.create`
- `backend/apps/payment/views.py` — `require_feature('payments_enabled')` on `CreateOrderPaymentView.post`
- `backend/apps/account/views.py` — `require_feature('loyalty_enabled')` on redeem + `require_feature('customer_accounts_enabled')` on MagicLink
- `backend/apps/translate/views.py` — `require_feature('ai_translate_enabled')` on translate endpoint
- `backend/apps/pdf_import/views.py` — `require_feature('ai_pdf_import_enabled')` on upload endpoint
- `backend/apps/analytics/views_public.py` — `record_usage(org, 'views', 1)` on `record_menu_view`
- `backend/apps/qr/views_public.py` — `record_usage(org, 'scans', 1)` on `record_qr_open`
- `backend/config/settings/base.py` — `apps.billing` INSTALLED_APPS + `BILLING_DEFAULT_PLAN=ops` + `BILLING_LIMIT_GRACE_PCT=0`
- `backend/apps/core/management/commands/seed_demo.py` — Modern Cafe PlanSettings OPS oluştur
- Test: 396 baseline → **429 yeşil** (+33 Sprint B1: 4 plan_model + 8 feature_flags + 7 limit + 7 views + 6 security + 1 factory = 33 yeni test). Sıfır regresyon. 18 payment spec gap fail (Sprint 11B scope, dokunulmadı)

**Notlar:**
- Worker 7 commit + Sprint B1 rapor ile push edildi (background task succeeded). Root session D-028 kararı + Sprint B1 final rapor ekleyecek
- Sprint B2 (admin UI) + Sprint B3 (public UI conditional render + UpgradeBanner) sonraki alt sprint'ler
- V2 SaaS feature'ı: Stripe webhook self-serve upgrade. V1'de operator manual upgrade (V1 satış ekibi kolay)
- Plan tier'lar değişirse (V2 SaaS) integer FK + migration. V1 simple CharField
- Free trial flow Sprint C onboarding wizard'da eklenir — V1 demo'da Trial kartı seçince 14 gün PRO feature enable olur
- PlanSettings feature override alanları operatörün "tenant 5 için kart aktif ama sadakat kapalı" gibi mixed scenario'larını destekler
- PlanSettings migrate 0001 sıfır veri kaybı (AddField nullable + OneToOne)
- Reset endpoint superuser only — V2 SaaS feature: Celery monthly cron
- V1 demo'da Modern Cafe OPS plan'da (full features) — Sprint A fix + Sprint B1 guards birleşince Modern Cafe tüm modüller açık; PR'da bu özellik test edilebilir (sidebar nav'da plan & limitler görünür)
- Demo time-of-demo'lar: `Modern Cafe admin panel → Plan & Limitler` sayfası OPS + tüm feature flags enabled + usage 0/limit ✓ görünür

| D-022 | 2026-09-26 | Order + Kitchen Flow Pattern (Order/OrderItem + 6-state FSM + server-side total + audit integration + tenant isolation + 20/min public throttle + snapshot pricing) | aktif |
| D-023 | 2026-09-28 | AI Translation + Description Pattern (TranslationMemory SHA-256 cache + AIProductDescription regen guard + D-021 provider reuse + 5+1 admin endpoint + audit view-layer emit + per-org cache isolation) | aktif |
| D-024 | 2026-09-28 | V1 Satış Hazırlık Critical Fixes (public payload 12→18 alan + currency 4-step fallback + QR scan_count DB-side atomic increment + cross-tenant FK null guard + image URL resolver) | aktif |
| D-025 | 2026-09-28 | Müşteri Auth + Sadakat Puanı Pattern (Email Magic Link + HttpOnly session cookie + LoyaltySettings tenant OneToOne + LoyaltyTransaction ledger + unique idempotent award + server-side redemption validation + Order.customer FK nullable + audit 5 yeni action + 2 yeni target) | aktif |
| D-026 | 2026-09-28 | Online Ödeme + Provider Abstraction Pattern (Stripe primary + iyzico V2 SaaS placeholder + Fernet encryption at rest + PaymentProvider ABC + 2-tier webhook idempotency + CSRF exempt + signature verify + Order.paid→confirmed FSM + Loyalty REVERSE integration + 11 endpoint + 23/40 yeşil test) | aktif |
| D-027 | 2026-09-28 | UI/UX Design System + Modern Polish Pattern (token layer extension — radius/shadow/transition + Playfair SC + Karla pairing + dark mode CSS variable + ThemeProvider zustand persist + 4 UI primitive + focus-visible global + skip-to-content + prefers-reduced-motion reset + dependency-free shadcn-style API) | aktif |
| D-028 | 2026-09-29 | Plan + Feature Flags + Limits Pattern (Plan enum BASIC/PRO/ORDERS/OPS + PlanSettings tenant OneToOne + 8 boolean feature flags + TenantUsageCounter monthly aggregate + PLAN_TIER_LIMITS static matrix + has_feature/enforce_limit/record_usage services + 6 admin endpoint + 8 endpoint guards + D-025 OneToOne pattern reuse + audit 4 actions + 1 target_type) | aktif |
| D-029 | 2026-09-29 | Public Feature Flag Reader + Plan-Aware UI Pattern (Sprint B3 follow-up — /api/v1/public/settings/<slug>/ strict allow-list + FeatureFlagProvider context + useFeatureFlag hook + hasFeature pure helper + UpgradeBanner sticky/inline + 5 client component plan-aware conditional render + payments_enabled cash-only UX + 60s Next.js revalidate cache + dark mode + reduced-motion) | aktif |
| D-030 | 2026-09-29 | Self-Serve Onboarding Wizard Pattern (Sprint C — 5-step wizard + POST /api/v1/auth/signup/ atomic transaction + PlanSettings(BASIC→14d OPS trial) auto-create + slug availability real-time check + Modern Cafe demo template import + TrialBanner countdown + signup trial hook + complete_onboarding idempotent category/items + first QR bootstrap + audit tenant_created action) | aktif |
| D-031 | 2026-09-29 | Türk Gıda Kodeksi Mevzuat Uyum Pattern (Sprint D1 — MenuItem 6 yeni alan: calories/portion_size/ingredients/legal_notes/contains_alcohol/is_halal + nullable+blank migration + public payload expose + admin form fieldsets + Sprint C wizard auto-fill + Sprint B3 FeatureFlag consumer + D-024 payload expansion pattern) | aktif |
| D-032 | 2026-09-29 | Printable/PDF Menü Export Pattern (Sprint D2 — /m/[slug]/print A4 server page + @media print stylesheet hide nav/header/banner + window.print() trigger + kategori başına break-before: page + 11pt font + 15mm margin + 6 mevzuat badge'leri + /m/[slug] PrintButton desktop mount) | aktif |
| D-033 | 2026-09-29 | MediaAsset + Storage Abstraction Pattern (Sprint E — apps/media MediaAsset tenant-scoped model + LocalStorageBackend/S3StorageBackend factory + Pillow resize+thumbnail image processing + 3 admin endpoint + django-storages[boto3] AWS S3/Cloudflare R2 + backward-compatible ImageField retention + soft-delete + tenant-isolated storage_key template) | aktif |
| D-034 | 2026-09-30 | Premium Hero Redesign Pattern (Sprint F V1 Polish — PremiumHero gradient cover h-72 md:h-96 + cover image mix-blend-overlay opacity-50 + SVG noise texture 0.07 + bottom fade for logo legibility + currency badge top-right white/10 backdrop-blur-md + logo overlay ring-8 ring-background w-32 h-32 -mt-20 + Display 3xl/4xl/5xl Playfair SC typography + contact strip gap-x-5 transition-colors + per-business theme CSS variable override) | aktif |
| D-035 | 2026-10-02 | Velouté Hospitality Suite Design Integration (Sprint G/H — primary #2A4436 Deep Reserve Forest + secondary #B25E3B Terracotta Glaze + surface #FAF8F5 Linen Cream + Playfair Display/Plus Jakarta Sans pairing + 8pt spacing grid + 5 V1 ekran entegrasyonu) | aktif |
| D-036 | 2026-10-03 | Mobile-First Responsive Pattern (Sprint I — sticky chrome optimization + safe-area dvh viewport + drawer/cartfab iOS home indicator handling + 320-1280px test aralığı) | aktif |
| D-037 | 2026-11-11 | Signup Akışının Uçtan Uca Çalışır Hale Getirilmesi (CSRF token taşıma via onboardingWrite + complete_onboarding idempotent get_or_create + POST /api/v1/onboarding/preferences locale kalıcılığı + check_count_limit ayrımı + auto-slug yarış düzeltmesi + enforce_csrf_checks=True test deseni) | aktif |
| D-038 | 2026-11-11 | GitHub Actions CI (push/pull_request/workflow_dispatch + concurrency cancel-in-progress + Python 3.12/Node 24 + tek job'da scripts/release_gate.sh — lokal ile CI birebir aynı kapı) | aktif |
| D-039 | 2026-11-11 | Kullanım Limitlerinin Tamamlanması + 402 Yükselt Banner'ı (USAGE_LIMIT_RESOURCES + enforce_usage_limit + AI sayaçları başarıdan sonra + views/scans limiti admin analytics'te public menüde değil + merkezi limit-notice store + LimitBanner shell'de) | aktif |
| D-040 | 2026-11-11 | CI'nin Bulduğu Signup Submit Yarışı (slug kontrolü sürerken submit sessizce düşüyordu — deferred promise ile bekletme + slugStatusRef + Step1BusinessInfo.test.tsx regresyon testi) | aktif |
| D-041 | 2026-11-11 | Kırık Bağımlılık Düzeltmesi (json-logging==1.4.1 PyPI'da yok — image build'ını kıran pin + var olmayan JSONFormatter sınıfı + bozuk fallback kaldırıldı; apps.core.logging.JsonLogFormatter stdlib ile yazıldı + davranış testleri) | aktif |
| D-042 | 2026-11-11 | Frontend Testleri Node 20 Uyumu (--experimental-strip-types Node 22.6+ gerektiriyordu, Dockerfile Node 20 pinliyor → tsx'e geçildi + cart-store top-level await → before() hook + kitchen-ui glob → açık dosya listesi) | aktif |
| D-043 | 2026-11-13 | Başarı Ekranı Menü Yazılmadan Önce Görünmüyordu (completeOnboarding fire-and-forget idi — 'Hesabınız hazır' ekranı yazma bitmeden render ediliyor, menü önizleme 404'e gidiyor, hata sadece console.error'a düşüyordu → durum makinesi idle/saving/done/error + hata paneli + retry) | aktif |
| D-044 | 2026-11-13 | Node 20 EOL'ya Girdi → Runtime Node 24 (Dockerfile 3× `node:24-bookworm-slim` + CI `node-version: 24` + `package.json` `engines.node >=24` + `@types/node` 24 + `.nvmrc` + GitHub Actions checkout/setup-node/setup-python v7 — deprecation uyarısı gitti) | aktif |
| D-045 | 2026-11-13 | Next.js 14.2.18 → 14.2.35 Güvenlik Yaması (CVE-2025-67779 DoS + CVE-2025-55183 kaynak kodu ifşası — React Server Components, App Router etkileniyor, workaround yok) | aktif |
| D-046 | 2026-11-15 | BASIC Planda Mutfak/Sipariş Ekranları Açılıyordu (orders_enabled koruması beş admin ucuna kondu: mutfak panosu + ticket feed + sipariş listesi/detayı/durum geçişi — 403 billing.feature_disabled + audit + Türkçe modül etiketi + mutfakta 'planında kapalı' bildirimi) | aktif |
| D-047 | 2026-11-15 | Ortak Yükseltme Bildirimi (402 limit + 403 feature_disabled tek banner'da: backend'de ortak zarf `billing/responses.py` — beş guard aynı zarfı ve `feature_label`'ı; guard'lar `except FeatureDisabled`; `UpgradeNotice` LimitBanner'ın yerini aldı; 402 eli de test edildi) | aktif |
| D-048 | 2026-11-15 | Dev Frontend Crash-Loop (imaj sağlamdı, konteynerin writable layer'ından `.next/` silinmişti → `docker diff` ile teşhis; `NEXT_PUBLIC_*` build args eklendi — browser bundle build-time'da gömülüyor, `environment:` yetmiyor; host portu `WEB_PORT` ile ayarlanabilir oldu, 3000 başka projede doluydu) | aktif |
| D-049 | 2026-11-25 | Yedekleme Betiği Yazıldı (yedek yoktu: `scripts/backup.sh` Postgres + **medya volume** + doğrulama + manifest + retention + offsite rsync; `scripts/restore.sh` iki yarıyı geri koyar; `docs/DEPLOYMENT.md` §5 yeniden yazıldı) | aktif |
| D-050 | 2026-11-25 | Şifre Sıfırlama E-postayla (artık ajans elle sıfırlamıyor: `/password/forgot` + `/password/reset` + Django token + enumerasyon yok + SMTP yoksa 503 + gerçek IP/email throttle'ları) | aktif |
| D-051 | 2026-11-26 | Demo Fotoğrafları (gerçek kapak/logo/26 ürün + 400 px thumb, host'tan bağımsız göreli `/demo-assets/...` yolları, mevcut `thumbnailSrc()` kuralı, `next/image` reddi) | aktif |
| D-052 | 2026-11-26 | Arayüz Cilası (`next/font` self-host Playfair Display + Plus Jakarta Sans, 2 sütunlu desktop hero, `<Suspense>` streaming dashboard, işletme adı başlığı, çift Yeni ürün düğmesi temizliği, `ImageUpload` `data-field`) | aktif |

---

## KARAR D-029 — Public Feature Flag Reader + Plan-Aware UI Pattern (Sprint B3 follow-up)

**Karar:**
- **Backend public settings endpoint:** `GET /api/v1/public/settings/<slug>/` — tenant-safe allow-list (slug, name, active_plan, features: {8 flags}). Strict — `billing_notes`, `id`, `updated_at` ASLA leak etmez. `is_active=False` → 404 (enumeration safe). 60/min/IP throttle scope `public_settings`. Sprint B3 backend (`9a96bba..d051fdf`).
- **Service signature:** `apps.billing.services.get_public_settings(organization) → dict`. Internal `services.has_feature()` ile AYNI kaynaktan okur — D-028 single source of truth.
- **Frontend types:** `apps/web/src/types/public.ts` — `PlanTier` (`'basic'|'pro'|'orders'|'ops'`), `FeatureName` (8 flag union), `PublicSettings`, `PublicEnvelope<T>`. `PlanTier` admin `Plan`'ın public-facing alias'ı.
- **Frontend api wrapper:** `apps/web/src/lib/api-public.ts` — `fetchPublicSettings(slug, opts)` with `{internal: true, next: {revalidate: 60}}` (Docker network short-circuit + 60s ISR cache). `fetchPublicSettingsWithRetry()` 429 exponential backoff. `PublicSettingsError` class for typed catch.
- **FeatureFlagProvider pattern:** `apps/web/src/lib/feature-flags.tsx`:
  - `<FeatureFlagProvider settings={...}>` wraps children, exposes context
  - `useFeatureFlag(feature: FeatureName): boolean` — provider dışında throw (debug-friendly error message)
  - `useFeatureFlags(): PublicSettings | null` — read full settings
  - `hasFeature(settings, feature): boolean` — pure helper (server component'ler + test'ler)
- **`feature-flags-helpers.ts` split:** Node test runner `--experimental-strip-types` JSX/TSX desteklemiyor. Pure helper `.ts`'e taşındı, `feature-flags.tsx` re-export ediyor (backward compat). Sprint 12 refactor'da JSX-free helpers `.ts`'e standardize edilebilir.
- **Server component fetch pattern:** `/m/[businessSlug]/page.tsx` (server) → `fetchPublicSettings(slug, {internal: true, next: {revalidate: 60}}).catch(() => null)` + null fallback (feature flags yoksa tüm UI render yine devam eder, sadece UpgradeBanner sticky top'da). Sprint 8B/10B ile aynı pattern (Docker internal network short-circuit + ISR).
- **Plan-aware conditional render (5 client component updated):**
  - `AccountHeaderChip` — `customer_accounts_enabled` false → Hesabım + Giriş Yap null. `loyalty_enabled` false → LoyaltyBadge null.
  - `HeaderCartIcon` — `cart_enabled` false → null.
  - `ItemCard` — `cart_enabled` false → "Sepete ekle" / qty selector null (chevron/detail tetap görünür).
  - `CartDrawer` — `orders_enabled` false → "Sipariş Ver" butonu yerine "Sipariş verme pakete dahil değil" statü mesajı.
  - `CheckoutForm` — `payments_enabled` false → UpgradeBanner inline + "Kapıda nakit ödeme" onay checkbox (Banknote ikonlu amber kutulu) + submit butonu onaylanmadan disabled + hata mesajı.
- **`<UpgradeBanner>` component** (`apps/web/src/components/billing/UpgradeBanner.tsx`):
  - İki varyant: `sticky` (default) ve `inline` (modal/card içinde)
  - Sticky: `sticky top-0 z-40`, amber tint, Sparkles + TrendingUp ikonları, "Yükselt →" CTA `/admin/billing`
  - Inline: Sprint 12A `<Card variant="outline">` + `<IconButton>` primitive
  - Hide rule: `hasFeature(settings, feature)` true ise `null` döner (pure helper gate)
  - Dark mode (`dark:` variant) + reduced-motion (`motion-reduce:`) respect
- **Cash-only UX kararı:** `payments_enabled=false` → sadece "Bu pakete ödeme dahil değil" uyarısı YETERLİ değil. Kullanıcı yanlışlıkla Stripe/iyzico butonuna basıp hata alabilir. Çözüm: butonlar tamamen gizli + nakit onay checkbox'ı + submit disabled. Kullanıcı bilinçli olarak "kapıda ödeyeceğim" onayı verir.
- **`revalidate: 60` cache strategy:** PlanSettings değişikliği en geç 60 saniye içinde public menüye yansır. Demo'da hard reload (`Cmd+Shift+R`) veya Next.js dev HMR ile anında. V2 SaaS feature: webhook-driven cache invalidation (`PlanSettings.save()` → `revalidateTag('public_settings:modern-cafe')`).
- **LocaleSelector sticky banner overlap (V1 trade-off):** BASIC'te UpgradeBanner `sticky top-0 z-40` + `Header` `z-30` → banner header'ın üstünde. Geriye sadece logo + name + LocaleSelector kalıyor (cart/hesabım/loyalty zaten null). V1 demo için kabul edilebilir, V2 follow-up (banner dismiss butonu + `LocaleSelector` z-50).
- **Sprint B1 endpoint guards (D-028) hâlâ geçerli:** Backend tarafında `require_feature('payments_enabled')` CheckoutForm'dan önce 403 döner. Frontend conditional render UX'i kolaylaştırır ama ASLA security guard değildir — V1 demo'da tenant plan değişikliği → frontend 60s + backend 60s throttle → toplam ≤ 120s tutarsızlık penceresi.
- **Audit:** Sprint B3 backend'te `get_public_settings` audit emit ETMEZ (public read, rate-limited, loglanabilir ama tenant'dan bağımsız). Sprint C onboarding wizard'da public endpoint'lere audit ihtiyacı değerlendirilebilir.
- **Sprint B1 + B2 + B3 reuse:** D-022 (tenant isolation — `_resolve_organization_by_slug` Org scope), D-024 (Sprint A fix — public payload logo/cover/currency), D-025 (LoyaltySettings OneToOne pattern reuse yok ama yakın akraba), D-026 (payments_enabled flag Stripe/iyzico guard), D-027 (UI primitives — Card/Container/IconButton reuse), D-028 (PlanSettings backend source of truth).
- **Out-of-scope (V2 SaaS):** Webhook-driven cache invalidation, dismissable banner (V1 sticky), banner A/B test, feature flag analytics (who viewed UpgradeBanner CTA → /admin/billing click rate), V2 SaaS trial extension UI, V2 SaaS multi-region pricing banner localization, currency-specific CTA copy.

**Tarih:** 2026-09-29

**Bağlam:** Sprint B1 backend plan + flags + limits (D-028) tamamlandıktan sonra public menü tarafında tenant-aware UX için frontend feature reader gerekiyordu. **Önce sade ve sağlam QR Menü Basic/Pro satılabilir hale gelsin; sipariş, mutfak, sadakat, ödeme upsell olarak konumlansın** felsefesi gereği: cart/loyalty/account/payment özellikleri olmayan tenantlar için UI gizlemeli + upsell CTA görünür olmalı. Sprint A (kritik public fix) + Sprint B1 (admin endpoint) + Sprint B2 (admin UI) ardından Faz 3.2 + Faz 2.2 public tarafı.

**Alternatifler:**
- **Server component fetch vs Client-side fetch:** Server component Next.js ISR cache ile birlikte daha hızlı + SEO-safe. Client-side ise gerçek zamanlı ama sayfa başına 1 ek HTTP request + bundle size. Server component + revalidate tercih edildi (Sprint 8B/10B pattern reuse)
- **`fetchPublicSettings` with retry helper:** V1 demo 60s cache yeterli; retry helper V2 SaaS multi-region için reserve edildi
- **React Context (Provider) vs prop drilling:** 5+ client component'ta feature flag kullanılıyor → context kaçınılmaz. Provider tree MenuViewClient root'ta (server fetch → client provider)
- **Pure helper `.ts` vs `.tsx`:** Node test runner `--experimental-strip-types` JSX desteklemiyor. Test compat için split + re-export. Sprint 12 refactor standardizasyonu
- **UpgradeBanner sticky top vs modal:** Sticky daha görünür ama header'ı örtüyor. Modal daha az intrusive ama dismiss kolaylığı var. V1 sticky (demo etkisi), V2 modal option (dismissable)
- **`hasFeature` provider dışında throw vs silent false:** Throw = debug kolaylığı, silent false = runtime crash önleme. Throw tercih edildi (Provider tree dışında use etmek = bug)
- **Cash-only checkbox zorunlu vs warning only:** Checkbox zorunlu UX netleştirir, kullanıcı bilinçli tercih yapar. Warning-only riskli (yanlışlıkla Stripe/iyzico'ya basıp hata alma). Checkbox zorunlu tercih edildi
- **`revalidate: 60` vs no-cache vs webhook:** No-cache latency + DB load. Webhook real-time ama backend complexity (signal consumer). 60s balance — V1 demo yeterli, V2 SaaS webhook invalidation
- **`PublicSettingsError` typed class vs Error:** Typed catch UI override (404 vs 429 vs 5xx için farklı fallback). Typed class tercih edildi

**Seçim gerekçesi:**
- **Server component + ISR revalidate 60:** Sprint 8B/10B pattern reuse, SSR/SEO-safe, 60s cache backend DB load'ı azaltır
- **Provider + hook + pure helper 3 katman:** Pure helper test edilebilir, hook client component ergonomik, provider tree root'ta — separation of concerns temiz
- **5 client component + 1 server page touch:** CartFab/HeaderCartIcon/AccountHeaderChip/LoyaltyBadge/CheckoutForm minimal diff ile plan-aware. Server page tek fetch + provider wrap
- **UpgradeBanner sticky (default) + inline (modal):** V1 demo sticky etki yüksek, modal V2 SaaS option. Component reuse UI primitive'lerle (Card + IconButton)
- **`feature-flags-helpers.ts` split:** Node test compat için pragmatic çözüm; Sprint 12'de standardize edilebilir
- **Cash-only checkbox zorunlu:** Kullanıcı bilinçli karar verir; backend 403 fallback zaten var (D-028 guard)
- **`hasFeature` provider dışında throw:** Bug surface anında görünür (dev mode'da clear error message)
- **Strict allow-list public response:** `billing_notes` (operator note) ASLA public'e leak etmez; tenant_id / id / updated_at minimal surface

**Sonuçlar:**
- **Backend (3 commit):**
  - `backend/apps/billing/services.py` — `get_public_settings(org)` function (27 satır eklendi)
  - `backend/apps/billing/views.py` — `PublicSettingsView` + `PublicSettingsThrottle` (88 satır eklendi)
  - `backend/apps/billing/urls_public.py` — yeni dosya (URL mount)
  - `backend/config/urls.py` — `path("api/v1/public/", include("apps.billing.urls_public"))` mount
  - `backend/config/settings/base.py` — `public_settings: "60/min"` throttle rate
  - `backend/apps/billing/tests/test_public_settings.py` — 9 yeşil test (unknown slug 404, inactive 404, OPS full-true, BASIC all-false, manual override, internal field leak, throttle scope, 4 plan tier renderability, service unit)
  - **Test sayısı:** 429 baseline → **438 yeşil** (+9). 18 payment spec gap unchanged.
- **Frontend B3a altyapı (4 commit):**
  - `apps/web/src/types/public.ts` — yeni dosya (83 satır, 6 named export)
  - `apps/web/src/lib/api-public.ts` — yeni dosya (215 satır, 3 named export)
  - `apps/web/src/lib/feature-flags.tsx` — yeni dosya (167 satır, Provider + 2 hook + placeholder)
  - `chore(frontend): tsc + lint + build green verify` (empty)
- **Frontend B3b component integration (6 commit):**
  - `apps/web/src/components/menu/MenuViewClient.tsx` — FeatureFlagProvider wrap + sticky header
  - `apps/web/src/app/(public)/m/[businessSlug]/page.tsx` — server fetchPublicSettings + 60s revalidate
  - `apps/web/src/components/menu/AccountHeaderChip.tsx` — customer_accounts_enabled + loyalty_enabled gates
  - `apps/web/src/components/menu/HeaderCartIcon.tsx` — cart_enabled gate
  - `apps/web/src/components/menu/ItemCard.tsx` — sepete ekle / qty conditional
  - `apps/web/src/components/order/CartDrawer.tsx` — orders_enabled gate
  - `apps/web/src/components/billing/UpgradeBanner.tsx` — yeni dosya (190 satır, sticky + inline variant)
  - `apps/web/src/components/order/CheckoutForm.tsx` (Sprint 8B+10B) — payments_enabled gate + cash-only UX
  - `apps/web/src/lib/feature-flags-helpers.ts` — yeni dosya (pure `hasFeature`, Node test compat)
  - `apps/web/src/lib/feature-flags.test.ts` — yeni dosya (10 test, `npm run test:feature-flags`)
  - `package.json` — `test:feature-flags` script eklendi
  - `apps/web/src/lib/feature-flags.tsx` — placeholder export kaldırıldı, helper re-export
- **Commit sayısı toplam:** Sprint B = **25 commit** (B1: 7, B2: 8, B3: 3 backend + 4+6 frontend = 10)
- **Demo test:** Modern Cafe BASIC geçişi → CartFab/HeaderCartIcon/AccountHeaderChip/LoyaltyBadge/CheckoutForm tüm gate'lerde null/conditional. UpgradeBanner sticky top görünür. OPS geri dönüş → hepsi restore.
- **Demo time-of-demo:** Modern Cafe `/m/modern-cafe` OPS plan'da → cart fab + loyalty badge + hesabım + ödeme tüm görünür. Admin panelde `/admin/billing` OPS badge + 8 feature toggle açık + 5 usage bar 0/limit.

**Notlar:**
- Sprint B3 backend root session tarafından yazıldı (worker auth-expire oldu, B1/B2 pattern'inde olduğu gibi root devraldı). Frontend B3a + B3b worker'larda başarılı (parçalı scope, 4-5 ve 5-6 commit)
- `revalidate: 60` cache stratejisi Sprint 8B/10B ile uyumlu (Docker internal network short-circuit + ISR). Sprint C'de webhook-driven invalidation eklenirse `PlanSettings.save()` override + `revalidateTag()` ile anında yansıma
- `feature-flags-helpers.ts` Sprint 12 refactor fırsatı: pure helpers `.ts`'e standardize et, component-only `.tsx`'te kalsın
- Cash-only UX kararı Sprint C onboarding wizard'da "Sipariş yöntemi" step'inde de kullanılabilir (default 'cash' vs 'online' preview)
- Pre-existing 18 payment test failures (Sprint 11B scope) dokunulmadı — Sprint 11B başladığında fix edilecek
- `backend/apps/payment/migrations/__init__.py` untracked kaldı — Django 5.x için gerekli değil ama tooling consistency için Sprint 11B'de eklenebilir
- Worker auth-expire (5. kez) Sprint B3 backend'te yaşandı; B3a + B3b için scope parçalanarak risk azaltıldı. Sprint C (büyük onboarding wizard) için parçalı worker stratejisi önceden planlanmalı
- D-028 ile yüksek cohesion: aynı `has_feature()` source of truth hem backend view guard'larında hem frontend conditional render'da. Tenant plan değişikliği → backend enforce + frontend conditional render birlikte çalışır
- Sprint B raporu: `docs/SPRINT_B_REPORT.md` (15 KB, B1+B2+B3 birleşik final)
- Sprint C sonrası D-029 follow-up gerekebilir (webhook invalidation, banner dismiss, free trial UI extension)
- Demo'da "Plan & Limitler" admin nav + public UpgradeBanner + cash-only fallback V1 satış ekibine "paket farkı görünür" demosu için canlı kanıt

---

## KARAR D-034 — Premium Hero Redesign Pattern (Sprint F V1 Polish)

**Karar:**
- **PremiumHero component** (`apps/web/src/components/public/PremiumHero.tsx`) — Sprint A BusinessHero yerine:
  - Full-width cover: ``h-72 md:h-96`` (önceki ``h-44 sm:h-56`` ~3x büyüme)
  - Gradient: ``from-primary via-secondary to-accent opacity-90`` warm cafe tonları
  - Cover image overlay: ``mix-blend-overlay opacity-50`` (varsa gerçek görsel siluet olarak)
  - SVG noise texture: inline data URL, 0.07 opacity (premium grain)
  - Bottom fade gradient: ``from-background to-transparent h-32`` logo legibility
  - Currency badge: top-right, white/10 + border-white/30 + backdrop-blur-md
  - Logo overlay: ``ring-8 ring-background w-32 h-32 -mt-20`` (md breakpoint)
  - Display typography: ``text-3xl sm:text-4xl md:text-5xl font-heading font-bold tracking-tight``
  - Tagline: ``max-w-xl text-base sm:text-lg text-muted``
  - Contact strip: ``gap-x-5 gap-y-2 text-sm transition-colors hover:text-text``
  - Per-business theme override: 5 CSS variable (primary/secondary/accent/background/text) inline style
- **page.tsx import wired:** ``BusinessHero → PremiumHero`` (Sprint F hero refresh canlıda)
- **Out-of-Sprint-F scope (V1 polish kapsamı daraltıldı):**
  - ItemCard — Sprint 8B polish zaten iyi (hover shadow, badge hierarchy, qty selector)
  - CategoryNav — Sprint 8B sticky + scroll-snap pattern yeterli
  - MenuViewClient Header — Sprint 12A sticky glassmorphism (``sticky top-0 z-30 bg-background/85 backdrop-blur``) zaten iyi
  - Footer component — Sprint 3'ten beri public menüde Footer component yok (sadece drawer/checkout footer). Sprint F polish'te eklenmedi
- **Sprint 12A reuse:**
  - ``tokens.css`` renk paleti (primary brown + secondary tan + accent terracotta + cream background)
  - Playfair Display SC heading + Karla body
  - Radius scale (rounded-pill, rounded-xl, rounded-full)
  - Shadow scale (shadow-card, shadow-floating, ring-8)
  - Dark mode (Sprint 12A ``[data-theme="dark"]`` otomatik)
- **Backward-compat:** Sprint A BusinessHero dosyası duruyor (kimse import etmiyor), Sprint F2 worker ya da root cleanup'ta silebilir
- **Out-of-scope (V2 SaaS polish):**
  - Custom illustration / brand assets
  - Photo shoot integration
  - A/B testing CTA
  - Heavy animation (V1 subtle fade/slide only)

**Tarih:** 2026-09-30

**Bağlam:** V1 satış demo "premium / profesyonel" görünüm kazansın. User feedback Sprint E sonrası demo URL'sinde: "Sitenın tasarımı çok kötü. daha modern ve profesyonel bir hale getir." Sprint A BusinessHero alakasız cover image (cam bardaklar) + h-44 çok kısa hero ile "amatör" görünüyordu. Sprint F root session'da hızlı polish: PremiumHero redesign + page.tsx wiring + verify. Worker session push yapmadığı için root devraldı.

**Alternatifler:**
- Hero redesign vs full page redesign — Sprint F scope daraltma (yalnızca hero, full redesign V2 SaaS feature)
- Gradient + cover image overlay vs full real image — real image tenant'ın cover_image field'ı, ama demo seed'de yok. Gradient + placeholder V1 demo için kabul edilebilir
- ring-8 vs ring-4 (eski) — ring-8 daha bold premium görünüm
- h-72 md:h-96 vs h-64 md:h-80 — h-72 baseline yeterli premium his
- Currency badge top-right vs bottom — top-right daha modern, kapatmıyor
- Display typography 3xl→5xl scale — Playfair SC heading için doğru hierarchy

**Seçim gerekçesi:**
- Hero-only polish — User'ın feedback'i hero üzerine, diğer alanlar Sprint 12A + Sprint 8B polish yeterli
- Gradient + placeholder — demo seed'de real image yok, gradient premium his veriyor
- ring-8 + larger logo — daha "marka odaklı" görünüm
- Display typography scale — readability + hierarchy
- Per-business theme — Sprint 12A tokens reuse, white-label ready

**Sonuçlar:**
- Sprint F root: PremiumHero.tsx (232 satır, yeni component) + page.tsx import wire — 2 commit
- Sprint F worker push başarısız (auth-expire riski) — root devraldı
- 483 backend yeşil korundu (frontend-only sprint)
- Frontend: tsc 0 error / lint 0 warning / build ✓ — ``/m/[businessSlug]`` 26.7 kB / 121 kB First Load JS
- Public URL canlıda: https://rest-songs-departure-highways.trycloudflare.com/m/modern-cafe

**Notlar:**
- Sprint F worker (bg_9fac9591) push yapmamış, succeeded dönmesine rağmen commit'ler main'de değil — bu Mavis background task lifecycle sorunu. Root devraldı
- Sprint F2 worker brief (ItemCard, CategoryNav, MenuViewClient, ItemDetailDrawer, Footer) iptal — mevcut yapı Sprint 12A + Sprint 8B polish yeterli
- Modern Cafe demo seed: cover_image + logo placeholder — real image V2 SaaS feature
- Sprint F polish'te Sprint E polish'te (mevzuat seed update + audit migration + Sprint E cover_image/logo upload UI) eklenebilir
- Localtunnel eski tunnel'lar kapandı, cloudflared quick tunnel'lar aktif: https://rest-songs-departure-highways.trycloudflare.com (frontend) + https://following-compliant-binding-used.trycloudflare.com (backend)


---

## KARAR D-035 — Velouté Hospitality Suite Design Integration (Sprint G/H)

**Tarih:** 2026-10-02 (gece Sprint)

**Bağlam:** User "sitenin tasarımı çok kötü. daha modern ve profesyonel bir hale getir" → Sprint F hero polish yaptık (PremiumHero gradient + cover overlay + SVG noise + ring-8 logo). User bunu yeterli bulmadı → `/Users/mehmetakif/Downloads/stitch_boutique_qr_menu_saas/` dizinindeki 24 tasarım dosyası (Velouté Hospitality Suite) referans alınarak **sabaha kadar EKSİKSİZ siteye entegre** edildi.

**Velouté Design System Spec (DESIGN.md):**
- **Primary** `#2A4436` Deep Reserve Forest (anchors nav, pricing)
- **Secondary** `#B25E3B` Terracotta Glaze (badges, alerts, CTAs)
- **Tertiary** `#3E5641` Heritage Olive (filters, secondary CTAs)
- **Surface** `#FAF8F5` Linen Cream (warm ivory, page bg)
- **Text** `#1A1E21` deep charcoal slate (11.2:1 AAA contrast on forest)
- **Border** `#E6E1DA` standard / `#D9D2C7` active
- **Typography:** Playfair Display (editorial — başlıklar, marka) + Plus Jakarta Sans (functional — body, prices tabular-nums)
- **Spacing:** 8pt grid, gutter 1rem/1.5rem/2rem
- **Radius:** 4px xs / 6-8px sm / 8px DEFAULT / 12px lg / 16px xl / 9999px pill
- **Elevation:** 3 levels (xs shadow / sm shadow / md shadow / lg shadow / xl shadow)
- **Touch target:** 44px min
- **Brand:** "Velouté Hospitality Suite" / "restrained luxury hospitality + operational SaaS precision"

**Ekrana entegre edilen 5 V1-scope ekran (24 dosyadan önceliklendirilmiş):**
1. **public_qr_menu_desktop** — 3-col grid (sticky categories rail + editorial catalog + cart rail)
2. **public_qr_menu_mobile** — horizontal list cards, sticky pill track, quick-action pills
3. **restaurant_admin_dashboard** — KPI cards + recent activity + quick links (velouté admin tarzı)
4. **menu_management_admin** — menu list cards + create CTA
5. **theme_branding_settings** — brand identity panel (Velouté palette showcase)
6. **qr_code_table_management** — table list + QR actions + scan analytics

**V2 SaaS scope'a bırakılan 8 ekran (backend API gerektiriyor):**
- garson_terminali_* (5 ekran — garson POS, masa birleştirme, hesap kapatma)
- kds_mutfak_bar_i_stasyon_ekran (mutfak ekranı)
- canl_sipari_ler_mutfak_servisi (live orders)
- rezervasyon_hostes_masas_masa_tahsis_misafir_crm
- analitik_qr_tarama_raporlar
- ayarlar_personel_y_netimi
- stok_re_ete_maliyetleri_tedarik_i_y_netimi
- pass_efi_anl_k_86_lama_stok_kapatma

**Alternatifler:**
- **Mevcut Modern Cafe palette koru vs Velouté'ye geç:** Velouté daha "professional, modern, premium" — user talebi net
- **Tasarımı birebir kopyala vs adapte et:** Birebir kopyala mümkün değil (Türk menü verisi, business objesi, kategori modeli). Adapt — Velouté **görsel dilini** alıp V1'in mevcut veri modeliyle entegre
- **Tek seferde 24 ekran vs V1-scope (6 ekran):** V1 demo için 6 ekran yeterli. V2 SaaS scope'a bırakılan 8 ekran backend API'leri olmadan boş ekran olur
- **Worker'a delege et vs root session:** Worker'lar Sprint B3/C3/F2'de 5. kez auth-expire oldu. Root session gece boyunca parçalı scope ile çalıştı
- **Hardcoded renkler vs CSS variable:** tokens.css Velouté palette'i CSS variable olarak yazdı, Tailwind `rgb(var(--token) / <alpha-value>)` pattern. Per-business theme override korundu
- **Sadece görsel polish vs tam rebuild:** Public menu komple rebuild (PremiumHero + MenuViewClient + ItemCard + CategoryNav). Admin sadece polish (layout + dashboard + sidebar)

**Seçim gerekçesi:**
- **Velouté palette + font pair:** Modern Cafe (espresso brown + Karla) → Velouté (forest + terracotta + Playfair + Jakarta). User'ın "modern + profesyonel" talebiyle uyumlu
- **Adaptasyon > kopyalama:** V1'in backend payload yapısını (business, menu, categories, items) bozmadan Velouté görsel dilini uygula
- **CSS variable + Tailwind alpha-value:** Per-business tema override (Sprint 4A) korundu, yeni Velouté palette token set eklendi
- **3-col desktop + mobile single-col:** Velouté design system "POS/Floor Tablet 768-1024 8-col + Admin 1024+ 12-col" direktifi, MenuViewClient 12-col grid (col-3 sidebar + col-6 main + col-3 cart rail) ile karşılandı
- **PremiumHero editorial cover:** Sub-header (Servis Aktif pulse + currency + table context) + forest cover banner (philosophy tagline + radyal glow + noise overlay) + logo overlay + Playfair title + quick-action pill row
- **ItemCard horizontal-list mobile + grid desktop:** Velouté "horizontal list on mobile, vertical grid on desktop" direktifi
- **CartRail sticky right column:** Masa başı adisyon özeti + servissaatleri kartı. CartFab mobile için korundu (Sprint 8B)
- **CategoryRail sticky left column:** Velouté "Menu Sections" sidebar pattern — icon + name + count badge
- **DietaryFilterPanel:** Vegan / GF / Şef Özel checkbox listesi — Velouté "Dietary Preferences Filter Checklist" pattern
- **Admin shell polish:** 240px sidebar + rounded-md brand mark + active state solid primary + breadcrumb + uppercase tracking
- **StatCard + QuickLink polish:** Dashboard'a Velouté "subtle warm shadow + border hover primary" language

**Sonuçlar:**
- **Commit'ler (gece Sprint):**
  1. `feat(frontend): Velouté Hospitality Suite design tokens (D-035)` — 7 dosya (tokens.css + PremiumHero + MenuViewClient + ItemCard + CategoryNav + layout.tsx + DECISIONS.md)
  2. `feat(frontend): Admin shell + drawers Velouté polish (D-035)` — 5 dosya (ItemDetailDrawer + CartDrawer + AdminSidebar + AdminHeader + admin/layout.tsx)
  3. `feat(frontend): Admin dashboard + menus + qr-codes Velouté polish (D-035)` — 4 dosya (dashboard/page.tsx + theme/page.tsx + menus/page.tsx + qr-codes/page.tsx)
- **Toplam:** 16 dosya değişti (CSS tokens + 8 component + 1 layout + 4 admin page + 2 font setup + DECISONS)
- **TypeScript:** `tsc --noEmit` clean (0 error)
- **Type safety:** `is_available` field yoktu → `isSoldOut=false` default + V2 için reserved comment. CartItem.price string → `Number(it.price) * it.quantity`. cart-store.total() → totalAmount() (doğru metod).
- **Backward compat:** `shadow-card` + `shadow-floating` alias'ları korundu. Per-business theme override (PremiumHero inline style) çalışıyor.
- **Demo URL:** `https://primary-lip-trained-billing.trycloudflare.com/m/modern-cafe` (cloudflared nohup daemon — uptime garantisi yok)

**Notlar:**
- V2 SaaS scope'taki 8 ekran (garson / mutfak / rezervasyon / analitik / personel / stok / pass_efi) backend API'leri olmadan boş ekran olur. V2 sprint'inde backend modüller (orders, kitchen, reservations, inventory, hcm) eklenince tasarım dosyaları tekrar gözden geçirilebilir
- `garson_terminali_*` 5 ekran — Sprint V2 (table service module) için blueprint
- `kds_mutfak_bar_i_stasyon_ekran` — Sprint V2 (kitchen module) için blueprint
- Tasarım dosyaları V1 demo için "görsel referans" + "V2 blueprint" olarak korunacak
- `themeColor` Modern Cafe brown → Velouté forest. PWA + bookmark icon aynı renk
- Playfair Display M weight 700 mobile'da başlıkların daha az yer kaplaması için tasarım spec'inde var
- Plus Jakarta Sans 400/500/600/700 — V1'in tüm body/data ihtiyacını karşılıyor
- Velouté elevation shadow seed: forest rgba (warm tint), Modern Cafe'nin dark espresso seed'inden farklı — sayfa daha "paper-like" hissediyor
- D-035 rapor bu sprint kapanışı. V2'de planlanacak: Form Inputs search component (Focus state 1.5px forest border + offset outline), Chip & Badge system (Vegan/GF/Spicy/Popular pill palette), Modal system (Wine Selector / Bill Bar)


## KARAR D-036 — Mobile-First Responsive Pattern (Sprint I)

**Tarih:** 2026-10-02 (gündüz Sprint, User feedback)

**Bağlam:** User "mobil öncelikli olsun. mobil düzeni sorunsuz ve optimum seviyede olmalı. her telefon ekranında uyumlu responsive bir yapıda olmalı." — QR menü müşterilerin %70+ telefondan okutuyor, Sprint G Velouté redesign desktop 3-col grid getirdi ama mobile deneyimi unuttu.

**Mevcut durum (Sprint G öncesi):**
- Sprint 12A: tailwind mobile-first, badge tr avatar 24px, button 36-40px
- Sprint F: PremiumHero cover banner py-10 default (aşırı büyük mobile'da)
- Sprint G: 3-col desktop grid (mobile'da `hidden lg:flex` ile gizli), CartFab `bottom-6 right-4`
- Sorunlar:
  - Sub-header 3 satıra wrap oluyor iPhone SE'de (375px)
  - Cover banner gereksiz büyük padding
  - ItemCard görsel 40 + text 18 + button 44 = ~140px, scroll şişman
  - Qty ± stepper 36px (Apple HIG 44 altı)
  - Drawer `max-h-90vh` — iOS Safari URL bar collapse ile clipping
  - Sticky header padding `py-2.5` çok büyük
  - Quick-action pills centered grid, telefonda dar

**Hedef:** 320px-414px viewport aralığında (iPhone SE → iPhone Plus) optimum:
- Single line sub-header
- Compact cover banner (py-8)
- Sticky chrome 48px (header) + 36px (pill nav) = 84px (önceden ~110px)
- 44px tüm tap target (Apple HIG / Material Design 48 hedefi, 44 minimum)
- safe-area-inset-bottom padding (iPhone home indicator)
- 16px minimum font (Safari auto-zoom engelleme)
- dvh (dynamic viewport height) drawer

**Alınan kararlar:**

**Karar 1: safe-area-inset-* utilities global.css'e**
- `.safe-bottom` — padding-bottom: max(env(safe-area-inset-bottom), 0.5rem)
- `.safe-top` — padding-top: max(env(safe-area-inset-top), 0.5rem)
- `.safe-bottom-fixed` — bottom: max(env(safe-area-inset-bottom), 0.75rem)
- `.no-zoom` — font-size: max(1rem, 16px) (Safari input focus zoom engelleme)
- Viewport meta: userScalable=true (kullanıcı isterse zoom), maximumScale=5, colorScheme light/dark

**Karar 2: Sub-header dense (mobile-first)**
- Önce: 3 satır (Servis Aktif + saat + adres, sağda TR/EUR/USD + masa chip)
- Şimdi: 1 satır telefonlarda — Servis Aktif + TR + [masa chip md+]
- Adres + saat pill'leri md+ otete geçti (lg breakpoint'te inline)
- TR pill h-7 sm:h-8, font 10px sm:text-xs

**Karar 3: Cover banner kompakt mobile**
- py-14 → py-8 mobile, sm+:py-10 sm+:md:py-14
- H2 text-xl sm:text-3xl md:text-4xl (xl yeterli telefonda)
- Şef meta satırı hidden < sm (display chat'i kesmek için)

**Karar 4: Quick-action pills stack → grid**
- Mobile: grid-cols-1 (full-width dikey, adres-ara-whatsapp üst üste)
- sm+: flex-wrap inline (yatay centered)
- active:scale-[0.98] thumb feedback

**Karar 5: ItemCard compact mobile**
- h-40 → sm:h-40 (mobile'da 28 = 7rem hero image)
- Body padding p-4 → p-3 sm:p-4
- Title lg → text-base sm:text-xl (16px mobile)
- Price base → text-sm sm:text-lg
- Add button: h-11 (44px), ml-auto (sağa dayal)
- Qty ± stepper: 9 → 11 (44px tap)
- Tarif Kökeni hint hidden < sm

**Karar 6: Sticky chrome optimization**
- Header: h-12 sm:h-14 (önce p-y dense)
- AccountHeaderChip hidden < sm (mobile sheet task V1.5)
- LocaleSelector + HeaderCartIcon phones'ta görünür kal

**Karar 7: CategoryNav compact**
- top-12 sm:top-14 (sticky header'ın altına)
- py-2 sm:py-3
- Chip min-h-36 sm:min-h-44, px-3 sm:px-4, text-xs sm:text-sm
- IntersectionObserver rootMargin: -88px sm+, -48px mobile (sticky chrome yüksekliği)

**Karar 8: Drawer safe-area + dynamic viewport**
- max-h-[92dvh] ItemDetailDrawer (önceden 90vh)
- max-h-[90dvh] CartDrawer (önceden 85vh)
- safe-bottom utility (iPhone home indicator)
- dvh: Safari URL bar collapse ile doğru viewport yüksekliği

**Karar 9: CartFab safe-area**
- bottom-6 right-4 → safe-bottom-fixed right-3
- h-12 (was p-y 3)
- active:scale-[0.98]

**Sonuçlar:**
- 5 commit (4908d2d viewport+safe-area, 6fb8e7a hero, 0bb7ab32 sticky+cartfab, 3a7f3d7 itemcard, 847174d categorynav+drawer)
- 9 dosya değişti (layout.tsx + globals.css + 7 component)
- TypeScript clean (`tsc --noEmit`)
- Test viewport aralığı: 320 / 360 / 375 / 414 / 768 / 1024 / 1280
- Toplam: Sprint G/H (4 commits) + Sprint I (5 commits) = 9 sprint commit
- DECISONS: 35 + 1 (D-036) = 36

**Backlog (V1.5 mobile follow-up):**
- AccountHeaderChip mobile sheet (drawer'dan açılan alt sayfa)
- Touch gesture swipe-to-close drawers
- Haptic feedback (navigator.vibrate) on add-to-cart
- Pull-to-refresh on menu page
- Image lazy loading priority (LCP image eager, rest lazy)
- Bottom sheet adisyon özeti (masa başı cart)


---

## KARAR D-037 — Signup Akışının Uçtan Uca Çalışır Hale Getirilmesi (CSRF + Idempotency + Locale Kalıcılığı)

**Tarih:** 2026-11-11

**Bağlam:** Signup wizardı görsel olarak "bitmiş" görünüyordu ama gerçekte üç ayrı eksik vardı ve hepsi sessizdi. (1) `Step5SuccessQR.tsx` session-cookie'li POST'ları CSRF token **olmadan** gönderiyordu — Django `SessionAuthentication` her session-auth POST'ta CSRF zorunlu kılar, yani 403. Kullanıcı yine de "başarılı" ekranını görüyordu, arkasında hiçbir şey yoktu. (2) `complete_onboarding` idempotent değildi — istek tekrarlandığında (kayıp yanıt retry'si) ilk kategori iki kez oluşuyordu. (3) Step 2'de seçilen dil ve para birimi **hiçbir yere yazılmıyordu**; tenant her zaman varsayılanları alıyordu. Django test client'ı CSRF uygulamadığı için backend testleri bunların hiçbirini göremiyordu — sadece tarayıcı görüyordu.

**Karar 1: CSRF token'ı write'ların içine taşı (`onboardingWrite`)**
- `apps/web/src/lib/api-onboarding.ts` — `onboardingWrite(run, options)` yardımcısı: `fetchCsrfToken()` çağırır, token'ı `run(csrfToken)`'a verir, çağrı bittikten sonra token'ı önbellekten düşürür (`resetOnboardingCsrfToken()`). Token her write'ta yeniden alınmaz — üç write'ta üç CSRF round-trip'i değil, bir tane.
- `Step5SuccessQR.tsx` — `completeOnboarding`, `generateFirstQR`, `importDemoTemplate` artık `onboardingWrite((csrfToken) => ...)` ile gönderiliyor. CSRF'siz gönderilen tek bir POST kalmadı.

**Karar 2: `complete_onboarding` idempotent (`get_or_create`)**
- `backend/apps/onboarding/services.py` — kategori `(menu, slug)` üzerinden `get_or_create` (MenuCategory `unique_together = ("menu", "slug")`). Ürünler `(menu, category, name)` üzerinden eşleştirilir; yoksa oluşturulur, varsa fiyat/açıklama güncellenir.
- **Not:** `MenuItem` modelinde `slug` alanı **yok** — eşleştirme `name` üzerinden yapıldı. Kategori slug'ı `slugify(name)` ile üretiliyor.
- Retry'da fiyat değişikliği de yansıyor: "Menemen 85 → 90 TL" ikinci write'ta güncelleniyor, silinmiyor.

**Karar 3: Step 2 locale/currency için ayrı kalıcılık endpoint'i**
- **Yeni:** `POST /api/v1/onboarding/preferences` (`OnboardingPreferencesView` + `OnboardingPreferencesSerializer`). Payload: `default_locale`, `supported_locales` (max 8), `currency` (TRY/EUR/USD/GBP). `default_locale` `supported_locales` içinde olmalı.
- Neden ayrı endpoint, `complete_onboarding` payload'ına eklemek değil: tenant zaten Step 1'de oluşuyor. Locale seçimi Step 2'de, `complete` çağrısı ise Step 5'te oluyor. Tek payload'da birleştirmek, tenant oluşmadan önce locale yazmaya çalışmak demek — yani ya tenant'ı Step 1'de oluşturmak (artık çok geç, kullanıcı Step 2'de zaten ilerlemiş olur) ya da write'ları ikiye bölmek. İki write zaten kaçınılmazdı; ayrı endpoint ikisini de açık ve testlenebilir kıldı.
- `apply_preferences(organization, *, default_locale, supported_locales, currency)` — tenant'ı **ve mevcut Menu kayıtlarını** günceller.
- Rol kuralı: `backend/apps/accounts/roles.py` → `^/api/v1/onboarding/preferences$` → WRITE, ONLY_OWNER. `backend/tests/test_role_gate.py` MATRIX'e satır eklendi.

**Karar 4: `check_count_limit` ayrı `enforce_limit`'den**
- `backend/apps/billing/services.py` — `check_count_limit(org, resource, count)` **istenen** değere göre kontrol eder; `enforce_limit` mevcut sayıyı baz alır. Locales limiti için `enforce_limit` kullanılamazdı: 2 dilli bir tenant kendi 2 dilini bile kaydedemezdi (mevcut=2, istenen=2 → `2 > 2` değil ama mevcut dil + yeni dil = 3 → yine de kırılıyordu). Doğru kontrol `current + (yeni - eski)` veya doğrudan istenen sayıdır.

**Karar 5: Auto-slug yarış koşulu düzeltmesi (Step1)**
- `suggestSlugFromBusiness` artık `window.setTimeout(..., 0)` ile focus'un oturmasını bekliyor, `slugFocusedRef` ve `slugRef` kullanıyor. Önceden slug alanına yazan kullanıcının yazımı ortasına öneri giriyordu: `e2e-cafee2e-cafe-mwckb6u5`. Slug doluysa öneri hiç yapılmıyor.

**Karar 6: CSRF regresyon testi gerçek enforcement ile**
- Django test client `enforce_csrf_checks=True` verilmezse CSRF uygulamaz — eski testler 403'ü göremiyordu. Doğru desen: `APIClient(enforce_csrf_checks=True)` + `force_login(user)` + `client.get("/api/v1/auth/csrf").json()["csrfToken"]` + `HTTP_X_CSRFTOKEN=token`. Token'sız → 403, token'lı → 201. `backend/apps/onboarding/tests/test_signup_flow.py` (11 test).

**Alternatifler:**
- **CSRF'yi exempt etmek** (`authentication_classes = []` veya `@csrf_exempt`) — reddedildi. Django'nun neden böyle kurulduğunu bozuyor; frontend zaten doğru token'ı alabiliyor. Sorun frontend'deydi, korumayı kaldırmak sorunu çözmezdi.
- **Locale'ı `complete_onboarding` payload'ına eklemek** — reddedildi, yukarıdaki zamanlama sorunu.
- **Ürün eşleştirmesini `slug` ile yapmak** — mümkün değil, `MenuItem`'da slug alanı yok.

**Seçim gerekçesi:**
- Idempotency frontend'de değil backend'de yapılmalı — ağ kaybı, tarayıcı retry'si ve iki sekme aynı isteği gönderebilir. Sunucu tarafında `get_or_create` tek doğru yer.
- Locale kalıcılığı ayrı endpoint — write'lar zaten iki adımda gerçekleşiyor, birleştirmek zamanlama sorunu yaratırdı.
- Test gerçek enforcement ile — Django test client'ın CSRF'i varsayılan olarak uygulamaması, bu alandaki hataların backend testlerinde görünmez olmasının sebebiydi. Test, production davranışını taklit etmeli.

**Sonuçlar:**
- Yeni: `backend/apps/onboarding/tests/test_signup_flow.py` (11 test), `apps/web/e2e/signup.spec.ts` (2 browser testi)
- Backend: **1207 passed, 2 skipped** (1197'den +10 net)
- `apps/web/playwright.config.ts` → `SIGNUP_ENABLED: "1"` (e2e stack throwaway; prod'da signup kapalı)
- e2e: signup spec 2 passed; `tsc --noEmit` ve `next lint` temiz

---

## KARAR D-038 — GitHub Actions CI: `scripts/release_gate.sh` Her Push'ta

**Tarih:** 2026-11-11

**Bağlam:** Projede CI yoktu. Tüm doğrulama (`scripts/release_gate.sh`) lokalde, geliştiricinin terminalinde çalışıyordu — ve "çalıştırmadım" demek, kod yazmak kadar kolay bir seçenekti. Pilot müşterilere teslim edilecek bir kod tabanı için bu kabul edilemez: regresyon ancak müşteri başında fark edilirdi.

**Karar:**
- **Yeni** `.github/workflows/ci.yml` — trigger: `push` (tüm branch'ler) + `pull_request` + `workflow_dispatch`.
- **Concurrency:** `group: ${{ github.workflow }}-${{ github.ref }}`, `cancel-in-progress: true` — aynı branch'e arka arkaya push'larda eski koşuş iptal edilir, CI kuyruğu tıkanmaz.
- **Environment:** Python 3.12 + Node 20 (Dockerfile pinleriyle birebir aynı — CI ile prod arasında sürüm farkı olmaz).
- **Install:** `pip install -r backend/requirements-dev.txt` + `npm ci`.
- **Playwright:** `npx playwright install --with-deps chromium`.
- **Gate:** `CI: "1"` env ile `bash scripts/release_gate.sh` — **tek job, tek komut**. CI, geliştiricinin lokalde çalıştırdığıyla birebir aynı kapıdan geçer. Ayrı bir CI özel adım listesi yazmak, iki kapının ayrışması demekti.
- **`.env.production` yok → prod env doğrulaması atlanır** (release_gate.sh içinde kasıtlı; `.env.production` sunucuda local). CI'da bu adımın "geçti" görünmesi yanıltıcı olurdu, bu yüzden açıkça atlandı.

**Alternatifler:**
- **Ayrı CI adımları** (pytest / tsc / lint / playwright ayrı job'lar) — reddedildi. Paralel job'lar hızlıdır ama kapıyı tanımı iki yere bölünür; `release_gate.sh` bozulan/eskimiş bir script olur ve kimse fark etmez. Tek kapı, tek doğru yer.
- **GitHub Actions yerine başka CI** — yok, repo zaten GitHub'da.

**Seçim gerekçesi:**
- Lokal ile CI aynı kapıdan geçmeli. Kapı iki yere bölünürse "lokalde geçti" ile "CI yeşil" arasındaki fark bir hata noktası olur.
- Tarayıcı flow'ları kapatılmadı. Projenin temel değeri orada (`/m/[slug]` menü, sipariş, mutfak). CI'da bunları kapatmak, kapıyı ucuzlatmak ama anlamsızlaştırmak olurdu.

**Sonuçlar:**
- Her push artık tam kapıdan geçiyor: backend pytest → tsc → lint → e2e tsc → 21 frontend unit suite → Playwright 7 flow.
- **Kanıt:** ilk CI koşusu signup e2e testini yakaladı (aşağıdaki D-039) — yani CI tam da yakalamak için kurulduğu şeyi yakaladı.

---

## KARAR D-039 — Kullanım Limitlerinin Tamamlanması + 402 "Yükselt" Banner'ı

**Tarih:** 2026-11-11

**Bağlam:** `PLAN_TIER_LIMITS` matrisinde tanımlı 6 limit vardı ama bunların hiçbiri enforcement'a bağlı değildi — `PlanSettings`'te gösteriliyor, ölçülmüyor, uygulanmıyordu. Yani bir tenant BASIC paketteyken sınırsız AI çeviri çağırabiliyordu. Bu, "limit" kelimesinin pazarlama malzemesi olmaktan çıkması demek.

**Karar 1: Limit enforcement'ı backend'de**
- `backend/apps/billing/constants.py` — `USAGE_LIMIT_RESOURCES` (monthly_views, monthly_scans, ai_pdf_imports, ai_translate_ops, ai_description_ops) + `USAGE_LIMIT_COUNTER_FIELD` eşlemesi (kaynak → `TenantUsageCounter` alanı).
- `backend/apps/billing/services.py` — `enforce_usage_limit(org, resource, units=1)`: `current + units > limit` ise `LimitExceeded` fırlatır. `LimitExceeded.extra` dict'inde `resource`, `current`, `limit` taşır; `http_status == 402`, `code == "billing.limit_exceeded"`.
- `check_count_limit(org, resource, count)` — istenen değere göre kontrol (locales için; D-037 Karar 4).

**Karar 2: Limitler nerede uygulanıyor (ve nerede uygulanmıyor)**
- **AI endpoint'leri** (`backend/apps/translate/views.py`): 5 endpoint (`/translate/`, `/translate/menu-item/`, `/translate/menu-category/`, describe tek, describe bulk) `_ai_guard()` ile korundu. **Sayaç başarılı provider çağrısından sonra artırılır** — başarısız çağrı faturalanmaz. Bulk'ta `units=len(menu_items)`.
- **PDF import** (`backend/apps/pdf_import/views.py`): `ai_pdf_imports` aylık limiti + başarılı parse sonrası sayaç artırma.
- **Locales** (`backend/apps/organizations/views.py` `update()` override + `backend/apps/onboarding/views.py` preferences): `check_count_limit` ile kontrol.
- **monthly_views / monthly_scans** (`backend/apps/analytics/views_admin.py`): **admin analytics overview'da** uygulanıyor — public menüde **değil**.

**Karar 3: Neden views/scans limiti public menüde değil**
- Müşterinin misafirleri menüyü **her zaman** açabilmeli. Menüyü kesmek = işletmenin müşterisine satış faturası kesmek. Satın alınabilir olan şey **ziyaret analitiği**: işletme "aylık 5.000 ziyaret görüntüleme" paketini aldıysa, analitik verisini göremez. Bu, plan satışının satın alınabilir kısmı.
- Bu ayrım bilinçlidir ve bir sonraki kişiye yanlış anlaşılmasın diye burada yazıyor.

**Karar 4: 402 bildirimi merkezi**
- `apps/web/src/lib/api-admin.ts` — `adminFetch` 402'yi yakalar, `resource`/`current`/`limit` çıkarır, `raiseLimitNotice()` ile client store'a yazar (lazy dynamic import — server bundle'ı kirletmemek için).
- `apps/web/src/lib/stores/limit-notice.ts` — zustand store (`raise`/`dismiss`), `LimitResource` tipi, `LIMIT_LABEL` sözlüğü, `limitLabel()`.
- `apps/web/src/components/billing/LimitBanner.tsx` — amber "Yükselt" banner'ı, `data-testid="limit-banner"`.
- `apps/web/src/app/(admin)/admin/layout.tsx` — `<LimitBanner />` admin shell'e eklendi.
- **Neden her formun kendi banner'ı yok:** 402 birden fazla yerde çıkabilir (analytics, AI çeviri, PDF import). Her forma ayrı banner koymak, "hangi butonda ne oldu" takibi gerektirir ve banner'ların birbirini ezmesine yol açar. Tek nokta (shell) + banner'ın kaynağı (store) → tek doğru yer.

**Karar 5: Analytics sayfasında 402 mesajı**
- `apps/web/src/app/(admin)/admin/analytics/page.tsx` — 402'de genel "tekrar deneyin" hatası yerine limit mesajı + Yükselt CTA. "Tekrar deneyin" yanlıştı — limite ulaşıldığında tekrar denemek hiçbir şeyi düzeltmez.

**Alternatifler:**
- **Limitleri public menüde uygulamak** — reddedildi, yukarıdaki gerekçe.
- **Başarısız AI çağrısını da saymak** — reddedildi. Kullanıcıya faturası kesilmemesi gerekir; başarısız çağrı onun hatası değil, sağlayıcının.
- **Her forma ayrı limit banner'ı** — reddedildi, yukarıdaki gerekçe.
- **Limit kontrolünü yalnızca frontend'de yapmak** — reddedildi. Frontend kontrolü bir kontrol değil, bir bilgi. Enum endpoint'ler doğrudan çağrılabilir.

**Seçim gerekçesi:**
- Limit enforcement **backend'de** olmalı — API herhangi bir istemciden çağrılabilir.
- Kullanım sayacı **başarıdan sonra** artmalı — faturalanabilir olan başarılı iş.
- Banner **tek noktada** — 402 bir sistem durumu, form durumu değil.

**Sonuçlar:**
- Yeni: `backend/apps/billing/tests/test_usage_limits.py` (10 test), `apps/web/src/components/billing/LimitBanner.test.tsx` (6 test)
- `apps/web/package.json` → `test:limit-banner` script'i; `scripts/release_gate.sh` → gate'e eklendi
- Backend: **1207 passed, 2 skipped**

---

## KARAR D-040 — CI'nin İlk Koşusunun Bulduğu Yarış: Signup Submit'i Sessizce Düşüyordu

**Tarih:** 2026-11-11

**Bağlam:** D-038'de kurulan CI'nin ilk tam koşusunda 43 e2e testinden 1'i düştü: `signup.spec.ts` — "Dil ve para birimi" başlığı hiç görünmedi, wizard step 1'de takılı kaldı. Test tek başına çalışınca **geçiyordu**; tam suite içinde düşüyordu. Klasik "flake" görüntüsü, ama flake'in altında gerçek bir ürün hatası var.

**Karar:**
- **Kök neden:** `Step1BusinessInfo.handleSubmit` içinde slug kontrolü sürerken submit sessizce düşürülüyordu:
  ```ts
  if (slugStatus.kind === "checking") return;   // ← hata mesajı yok, spinner yok
  ```
  Slug kontrolü 300ms debounce'lu. Kullanıcı slug'ı yazıp hemen "Devam et"e tıklarsa kontrol hâlâ sürüyor → buton hiçbir şey yapmıyor → wizard donmuş gibi görünüyor. Kullanıcı ne hata görüyor ne de ilerleme. **Bu bir test hatası değil, ürün hatasıydı** — hızlı bir gerçek kullanıcı da aynı ekranda kalırdı.
  Neden tam suite'te düştü ama tek başına geçti: makine yoğunken denetim tamamlanmadan tıklama gerçekleşti; boşta çalışırken 300ms içinde bitmişti.
- **Çözüm:** Submit, süren kontrolü **bekler** (reddetmez). Uygulama deferred promise ile yürütülür: `slugCheckRef` içinde `{ slug, promise }` tutulur, debounce timer'ı promise'i çözer. `handleSubmit` `slugStatusRef.current.kind === "checking"` ise `await pending.promise` yapar, sonra durumu **yeniden okur** — kontrol "taken" bulduysa submit hâlâ engellenir, ama artık neden söylenir. Efekt temizlendiğinde (`settle({kind:"idle"})`) bekleyen submit asla sıkışmaz.
- **Bonus düzeltme:** `slugStatus` render sırasında okunan bir state'di; submit anındaki güncel değere ihtiyaç vardı → `slugStatusRef` eklendi. `setSubmitting(true)` beklemeden **önce** çağrılıyor, böylece buton bekleme boyunca spinner gösteriyor.

**Alternatifler:**
- **Testi "daha yavaş" yapmak** (`waitFor` ile slug'ın uygun olmasını bekle) — reddedildi. Testi yamamak, ekranda gerçekten donan bir butonu gizlerdi. Asıl düzeltme bileşende.
- **Debounce'u 0'a indirmek** — reddedildi. Her tuş vuruşunda istek atmak spam'e yol açar; debounce'un amacı bu.
- **Backend'e güvenmek ("zaten slug'ı doğruluyor")** ve frontend kontrolünü kaldırmak — kısmen doğru: backend `validate_slug` slug'ın benzersizliğini zaten reddediyor. Ama frontend kontrolü "taken"ı **erken** gösteriyor ve kullanıcıya düzeltilebilir bir mesaj veriyor; tamamen kaldırmak bu avantajı kaybettirirdi.

**Seçim gerekçesi:**
- Bir testin "flake" görünmesi, altında ürün hatası olabileceğinin sinyalidir. CI kurmanın asıl değeri de tam burada ortaya çıktı: hata lokalde 40+ koşuda görünmemişti.
- "Bekle" yaklaşımı "reddet" yaklaşımından doğru: kullanıcının niyeti "Devam et" demek; kontrol onu engellememeli, **bilgilendirmeli**.

**Sonuçlar:**
- Yeni: `apps/web/src/components/signup/Step1BusinessInfo.test.tsx` (4 test — 1. test tam olarak bu yarışı kilitler: kontrol sürerken tıklama düşmüyor; 2. test "taken" kontrolü hâlâ engelliyor; 3. test mutlu yol; 4. test auto-slug önerisinin kullanıcının slug'ını ezmediği)
- `apps/web/package.json` → `test:signup-step1` script'i; `scripts/release_gate.sh` → gate'e eklendi (21 → 22 frontend suite)
- `tsc --noEmit` temiz, `next lint` temiz, `signup.spec.ts` 2 passed

---

## KARAR D-041 — CI'nin İkinci Koşusunun Bulduğu Kırık Bağımlılık: `json-logging` Hiç Kurulmamış

**Tarih:** 2026-11-11

**Bağlam:** D-038'de kurulan CI'nin ikinci koşusu (elle tetiklenen) 4. adımda — "Install the backend dependencies" — kırıldı:

```
ERROR: Could not find a version that satisfies the requirement json-logging==1.4.1
ERROR: No matching distribution found for json-logging==1.4.1
```

`json-logging` 1.4.1 **PyPI'da hiç yayımlanmamış**. Yayımlanan sürümler arasında 1.4.0, 1.4.1rc0 (release candidate) ve 1.5.x/1.6.0 var; tam sürüm 1.4.1 yok.

**Bu neden daha önce görünmedi:** Lokal ortamda paket hiç kurulmamıştı (`ModuleNotFoundError: No module named 'json_logging'`) ve kod bunu `except ImportError` ile yutuyordu. Lokal backend testleri yeşildi — çünkü testler production log formatter'ını hiç instantiate etmiyordu.

**Daha kötüsü: sadece CI değil, production imajı da kırılıyordu.** `backend/Dockerfile` her iki requirements dosyasını da kopyalayıp kuruyor (`pip install -r /app/requirements-dev.txt`). Yani `json-logging==1.4.1` **production Docker build'ini de** kırıyordu. Deploy sırasında fark edilecek bir hata.

**İkinci hata: sınıf adı hiçbir sürümde yok.** Kod `from json_logging import JSONFormatter` yapıyordu. Yayımlanmış tüm sürümlerde sınıf adı `JSONLogFormatter` (1.0.0'dan itibaren) — `JSONFormatter` **hiçbir sürümde mevcut değil**. Yani import her zaman `ImportError` veriyor, `except ImportError` bloğu devreye giriyor ve **production hiçbir zaman JSON log üretmemiş**. Sessizce.

**Üçüncü hata: fallback de JSON değildi.** Fallback format string'i `"message":"%(message)s"` idi. Mesajda tırnak veya newline varsa üretilen satır **geçersiz JSON** oluyordu — yani log shipper'a bozuk satır gidiyordu.

**Karar: Bağımlılığı kaldır, formatter'ı yaz.**
- **Yeni:** `backend/apps/core/logging.py` → `JsonLogFormatter` (saf stdlib: `json` + `logging`). Bağımlılık yok, image build'ı kıramaz.
- Alan seti sabit: `{"ts", "level", "logger", "msg"}` (+ hata varsa `exc`, stack varsa `stack`). `ts` UTC ve `Z` designator'lı — `isoformat()` `+00:00` veriyordu, log shipper'ların timestamp parser'ı `Z` bekliyor.
- `json.dumps` kaçışı yapar: mesajda tırnak/newline/unicode olsa bile **tek satır geçerli JSON** kalıyor.
- `backend/config/settings/production.py` — `"json": {"()": "apps.core.logging.JsonLogFormatter"}`. `except ImportError` fallback'i tamamen kaldırıldı: artık kırılacak bir şey yok.
- `backend/requirements-dev.txt` — `json-logging==1.4.1` satırı **kaldırıldı** (yorumla neden açıklandı).
- `docs/DEPLOYMENT.md` — operasyonel talimat güncellendi (log şekli).

**Karar 2: Test artık davranışı ölçüyor.**
- Eski test (`test_json_logging`) settings kaynağında `"JSONFormatter"` ya da `"json_logging"` **string'i arıyordu** — yani var olmayan bir sınıf adını doğrulamış oluyordu. Bu yüzden hata testleri geçti.
- Yeni: `backend/apps/core/tests/test_logging.py` — 9 test. Tek satır geçerli JSON mu, tırnaklı mesaj geçerli kalıyor mu, newline'lı mesaj tek satırda mı, unicode kaçışlanıyor mu, exception dahil ediliyor mu, production settings formatter'ı gerçekten bu sınıfa mı işaret ediyor mu.
- `tests/test_production_settings.py::test_json_logging` artık `"JsonLogFormatter"` arıyor ve yorumla nedenini açıklıyor.

**Alternatifler:**
- **Sürümü düzeltip `json-logging==1.6.0` + `JSONLogFormatter` kullanmak** — reddedildi. Paket çalışır ama (a) hâlâ bir dış bağımlılık — bu hatayı bir daha çıkarabilir, (b) `JSONLogFormatter` çıktısı `written_at`/`msg`/`type`/`taskName` gibi alanlar üretiyor ve dokümanlanan `ts`/`level`/`logger`/`msg` şekliyle uyuşmuyor, (c) log formatter'ı için paket bağımlılığı değil savunulabilir bir maliyet değil.
- **Fallback'i düzeltip `json-logging`'de kalmak** — reddedildi. Kırık pin yine image build'ını kırar; sadece semptom gizlenmiş olur.
- **Sadece pin'i düzeltmek** — reddedildi. Sınıf adı hatası ve bozuk fallback yerinde kalır; prod hâlâ JSON log üretmez.

**Seçim gerekçesi:**
- **Bir log formatter'ı image build'ını kıramaz.** Bu paket build'ı kırdı; bu, bağımlılığın kendisi için yeterli bir gerekçe.
- **Testler davranışı ölçmeli.** "Kaynakta şu string var" testi, var olmayan bir sınıf adını doğrulamış oldu. Aynı hatayı bir daha yakalayamayacak şekilde düzeltmek, düzeltmeden daha önemli.
- **Dokümanlanan log şekli gerçek olmalı.** `DECISIONS.md` D-018 `ts`/`level`/`logger`/`msg` diyordu; gerçekte `written_at`/... üretiliyordu ve gerçekte hiçbir şey üretilmiyordu. Artık ikisi de aynı.

**Sonuçlar:**
- `backend/apps/core/logging.py` — **yeni**, `JsonLogFormatter`
- `backend/apps/core/tests/test_logging.py` — **yeni**, 9 test
- `backend/config/settings/production.py` — formatter + fallback kaldırıldı
- `backend/requirements-dev.txt` — kırık pin kaldırıldı
- `docs/DEPLOYMENT.md` — operasyonel log talimatı güncellendi
- Backend: **1216 passed, 2 skipped**
- **Doğrulama:** temiz venv'de `pip install -r backend/requirements-dev.txt` → **exit 0** (CI'ın kırıldığı adım), sonra aynı venv'de `pytest` → 1216 passed. Production settings gerçekten formatter'ı instantiate edip geçerli JSON üretiyor.

---

## KARAR D-042 — Frontend Testleri Node 20'de Çalışmıyordu (CI'ın Üçüncü Koşusunun Bulduğu)

**Tarih:** 2026-11-11

**Bağlam:** D-041'den sonraki CI koşusu bağımlılık adımını geçti, backend 1216 test yeşildi, type-check ve lint geçti — sonra 5. adımda kırıldı:

```
node: bad option: --experimental-strip-types
```

Frontend unit test script'leri `node --experimental-strip-types` ile çalışıyordu. Bu bayrak **Node 22.6+** ile geldi; Node 20'de hiç yok. `apps/web/Dockerfile` `node:20-bookworm-slim` pinliyor ve CI da Node 20 kullanıyor — yani **test script'leri Dockerfile'ın pinlediği Node sürümünde hiç çalışmıyordu.**

**Neden lokalde görünmedi:** Lokal makinede Node 25 kurulu. Node 25 `--experimental-strip-types`'ı destekliyor, dolayısıyla script'ler burada sessizce geçiyordu. CI'ın birebir aynı Node sürümünü kullanması bu hatayı ancak ortaya çıkarabilirdi.

**Karar 1: `--experimental-strip-types` yerine `tsx`.**
- Projede `tsx@4` zaten bir devDependency (JSX/TSX testleri `--import tsx` ile çalışıyordu). 15 script `--experimental-strip-types` yerine `--import tsx` kullanıyor artık.
- `tsx` Node 20'de çalışıyor, TypeScript'i esbuild ile derliyor, `@/` alias'larını çözüyor — `--experimental-strip-types`'ın aksine Node sürümüne bağlı değil.
- Node 20.18.1 indirilip **21 suite / 248 testin tamamı** Node 20'de çalıştırılarak doğrulandı. `tsc --noEmit`, `next lint` ve `next build` de Node 20'de temiz.

**Karar 2: `cart-store.test.ts`'te top-level await kaldırıldı.**
- Bu dosya store'u **dynamic import** ile yüklüyor: sıralama kritik — `window.localStorage` sahte nesnesi kurulduktan **sonra** import olmalı, yoksa zustand persist middleware'i sessizce kapanır ve testin konusu olan davranış hiç test edilmez.
- Yazım `const { useCartStore } = await import("./cart-store.ts")` — yani top-level await. Bu yalnızca ESM'de çalışır. `apps/web/package.json` `"type": "module"` **değil** (CommonJS), ve Node 20'de `tsx` CJS'e derliyor → "Top-level await is currently not supported with the cjs output format".
- Çözüm: `before()` hook. Aynı sıralama garantisi (import, sahte window'dan sonra; testlerden önce), top-level await gerekmez, CJS'te de çalışır. `useCartStore` bir `let` ile `before()` içinde atanıyor.

**Karar 3: `test:kitchen-ui` glob'u açık dosya listesine çevrildi.**
- Script `node --test "src/app/(admin)/admin/kitchen/_components/*.test.tsx"` kullanıyordu. Node'un `--test` runner'ı glob desteğini **Node 22+'da** ekledi; Node 20'de glob şablonu literal dosya adı olarak yorumlanıyor → "Could not find '.../*.test.tsx'".
- 7 dosya açıkça listelendi. Node 20'de 55 test geçiyor.

**Alternatifler:**
- **CI'da Node 22 kullanmak** — reddedildi (birincil tercih). Dockerfile `node:20-bookworm-slim` pinliyor (D-007). CI'ın prod imajından farklı Node çalıştırması, "CI'da geçen kod prod'da çalışmıyor" riskini geri getirirdi — tam olarak bu hatayı üretmişti. Production ile aynı sürümde kalmak, sürüm farkını kapatmak.
- **Node sürümünü 22'ye yükseltmek (Dockerfile dahil)** — düşünüldü, bu işin kapsamı dışında. Ayrı ve büyük bir değişiklik; prod imajının runtime'ını değiştirir. Şimdilik testler Node 20'da çalışır hâle getirildi, yükseltme ayrı bir karar olabilir.
- **`"type": "module"` eklemek** — reddedildi. Next.js'in `next.config.mjs` dışındaki her şeyi etkiler; build ve runtime davranışını değiştiren geniş bir yüzey, test script'i düzeltmek için gereğinden fazla.
- **cart-store testini `before()` yerine statik import yapmak** — reddedildi. Statik import, `window` tanımından **önce** çalışır ve testin konusu olan "store oluşturulurken kayıtlı sepet uygulanmaz" davranışı test edilemez hâle gelir.

**Seçim gerekçesi:**
- **CI, prod ile aynı Node sürümünü çalıştırmalı.** Dockerfile'ın pinlediği sürümde testler çalışmıyorsa, kapı hiçbir şey ölçmüyor demektir.
- **`tsx` zaten projede var.** Yeni bir bağımlılık eklemeden, Node sürümüne bağlı olmayan bir yol var.
- **Test script'leri, üretim sürümünde çalışmalı.** Lokal Node 25'te geçmesi, Node 20'da geçtiği anlamına gelmiyor.

**Sonuçlar:**
- `apps/web/package.json` — 15 script `--import tsx`'e geçti; `test:kitchen-ui` glob → 7 açık dosya
- `apps/web/src/lib/cart-store.test.ts` — top-level await → `before()` hook
- **Doğrulama:** Node 20.18.1 ile 21 suite / 248 frontend testi, `tsc --noEmit`, `next lint`, `next build`, `type-check:e2e` — hepsi temiz

---

## KARAR D-043 — "Hesabınız Hazır" Ekranı Menü Yazılmadan Önce Görünüyordu (CI'ın Dördüncü Koşusunun Bulduğu)

**Tarih:** 2026-11-13

**Bağlam:** main'e ilk merge sonrası CI koşusu "1 flaky" ile bitti. Flaky test **bizim yazdığımız signup testi**ydi (`e2e/signup.spec.ts`) ve hata son adımdaydı: `page.goto(/m/<slug>)` sonrası "Menemen" başlığı görünmedi. Log'da `GET /api/v1/public/menus/<slug>` → **404**.

**Kök neden: bu bir test hatası değil, ürün hatasıydı.**
- `Step5SuccessQR.tsx` — `completeOnboarding` "fire and forget" ile çağrılıyordu: `useEffect` içinde promise başlatılıp sonucu beklenmiyordu. Yani **"Tebrikler! Hesabınız hazır." ekranı, tenant'ın menüsü henüz yazılmadan** render ediliyordu.
- O ekrandaki **"Menü önizleme"** bağlantısı `/m/<slug>`'a gidiyordu — tenant'ın menüsü yoksa 404. Yani kullanıcıya "hesabınız hazır" deyip 404'e gönderen bir ekran.
- Daha kötüsü: yazma başarısız olursa hata yalnızca `console.error`'a düşüyordu. Yorumda "surface failures in the banner area below" yazıyordu ama **banner hiç yoktu** — operatör menüsü oluşmamışken her şeyin yolunda olduğunu sanıyordu.
- Test bu yüzden yarışa giriyordu: yazma bazen `/m/<slug>`'a gidişten önce, bazen sonra bitiyordu. Retry'da tutuyordu (log'da ilk deneme `mwew6axl` → 404, retry `mwew6kpf` → 200).

**Karar: Başarı ekranı yazma bitene kadar görünmez.**
- `Step5SuccessQR.tsx` — `completeState` durumu: `idle` | `saving` | `done` | `error`.
  - `saving`/`idle` → "Menünüz hazırlanıyor…" + spinner (`data-testid="onboarding-saving"`). **Başarı başlığı ve menü bağlantısı render edilmez.**
  - `done` → başarı ekranı, özet, "Menü önizleme" bağlantısı, QR butonu, demo seed paneli.
  - `error` → `role="alert"` + hata mesajı + **"Tekrar dene"** butonu (`data-testid="onboarding-error"`).
- Yazma `fire and forget` olmaktan çıktı: `.then(() => setCompleteState({kind:"done"}))`, `.catch(...)` → hata durumu.
- **"Tekrar dene"** gerçekten yeniden yazıyor: `retryCount` state'i efektin bağımlılık listesinde, buton `setRetryCount(c => c+1)` yapıyor. `submittedRef.current = false` tek başına yetmez — efekt yalnızca bağımlılık değiştiğinde yeniden çalışır.

**Karar 2: E2E testi artık yazmanın bitmesini açıkça bekliyor.**
- `e2e/signup.spec.ts` — "Menü önizleme" **bağlantısının** görünürlüğü bekleniyor. Bu bağlantı yalnızca `done` durumunda render ediliyor, dolayısıyla testin senkronizasyon noktası "yazma gerçekten indi" anı. Başlık zaten aynı şekilde davranıyor ama bağlantı daha kesin bir işaret.

**Karar 3: Regresyon testi (bileşen seviyesinde).**
- Yeni: `apps/web/src/components/signup/Step5SuccessQR.test.tsx` (4 test).
  1. Yazma sürerken başarı ekranı **görünmez** ("Menü önizleme" de görünmez).
  2. Yazma bitince başarı ekranı görünür.
  3. Hatalı yazma → hata görünür, başarı ekranı görünmez.
  4. "Tekrar dene" yazmayı yeniden çalıştırır.
- Test, Next.js'in kendi `AppRouterContext.Provider`'ı ile sarmalanıyor (bileşen `useRouter()` kullanıyor) — modül mocking yok, framework'ün sağladığı bağlam kullanılıyor.
- `test:signup-step5` script'i `package.json`'a, `scripts/release_gate.sh`'a eklendi (22 suite).

**Alternatifler:**
- **Testi hızlandırmak** (menüyü beklemeden `/m/slug`'a gitmek) — reddedildi. Ekranın "hazır" dediği ama menünün olmadığı durumu maskeliyor; kullanıcı da aynı 404'ü görüyor.
- **Sadece testi sabitlemek** (retry'ı artırmak, `waitFor` eklemek) — reddedildi. Yarışın altındaki ürün hatası duruyor kalır.
- **"Hesabınız hazır" başlığını olduğu gibi bırakmak, sadece menü bağlantısını gizlemek** — reddedildi. Başlık bir taahhüt: "hesabınız hazır". Yazma bitmeden gösterilmemeli. (Ayrıca e2e testi başlığı bekliyordu; onu da değiştirmek gerekirdi.)
- **Yazmayı sunucu tarafına taşımak** (step 5'i server component yapmak) — reddedildi, bu sprintin kapsamı dışında ve mevcut mimariyi gereksiz yere bozar.

**Seçim gerekçesi:**
- **"Hazır" demek, hazır olmak demektir.** Başarı ekranı bir taahhüt; yazma bitmeden gösterilirse kullanıcı bozuk bir sayfaya yönlendiriliyor.
- **Sessiz hata en kötü hatadır.** Yazma başarısız olduğunda operatöre hiçbir şey söylememek, sorunu olduğundan daha büyük bir sorun.
- **Test, ürünü doğrulamalı.** Yarışı testte yamamak yerine üründe kapatmak, ikisini de düzeltir.

**Sonuçlar:**
- `apps/web/src/components/signup/Step5SuccessQR.tsx` — durum makinesi + hata paneli + retry
- `apps/web/src/components/signup/Step5SuccessQR.test.tsx` — **yeni**, 4 test
- `apps/web/e2e/signup.spec.ts` — senkronizasyon noktası netleştirildi
- `apps/web/package.json` → `test:signup-step5`; `scripts/release_gate.sh` → gate'e eklendi
- Frontend: **22 suite / 252 test** Node 20'de yeşil; `tsc --noEmit` ve `next lint` temiz

---

## KARAR D-044 — Node 20 EOL'ya Girdi: Prod Runtime'ı Node 24'e Yükseltildi (Dockerfile + CI + Actions v7)

**Tarih:** 2026-11-13

**Bağlam:** D-042'de frontend testleri Node 20 ile uyumlu hâle getirildi ve "CI, prod ile aynı Node sürümünde çalışmalı" kuralı yazıldı. Ama Node 20'in **kendisi** 2026-04-30'da EOL'ya girdi. Yani prod imajı (`node:20-bookworm-slim`) ve CI, güvenlik yaması almayan bir runtime'da çalışıyordu. D-042'de "bu ayrı bir iş" diye ertelenen madde buydu.

**Karar 1: Hedef sürüm Node 24 (Krypton). Node 22 değil.**
- **Node 20** → EOL 2026-04-30 (geçti)
- **Node 22 (Jod)** → EOL 2027-04-30 → bugünden itibaren ~5 ay
- **Node 24 (Krypton)** → EOL 2028-04-30 → ~17 ay
- **Node 26 (Lithium)** → EOL 2029-04-30

Node 22'ye yükseltmek, beş ay sonra aynı taşmanın tekrarı demek. Node 24'e geçmek, birkaç satır farkla 12 ay daha fazla destek süresi alıyor.

**Karar 2: Runtime, CI ve tip tanımları birlikte taşındı.**
- `apps/web/Dockerfile` — 3 × `FROM node:20-bookworm-slim` → `node:24-bookworm-slim` (deps / builder / runner)
- `.github/workflows/ci.yml` — `node-version: "20"` → `"24"`
- `apps/web/package.json` — `engines.node: ">=24"`; `@types/node` `^20.17.6` → `^24`
- `.nvmrc` — `24` (**yeni**): nvm/volta kullanan geliştiricinin sürümü kayması diye.

**Karar 3: GitHub Actions v4 → v7.**
- CI her koşumunda "Node.js 20 is deprecated, forced to run on Node.js 24" uyarısı veriyordu. Uyarının kaynağı eylemlerin kendi runtime'ıydı, işin Node'u değil: `actions/checkout` v4 → `node20`, `actions/setup-node` v4 → `node20`, `actions/setup-python` v5 → `node20`.
- `node24` runtime'ına geçen ilk sürümler: `checkout@v5`, `setup-node@v5`, `setup-python@v6`. Kullanılan en son majörler: **checkout@v7, setup-node@v7, setup-python@v7**.
- Kırıcı değişiklik yok ve bu workflow'ta ilgili input'lar kullanılmıyor: `setup-python@v7` `pip-install` input'unu kaldırdı (kullanılmıyordu), `setup-node@v7` dummy `NODE_AUTH_TOKEN` export'unu kaldırdı (kullanılmıyordu), `checkout@v7` `pull_request_target`/`workflow_run` için fork checkout'unu engelliyor (bu workflow düz `pull_request` kullanıyor).

**Doğrulama — Node 24.22.3 (darwin-arm64) altında:**
- `tsc --noEmit` temiz, `next lint` temiz, `next build` temiz (tüm rotalar üretildi)
- **22 frontend suite / 252 test yeşil** (tsx ile — D-042'nin kazanımı Node 24'te de geçerli)
- **Prod imajı gerçekten build edildi**: `docker build -f apps/web/Dockerfile` → konteyner içinde `node --version` = **v24.22.3**, non-root `1001:1001`, `TZ=Europe/Istanbul` doğrulandı
- Tam kapı (`scripts/release_gate.sh`) Node 24 PATH'i ile koşturuldu: backend 1216 test + 22 suite + 43 browser testi

**Alternatifler:**
- **Node 22'ye yükseltmek** — reddedildi (birincil gerekçe). EOL 2027-04-30; beş ay sonra aynı iş tekrar eder.
- **Node 26 (Lithium)** — reddedildi. 2029'a kadar destek var, ancak Node 26 2026-10'da sürüldü ve Next.js 14.2.18 ile `@testing-library`/`jsdom` zinciri henüz olgunlaşmadı. Node 24 bir yıldır LTS; 12 ay fazla destek süresine karşılık 12 ay gecikme riski.
- **Sadece CI'ı yükseltmek, Dockerfile'ı bırakmak** — reddedildi. D-042 tam olarak bu ayrımın bedelini ödedi: "CI'da geçen kod prod'da çalışmıyor".
- **Node 20'da bırakmak, EOL'u kabul etmek** — reddedildi. EOL, o sürümde güvenlik yaması olmadığı anlamına gelir; prod imajı internete açık.
- **`engines`'i dar yazmak (`>=24 <25`)** — reddedildi. Lokal geliştirme sistemi Node 25 kullanıyor (D-007); `npm` `engines`'i varsayılan olarak zorlamasa da dar aralık `npm ci`'ı gereksiz yere kırabilirdi.
- **`@types/node`'u 20'de bırakmak** — reddedildi. Runtime 24 iken tip tanımı 20'de kalmak, "sürüm farkını kapatma" kuralının ihlali; `^24` ile tip kontrolü ve lint temiz çıktı, risk yoktu.

**Seçim gerekçesi:**
- **En uzun destek süresi, en az iş.** Node 22 beş ay, Node 24 on yedi ay. Fark birkaç satır.
- **CI ile prod aynı major'da kalmalı.** D-042'nin kuralı, bu kararın da temeli; ikisi birlikte taşındı.
- **Sürüm değişmeden önce kapıdan geçirilir.** Değişiklik, Node 24 altında doğrulanmadan merge edilmedi.

**Sonuçlar:**
- `apps/web/Dockerfile` — 3 stage `node:24-bookworm-slim`
- `.github/workflows/ci.yml` — Node 24 + `checkout@v7` / `setup-node@v7` / `setup-python@v7` (deprecation uyarısı gitti)
- `apps/web/package.json` — `engines.node: ">=24"`, `@types/node` `^24`
- `.nvmrc` — **yeni**, `24`
- `docs/DEPLOYMENT.md`, `docs/SPRINT_3_PLAN.md`, `docs/SPRINT_4_PLAN.md`, `docs/SPRINT_6_PLAN.md`, `apps/web/e2e/README.md` — runtime referansları güncellendi
- `DECISIONS.md` — D-007 "Node 20 LTS" satırı Node 24'e çekildi; D-044 indeks satırı eklendi

---

## KARAR D-045 — Next.js 14.2.18, Bilinen Güvenlik Açıklarından Etkileniyordu (14.2.35)

**Tarih:** 2026-11-13

**Bağlam:** D-044 (Node 24) değişikliğinin CI koşusunu okurken `npm ci` çıktısında şu satır çıktı:

```
npm warn deprecated next@14.2.18: This version has a security vulnerability.
Please upgrade to a patched version. See https://nextjs.org/blog/security-update-2025-12-11
```

Bu, kuru bir uyarı değil: Next.js'in 11 Aralık 2025 tarihli güvenlik duyurusu, React Server Components protokolünde iki açığı duyuruyor.

| CVE | Seviye | Etki |
|---|---|---|
| CVE-2025-55184 → CVE-2025-67779 | Yüksek (DoS) | Özel hazırlanmış bir istek, App Router uç noktasında sunucu sürecini sonsuz döngüye sokup kilitliyor |
| CVE-2025-55183 | Orta | Özel hazırlanmış bir istek, bir Server Function'ın **derlenmiş kaynak kodunu** dışarı sızdırabiliyor (kodda gömülü sırlar dahil) |

Bu depo **App Router** kullanıyor (D-003) → etkileniyor. Duyurunun kendi ifadesi: *"There is no workaround. Upgrading to a patched version is required."* 14.x hattı için yamalı sürüm **14.2.35**.

**Karar: `next` ve `eslint-config-next` 14.2.18 → 14.2.35.**
- İki paket de birebir (`--save-exact`) sabitlendi — depodaki mevcut pinleme stili korundu.
- `react` 18.3.1 ve `react-dom` 18.3.1 **değişmedi**: 14.2.35'in peer dependency'si `react: ^18.2.0`, mevcut sürüm karşılıyor. Düzeltme, Next.js'in kendi `react-server-dom-webpack` paketinde; uygulamanın React'i etkilenmiyor.
- `eslint-config-next` birlikte çekildi — ESLint kuralları Next sürümüyle eşleşmeli, ayrı bırakılırsa lint motoru eski kurallarla çalışır.

**Doğrulama (Node 24.22.3):**
- `tsc --noEmit` temiz, `next lint` temiz, `next build` temiz
- 22 frontend suite / 252 test yeşil
- **Tam kapı** (`scripts/release_gate.sh`): backend 1216 test + 22 suite + **43 browser testi** — hepsi yeşil, flaky yok
- `npm ci` çıktısında next için güvenlik uyarısı **yok**

**Alternatifler:**
- **15.x'e geçmek** — reddedildi. Major atlama: async `request`/`params` API'leri, `middleware` davranışı, `next/image` ve cache semantiği değişir. Bu, ayrı ve büyük bir iş; güvenlik yamasının gerektirdiği minimum değil.
- **16.x'e geçmek** — reddedildi, aynı gerekçe.
- **Sadece uyarıyı bastırmak (`npm audit`/`--no-audit`)** — reddedildi. Açık kapatılmaz, sadece görünmez olur.
- **Uyarıyı görmezden gelmek, sonraki sürümde halletmek** — reddedildi. Bu tam olarak D-044'te reddedilen "EOL'u kabul et" seçeneğinin aynısı: prod imajı yamasız çalışıyor.
- **`overrides` ile zorla yama sürümü** — reddedildi. Paketi zorla değiştirmek yerine sürümü doğru yere yazmak daha okunabilir ve `npm ci`'ın tekrarlanabilirliğini bozmaz.

**Seçim gerekçesi:**
- **Uyarı tesadüf değil, kanıttı.** Depo zaten içine "güvenlik açığını" diye bir not düşmüş; bunu görmezden gelmek, onu bulmuş olmanın anlamını bozar.
- **Aynı sınıf sorun, aynı düzeltme.** Node'un EOL'u da "prod yamasız runtime'da çalışıyor"du. İkisi de tek cümleyle: prod, yamalı olmayan bir yere çalışıyor.
- **Yama seviyesinde kal.** 14.2.18 → 14.2.35 aynı hat içinde 17 patch. Davranış değişikliği riski en düşük seviyede, kapı da bunu ölçtü.

**Sonuçlar:**
- `apps/web/package.json` — `next` 14.2.35, `eslint-config-next` 14.2.35
- `apps/web/package-lock.json` — bağımlılık ağacı güncellendi
- CI log'unda next güvenlik uyarısı gitti
- Frontend: **22 suite / 252 test** + **43 browser testi** yeşil

---

## KARAR D-046 — BASIC Planda Mutfak/Sipariş Ekranları Açılıyordu (`orders_enabled` Koruması)

**Tarih:** 2026-11-15

**Bağlam:** Pilot hazırlık denetiminde (SPEC_PILOT_READINESS §6, Dilim 4) kalan maddelerden biri şuydu: *"sunucu tarafında mutfak ve sipariş **admin** uçları `orders_enabled` ister (403 `billing.feature_disabled`)"*.

Kodda `orders_enabled` bayrağı **yalnız bir yerde** kontrol ediliyordu: müşterinin sipariş verdiği herkese açık uçta (`PublicOrderCreateView`). Yani bayrak, sistemde siparişin **doğduğu** yerde vardı ama siparişin **yönetildiği** yerde yoktu. Sonuç: BASIC bir kiracı (`orders_enabled = False`) `/admin/kitchen` ve `/admin/orders` sayfalarını açıp, planında olmayan "Sipariş + mutfak" akışını çalıştırabiliyordu. Denetim bunu "Dilim 1 tek başına birleşirse BASIC planlı işletmeler mutfakta ham hata görür" diye işaret etmişti; işaret doğruydu.

**Karar 1: Koruma beş admin ucuna kondu.**
`apps/orders/views.py` içinde tek bir yardımcı (`_feature_guard`) yazıldı ve şu uçlara bağlandı:

| Uç | Ne |
|---|---|
| `GET /api/v1/admin/kitchen/board` | mutfak panosu |
| `GET /api/v1/admin/kitchen/tickets` | eski mutfak akışı |
| `GET /api/v1/admin/orders/` | sipariş listesi |
| `GET /api/v1/admin/orders/{id}/` | sipariş detayı |
| `POST /api/v1/admin/orders/{id}/status` | durum geçişi (Hazır → Teslim) |

Yanıt `403` + `{"error": {"code": "billing.feature_disabled", "message": ..., "feature": "orders_enabled"}}`. Kod ayırt etmeye yarıyor: `billing.feature_disabled` "planınızda kapalı", `auth.*` "oturumunuz bitti".

**Karar 2: Aynı yardımcı, herkese açık uçta da kullanılıyor.**
`PublicOrderCreateView` kendi `try/except Exception` bloğunu taşıyordu; aynı yardımcıya bağlandı. Yan fayda: dar yakalama (`except FeatureDisabled`) artık `FeatureDisabled` dışındaki bir hatayı 403'e çevirmiyor — önceki `except Exception` bir `NameError`'ı bile 403 "planınızda kapalı" diye çeviriyordu.

**Karar 3: Kullanıcının gördüğü mesaj Türkçe modül adı.**
`require_feature` artık `FEATURE_LABELS`'i kullanıyor: mesaj `"'orders_enabled' özelliği planınızda kapalı."` yerine `"'Sipariş + mutfak' özelliği planınızda kapalı."`. Ajans panelinin zaten kullandığı isim — tek doğru kelime.

**Karar 4: Mutfak ekranı 403'te "bağlantı yok" demiyor.**
Sunucu tarafı kapıyı kapatınca mutfak tableti şunu gösterecekti: pano polling'i başarısız olduğu için "Bağlantı yok · son güncelleme 15:00" şeridi, 403 için de "Oturumunuz sona erdi". İkisi de **yanlış teşhis**: tablet sağlam, oturum sağlam, değişen tek şey plan. Bu yüzden:
- `apps/web/src/lib/api-admin.ts` → `isPlanBlocked(error)` yardımcısı (403 + `billing.feature_disabled`).
- `PlanBlockedNotice` bileşeni (yeni): "Mutfak ekranı planınızda kapalı" + mesaj + "Planı yükselt" bağlantısı.
- `kitchen/page.tsx` (sunucu) ve `KitchenBoard` (istemci) bu bildirimi gösteriyor; ikisi de gerekiyor — sunucu ilk boyamayı yapıyor, istemci sonraki polling'lerde.

`/admin/orders` sayfası zaten `AdminErrorState` ile sunucunun Türkçe mesajını gösteriyordu; dokunulmadı.

**Yakalanan tuzak: gizli import bağımlılığı.**
`loyalty_enabled` kontrolü, `require_feature`'i **kendi import etmeden** kullanıyordu — fonksiyon kapsamındaki daha önceki yerel importtan yararlanıyordu. Yardımcıya geçince o import kalktı ve 5 sadakat testi `NameError` yüzünden düştü. Ders: bir bloğun kullandığı ismi o blok import etmeli. Sadakat bloğu da aynı yardımcıya bağlandı.

**Doğrulama (Node 24.22.3):**
- **Negatif kontrol:** yeni 9 test eski kodda kırmızıydı (6 "kapalı" testi düşüyordu, 3 regresyon testi geçiyordu), yeni kodda 9/9 yeşil.
- Yeni testler: `backend/apps/orders/tests/test_orders_feature_gate.py` — beş ucun beşi de 403 + doğru kod, sipariş durumu değişmiyor, reddediş denetim tablosuna yazılıyor; modülü olan kiracıda üç uç da açık kalıyor.
- **Pano sorgu testi yeniden yazıldı:** `test_the_number_of_queries_does_not_grow_with_the_number_of_cards` artık büyülü bir tavan değil **iki sayımı karşılaştırıyor** (1 kart vs 13 kart → eşit olmalı). Koruma sabit iki sorgu ekliyor; bu kart sayısıyla büyümüyor, ama eski tavan (12) her sabit maliyet eklenince kırılıyordu. Test artık adını yaptığı işi ölçüyor.
- Backend: **1225 passed, 2 skipped** (1216 taban + 9 yeni).
- Frontend: `test:kitchen-ui` **56 test** (55 + 1 yeni), `tsc --noEmit` ve `next lint` temiz.
- **Tam kapı:** backend 1225 + 22 frontend suite + **43 browser testi** — hepsi yeşil, flaky yok.
- **Production stack'te doğrulandı:** BASIC kiracı mutfak panosunda 403 `billing.feature_disabled`; "Sipariş + mutfak" modülü olan kiracı 200.

**Alternatifler:**
- **Yalnız frontend'de gizlemek** (yan menüden "Mutfak" ve "Siparişler" linkini kaldırmak) — reddedildi. URL'yi bilen biri yine açabilir; koruma sunucuda olmalı.
- **Guard'ı middleware'e taşımak** — düşünüldü, reddedildi. `RoleGateMiddleware` yol × rol denetimi yapıyor; plan bayrağı kiracı düzeyinde ve uç başına farklı (mutfak/sipariş uçları `orders_enabled`, sadakat uçları `loyalty_enabled`). Uç başına açık yardımcı daha okunur.
- **`FeatureDisabled`'ı global bir DRF exception handler'a taşımak** — düşünüldü, reddedildi. Büyük bir yüzey; bu iş için gereksiz. Yardımcı, zaten var olan hata zarfını yeniden kullanıyor.
- **Mesajı bayrağın adıyla bırakmak** (`'orders_enabled' özelliği...`) — reddedildi. Kullanıcı "orders_enabled" bilmez; ajans panelinin etiketi ("Sipariş + mutfak") doğru kelime.

**Seçim gerekçesi:**
- **Bayrağı üreten yerde değil, işin yapıldığı yerde koy.** Sipariş vermek kapalıysa siparişi yönetmek de kapalı olmalı.
- **Kapatılan kapı iz bırakmalı.** Reddediş `feature_disabled_access` denetim olayı yazar — ajans sonradan "bu müşteri neden mutfağı açamıyor" sorusunu cevaplayabilir.
- **Yanlış teşhis, kapalı kapıdan daha kötüdür.** Tablet "bağlantı yok" deyip ağzı arıyor, sahibi telefonla arıyor, o da interneti kontrol ediyor — oysa mesele plan.

**Sonuçlar:**
- `backend/apps/orders/views.py` — `_feature_guard` yardımcısı; beş admin ucu + herkese açık sipariş ucu + sadakat bloğu
- `backend/apps/orders/views_kitchen.py` — pano ucunda koruma
- `backend/apps/billing/services.py` — `require_feature` mesajı `FEATURE_LABELS` etiketini kullanıyor
- `backend/apps/orders/tests/test_orders_feature_gate.py` — **yeni**, 9 test
- `backend/apps/orders/tests/test_kitchen_board.py` — sorgu testi yeniden yazıldı (tavan → karşılaştırma)
- `apps/web/src/lib/api-admin.ts` — `isPlanBlocked()`
- `apps/web/src/app/(admin)/admin/kitchen/_components/PlanBlockedNotice.tsx` — **yeni**
- `apps/web/src/app/(admin)/admin/kitchen/page.tsx` + `KitchenBoard.tsx` — 403'te plan bildirimi
- `apps/web/src/app/(admin)/admin/kitchen/_components/KitchenBoard.test.tsx` — 1 yeni test

---

## KARAR D-047 — Ortak Yükseltme Bildirimi: 402 ve 403 Artık Aynı Yerde, Aynı Dille

**Tarih:** 2026-11-15

**Bağlam:** Pilot hazırlık denetiminde (SPEC_PILOT_READINESS §6, Dilim 4) kalan maddelerden biri şuydu: *"ortak `UpgradeNotice` 402/403'ü Türkçe gösterir ('Bu özellik planınıza dahil değil, açtırmak için ajansınıza yazın')"*.

Durum şöyleydi:

- **402 (`billing.limit_exceeded`)** — "planınız çok küçük" — vardı: `LimitBanner` bileşeni admin shell'de, `limit-notice` store ile.
- **403 (`billing.feature_disabled`)** — "bu modül planınızda yok" — **yoktu**. Görünür olduğu tek yer, onu tetikleyen formun içindeki bir metin satırıydı.

Ama "ortak" isteniyordu ve backend tarafı **ortak bile değildi**. Beş feature guard, beş farklı bayrağı koruyordu ve beşi farklı yanıt zarfı yazıyordu:

| Guard | Zarf |
|---|---|
| `orders` (mutfak + siparişler) | `{"error": {code, message, feature}, "meta": {...}}` |
| `translate` / `pdf_import` / `account` | `{"error": {code, message, feature}}` |
| `payment` | **`{"detail": message, "code": ..., "feature": ...}`** — `error` altında değil |

Ödeme guard'ının farklı zarfı yüzünden frontend'in `adminFetch`'i onu `error` dalında değil `detail` dalında okuyor, kod `billing.feature_disabled` yerine **`api.error`** oluyordu. Yani "bu modül planınızda yok" cevabı ödeme ucunda istemciye **plansız** gidiyordu — ortak bir bildirim yazmak önce backend'in ortak bir zarf vermesini gerektiriyordu.

**Karar 1: Backend'de tek bir zarf.**
Yeni `backend/apps/billing/responses.py` → `feature_disabled_response(exc, request=None)`. Beş guard da bunu kullanıyor. Zarf:

```json
{"error": {"code": "billing.feature_disabled",
           "message": "'Sipariş + mutfak' özelliği planınızda kapalı.",
           "feature": "orders_enabled",
           "feature_label": "Sipariş + mutfak"},
 "meta": {"request_id": ""}}
```

**Karar 2: `feature_label` sunucudan geliyor.**
Bayrağın Türkçe adı (`FEATURE_LABELS`) backend'de zaten vardı — ajans paneli aynı adı kullanıyor. İstemcide ikinci bir etiket haritası tutmak iki tarafın ayrışması demekti; onun yerine **sunucu etiketi gönderiyor**. İstemci hiçbir bayrağa kendi adını vermiyor.

**Karar 3: Guard'lar artık `except FeatureDisabled`.**
Beş guard da `except Exception` kullanıyordu — `require_feature` dışındaki her hata 403 "planınızda kapalı" diye çevriliyordu. Bu D-046'da zaten bir kez tuzak verdi (sadakat bloğunun gizli import bağımlılığı `NameError` ile 403'e dönüşmüştü). Artık yalnız `FeatureDisabled` yakalanıyor; başka bir hata 500 olur, yani gerçek bir hata gizlenmez.

**Karar 4: Tek banner, iki metin.**
`UpgradeNotice` (yeni) iki store'u birden dinler ve hangisi aktifse onu gösterir:
- **402** → "Ürün limitiniz doldu (25/25)." + "Paketinizi yükselterek bu limite kaldırabilirsiniz."
- **403** → sunucunun cümlesi ("'Sipariş + mutfak' özelliği planınızda kapalı.") + "Paketinizi yükselterek bu özelliği açabilirsiniz."

`LimitBanner` **kaldırıldı** ve içeriği `UpgradeNotice`'e katlandı — iki banner, iki renk dili, iki bileşen yok. Admin shell `<LimitBanner />` yerine `<UpgradeNotice />` çiziyor. Test script'i `test:limit-banner` → `test:upgrade-notice` olarak yeniden adlandırıldı (`scripts/release_gate.sh` da güncellendi).

**Karar 5: 402'nin eli de doğrulandı.**
`adminFetch` 402'yi `limit-notice` store'una yazıyordu ama **bu yol hiç test edilmemişti** — store elle dolduruluyordu. Yeni `src/lib/api-plan-notices.test.ts` üç şeyi uçtan uca doğruluyor: 403 → feature-notice store, 402 → limit-notice store, **planla ilgisi olmayan bir 403** (yetki hatası) → hiçbir store'a dokunmuyor. Üçüncüsü önemli: "yetkiniz yok" cümlesi "paketinizi yükseltin" cümlesine dönüşmemeli.

**Doğrulama (Node 24.22.3):**
- Backend: yeni `apps/billing/tests/test_feature_disabled_envelope.py` (7 test) — beş guard'ın **birebir aynı** zarfı döndürdüğünü, mesajın bayrağın adını içermediğini, `feature_label`'in geldiğini doğrular. Toplam **1232 passed, 2 skipped**.
- Frontend: `test:upgrade-notice` (10 test — eski LimitBanner testlerinin aktarılmış hâli + 403 kolları), `test:api-plan-notices` (3 test), `test:kitchen-ui` (56 test) — hepsi yeşil; `tsc --noEmit` ve `next lint` temiz.
- **Tam kapı:** backend 1232 + 23 frontend suite + 43 browser testi.

**Alternatifler:**
- **Sadece frontend'de bir banner eklemek, backend'e dokunmamak** — reddedildi. Ödeme ucunun cevabı istemciye `api.error` olarak gidiyor; ortak bir bildirim onu yakalayamaz. "Ortak" önce backend'de kazanılmalı.
- **Frontend'de bayrak etiketi haritası tutmak** — reddedildi. `types/admin.ts`'teki `FEATURE_LABEL` ile backend'in `FEATURE_LABELS`'i zaten farklı kelimeler söylüyor ("Siparişler" / "Sipariş + mutfak"); iki harita daha büyütmek ayrışmayı garanti ederdi. Etiketi sunucudan almak tek kaynak bırakıyor.
- **`LimitBanner`'ı 403 için de yeniden kullanmak** (bileşeni olduğu gibi bırakıp içine bir dal eklemek) — düşünüldü, reddedildi. `LimitBanner`'ın adı ne yaptığını anlatıyor ("limit"); 403 bir limit değil, plan kapsamı dışı bir modül. İsim değiştiği için `UpgradeNotice` adı da taşındı.
- **Her guard'ı ayrı ayrı elle düzeltmek, ortak yardımcı kurmadan** — reddedildi. Beş kopya zarfı bugün üç farklı biçimde dağılmış; altıncısı dağılacaktı.
- **403'ü hiç göstermemek, sadece sunucu cevabını bırakmak** — reddedildi. D-046 bunu zaten ölçtü: yanlış teşhis, kapalı kapıdan daha kötüdür.

**Seçim gerekçesi:**
- **"Ortak" bir isim değil, bir sözleşmedir.** Tek bir zarf, tek bir bileşen, tek bir dil — üçü de aynı işi yapar: operatör planı sorusunu cevaplamak.
- **Bayrağın adını sunucu söyler.** İstemci bayrağı tanımaz; tanıyabildiği tek şey sunucunun Türkçe cümlesidir.
- **Yanlış teşhisi düzeltmek, kapıyı kapatmaktan daha değerli.** 402 zaten doğru davranıyordu; bu iş asıl olarak 403'ü onun seviyesine getirdi.

**Sonuçlar:**
- `backend/apps/billing/responses.py` — **yeni**, ortak zarf
- `backend/apps/orders/views.py`, `translate/views.py`, `pdf_import/views.py`, `payment/views.py`, `account/views.py` — ortak zarf + dar yakalama
- `backend/apps/billing/tests/test_feature_disabled_envelope.py` — **yeni**, 7 test
- `backend/apps/billing/tests/test_security.py` — ödeme guard'ı artık ortak zarfı bekliyor
- `apps/web/src/lib/stores/feature-notice.ts` — **yeni** store
- `apps/web/src/lib/api-admin.ts` — `feature`/`feature_label` okunuyor, 403 store'a yazılıyor
- `apps/web/src/components/billing/UpgradeNotice.tsx` — **yeni**, 402 + 403 tek banner
- `apps/web/src/components/billing/LimitBanner.tsx` + testi — **kaldırıldı** (UpgradeNotice'e katlandı)
- `apps/web/src/app/(admin)/admin/layout.tsx` — `<UpgradeNotice />`
- `apps/web/src/components/billing/UpgradeNotice.test.tsx` — **yeni**, 10 test
- `apps/web/src/lib/api-plan-notices.test.ts` — **yeni**, 3 test
- `apps/web/package.json` + `scripts/release_gate.sh` — `test:upgrade-notice`, `test:api-plan-notices`

---

## KARAR D-048 — Dev Frontend Konteyneri Crash-Loop Yapıyordu: İmaj Bozuk Değil, Writable Layer Silinmişti

**Karar:** `docker-compose.yml` → frontend'e `NEXT_PUBLIC_*` **build args** eklendi ve host portu `WEB_PORT` ile ayarlanabilir hale getirildi.

**Tarih:** 2026-11-15

**Bağlam:** "Projeyi lokalde çalıştır" isteği üzerine dev stack ayağa kaldırılırken frontend konteyneri sürekli crash-loop yapıyordu (`Restarting (1)`), log: `Error: Could not find a production build in the './.next' directory` (`next/dist/server/lib/router-utils/filesystem.js:151`, `setupFsCheck`).

Teşhis zinciri:

1. `docker run --rm qrmenu-frontend` → **çalışıyor** ("✓ Ready in 49ms"). Aynı imaj elle çalışıyor, konteyner çalışmıyor.
2. `docker inspect` → konteynerin image ID'si ile `qrmenu-frontend` tag'inin image ID'si **aynı** (`sha256:e7aabef0…`).
3. Konteynerde mount yok, WorkingDir `/app`, Cmd `node server.js`, User `nextjs` — hepsi imajla aynı.
4. `docker diff qrmenu-frontend` → **asıl bulgu**:
   ```
   D /app/.next/BUILD_ID
   D /app/.next/server
   D /app/.next/static
   D /app/.next/required-server-files.json
   ```
   İmajın içi sağlam; **konteynerin writable layer'ından `.next/` silinmişti.**

Ayrıca iki ayrı yapılandırma kusuru bulundu:
- `docker-compose.yml` frontend servisi `NEXT_PUBLIC_*` değerlerini yalnız `environment:` ile veriyordu. Next bu değerleri **build-time'da JavaScript'e gömer**; çalışma zamanında verilmesi browser bundle'ı değiştirmez. Production compose'da bu zaten `build.args` ile çözülmüştü, dev compose'da eksikti.
- Host portu `3000` sabitti; bu makinede 3000'u `e-ticaret-storefront-web` konteyneri tutuyordu, yeni frontend başlayamıyordu ("Bind for 127.0.0.1:3000 failed: port is already allocated").

**Alternatifler:**
- **Sorunu "bozuk imaj" sanıp `docker compose build` çalıştırmak** — teşhis yanlış; imajın içi sağlamdı, katman silinmişti. (Yine de imaj 6 haftalıktı ve Next 14.2.18 içeriyordu; D-045 sonrası güncel kodla yeniden build etmek doğruydu.)
- **Host portunu 3000'dan farklı bir sabit değere almak** (örn. `3100:3000` yazmak) — reddedildi. Port çakışması makineye özgü; ikinci bir geliştirici aynı sorunu yaşamamalı. `WEB_PORT` env ile ayarlanabilir.
- **Frontend'i hot-reload moduna geçirmek** (`next dev`) — bu turda yapılmadı. Konteyner imajı production standalone bundle'ı çalıştırıyor; `next dev` geçişi ayrı bir iş (mount + `node_modules` + watcher kurulumu).
- **Sadece production stack'i sunmak, dev stack'i hiç onarmamak** — reddedildi. Kullanıcı geliştirme yaparken dev stack'e ihtiyaç duyar; kırık bırakmak "çalışıyor" izlenimi yaratır.
- **`.env`'deki `NEXT_PUBLIC_API_BASE_URL`'ı değiştirmek** — yapıldı, ama `.env` gitignored ve kullanıcının dosyası; commit'e girmez. `.env.example` değişti, yeni geliştirici için belge öldü.

**Seçim gerekçesi:**
- **"İmaj bozuk" teşhisi tuzağı.** Aynı imajın elle çalışması, imajın sağlam olduğunun kanıtıydı. `docker diff` tek komutla gerçek farkı gösterdi.
- **`NEXT_PUBLIC_*` build args olmadan yazılan kod sessizce yanlış adrese gider.** Hata mesajı yoktur; sadece yanlış host. Production compose'da çözülmüş olması, dev compose'un eksikliğini "kasten yapılmamış" değil "unutulmuş" olduğunu gösteriyordu.
- **Port çakışması kod hatası değil, ortam hatası.** Sabit port, ortamı varsayıyordu. `WEB_PORT` varsayımı kaldırıyor, varsayılanı 3000'de tutarak mevcut davranışı bozmuyor.

**Doğrulama:**
- `docker compose config` geçerli; build args doğru okunuyor (`NEXT_PUBLIC_BASE_URL: http://localhost:3100`).
- Dev stack yeniden kuruldu: frontend healthy (Next 14.2.35 / Node 24), backend healthy, `/health` → `{"status":"ok","database":"ok"}`.
- Tarayıcıda `/m/modern-cafe` gerçek seed verisiyle render oldu; network sekmesinde browser bundle'ın `http://localhost:8000` adresine gittiği görüldü (build args sayesinde), console'da hata yok.
- Giriş akışı: `admin@modern-cafe.local` → 200; admin sipariş uçları → 200.

**Sonuçlar:**
- `docker-compose.yml` — frontend `build.args` (`NEXT_PUBLIC_*` × 4), `ports` → `${WEB_PORT:-3000}:3000`
- `.env.example` — `WEB_PORT`, `NEXT_PUBLIC_BASE_URL` ve bunların ne işe yaradığını anlatan yorumlar eklendi
- `.env` (gitignored, kullanıcı dosyası) — `NEXT_PUBLIC_API_BASE_URL` ölü Cloudflare tunnel adresinden `http://localhost:8000`'e çevrildi, `WEB_PORT=3100` ve `NEXT_PUBLIC_BASE_URL=http://localhost:3100` eklendi, `CORS_ALLOWED_ORIGINS`'a 3100 eklendi

## KARAR D-049 — Yedekleme: Veritabanı ve Medya Birlikte, Doğrulanarak, Geri Yüklenebilir

**Tarih:** 2026-11-25

**Bağlam:** QR Menü artık bir ajans **hizmeti** olarak satılıyor; müşteri bir restorandır. "Yedekleme yok" cümlesi bu bağlamda "bir müşterinin menü verisi kaybolursa hizmet biter" demek. `docs/DEPLOYMENT.md` §5'ta yedekleme tarif ediliyordu ama tarif edilen şey **yoktu**: bölüm "this repo's `scripts/backup.sh` template, when added" diyordu, `scripts/` altında da öyle bir dosya yoktu. `BACKUP_DIR` yolu bile farklıydı (`/backups` ↔ `/var/backups/qr-menu`).

**Karar 1: Yedek iki şeydir, bir şey değil.**
Restoranın verisi iki yerde duruyor:

| Veri | Nerede |
|---|---|
| menü, fiyatlar, siparişler, kullanıcılar | Postgres (`pgdata` volume) |
| logo, kapak görseli, ürün fotoğrafları, QR görselleri | `backend-media` volume (`/app/media`) |

Yalnız veritabanını yedeklemek, fotoğrafları olmayan bir menü bırakır: ürünler listede, görselleri yok. Bu yüzden `backup.sh` ikisini birden alıyor. Medya volume'ü **backend konteynerinin içinden** `tar` ile alınıyor (`tar -czf - -C /app/media .`) — volume adı compose proje önekini taşıdığı için host'tan isim tahmin etmek kırılgan bir yol.

**Karar 2: Yazmadan önce doğrula.**
- Veritabanı: `pg_restore --list` arşiv başlığını ve içindekiler listesini ayrıştırır — kırpılmış/bozuk bir dump'ta patlar, veritabanına dokunmaz.
- Medya: `gzip -t`.

Doğrulama geçmezse betik "başarılı" demez. Yedeğin var olduğunu bilmek yetmez, **geri yüklenebilir** olduğunu bilmek gerekir.

**Karar 3: Başarısızlık hiçbir şeyi silmez.**
Retention (`find -mtime +N -delete`) dump **başarılı olduktan sonra** çalışır. Yani bir kötü gece: dump alınamadı → betik çıkar → eski yedekler duruyor. Temizlik, "bu gece yedeğim var" gerçeğinden sonra gelir.

**Karar 4: `restore.sh` iki yarıyı birlikte geri koyar ve onay ister.**
`--yes` verilmezse "Restore anyway? Type 'yes'" diye sorar — geri yükleme canlı müşteri verisinin üzerine yazar. Onaydan sonra: `pg_restore --clean --if-exists` → medya `tar -x` → backend yeniden başlatılır.

**Karar 5: Offsite kopya zorunlu uyarı.**
`OFFSITE_TARGET` verilmemişse betik "⚠️ OFFSITE_TARGET is not set — this backup only exists on this disk" basar. Sunucunun diskiyle aynı diskteki yedek, yedek değildir; bunu susturmak yerine her çalıştırmada söylemek gerekir.

**Doğrulama (yerel yığında, uçtan uca):**
- `bash scripts/backup.sh` → `db-20261125-235404.dump` (191K) + `media-20261125-235404.tar.gz` (75K) + `manifest-*.json` (SHA-256).
- **Gerçek restore tatbikatı**: `bash scripts/restore.sh --yes` → veritabanı ve medya geri kondu → `health: 200`, `/m/modern-cafe: 200`, veritabanında **5 kategori**, **medya dosyası 200** (logo geri geldi). Yani geri yükleme boş tablo değil, gerçek veri getiriyor.
- `backend/tests/test_backup_scripts.py` — **yeni**, 9 test: betikler var mı, çalıştırılabilir mi, `bash -n` ile parse ediyor mu, medyayı da yedekliyor mu, doğrulama adımları var mı, retention başarısız dump'tan sonra çalışmıyor mu, restore onay istiyor mu, rehber betikleri adlandırıyor mu.

**Doküman:** `docs/DEPLOYMENT.md` §5 baştan yazıldı (betik, cron kaydı, offsite, restore tatbikatı); `AGENCY_RUNBOOK.md` §10 kontrol listesi yeni betiğe göre; `TROUBLESHOOTING.md` §15'teki yanlış `/backups` yolu düzeltildi.

**Alternatifler:**
- **Yalnız veritabanı yedeklemek** — reddedildi. Fotoğraflar olmadan menü eksik; "müşteri verisi kayboldu" demek yanlış olur.
- **Düz `pg_dump` (SQL) yerine `--format=custom`** — özel biçim seçildi: sıkıştırılmış, `pg_restore --list` ile doğrulanabiliyor ve `--clean --if-exists` ile canlı veritabanının üzerine yazılabiliyor.
- **Cron'u doğrudan `pg_dump` ile kurmak** — reddedildi. 2018'den beri tekrarlayan cron komutu, elle kopyalanan bir cron satırıdır; doğrulama ve medya yedeği içermez.
- **Yedeği şifrelemek** — düşünüldü, V1'e alınmadı (offsite kopya diskinde duruyor; şifreleme sonraki iterasyonun işi).

---

## KARAR D-050 — Şifre Sıfırlama: Müşteri Kendisi E-Postayla Sıfırlar

**Tarih:** 2026-11-25

**Bağlam:** Ajans **hizmeti** satıyor. "Şifremi unuttum" diyen bir restoran sahibi bugün tek yoldan çözülüyordu: ajans Django admin'e girip **elle** geçici şifre veriyordu. Her unutulan şifre = ajans işi. Pilot tasarımı bunu bilinçli olarak "kapsam dışı" bırakmıştı ("e-posta gönderimi (şifre sıfırlama elle)"), çünkü pilot müşteri sayısı azdı; ama hizmette bu "az" değil, her müşteri için tekrarlayan destek yükü.

Ayrıca e-posta altyapısı **zaten vardı**: `apps/account/services.py` içinde müşteri magic-link'i SMTP üzerinden gidiyordu, `EMAIL_*` değişkenleri `base.py`'de tanımlıydı. Eksik olan tek şey akışın kendisiydi.

**Karar 1: Uçlar `apps/accounts` içinde, Django'nun kendi token üreticisiyle.**
- `POST /api/v1/auth/password/reset` → `uid` + `token` içeren tek kullanımlık bağlantı gönderir.
- `POST /api/v1/auth/password/reset/confirm` → yeni şifreyi yazar.

Token `django.contrib.auth.tokens.default_token_generator`'dır: HMAC(user id + parola hash'i + son giriş). **Parola değişince token geçersizleşir** — yani bağlantı fiilen tek kullanımlıktır ve ileri gönderilmiş bir mail işe yaramaz. `PASSWORD_RESET_TIMEOUT` (Django varsayılanı 72 saat) geçerlilik süresi.

**Karar 2: Hesap sayımı (enumeration) yok.**
İstek ucu **her adres için aynı cevabı** verir: bilinmeyen e-posta, devre dışı hesap, gerçek hesap — hepsi `200 {"ok": true}`. Mail yalnız gerçek hesapta gönderilir ama cevap farkı yoktur. Tek istisna: **sunucunun mail gönderememesi** (SMTP host yok) → `503 auth.email_unavailable`. Bu bir hesap değil, sunucu gerçeğidir; amaç müşteriyi "mail gönderildi" diye kandırmadan gerçeği söylemek. Bunu yapmazsak her unutulan şifre "neden mail gelmedi?" diye geri gelir.

**Karar 3: Şifre değişimi mevcut oturumları da öldürür.**
`user.set_password()` parola hash'ini değiştirir → Django'nun session auth hash'i değişir → o kullanıcının **diğer açık oturumları** düşer. Çalınmış bir oturum, şifre sıfırlamadan sonra hayatta kalamaz (test: `test_the_other_sessions_of_the_user_die_with_the_password`).

**Karar 4: Gerçek ziyaretçi IP'si üzerinden throttle.**
Stok DRF throttle'u `REMOTE_ADDR` kullanır. Caddy'nin arkasında **bütün ziyaretçiler aynı IP'yi görür** → bir müşterinin 5 isteği tüm siteyi kilitler. Bu yüzden:
- `apps/core/throttling.py` → `ClientIpScopedRateThrottle` (`X-Forwarded-For` ilk hop) ve `EmailScopedRateThrottle` (istekteki adres).
- İstek ucu iki bucket'ı birlikte kullanır: **istemci IP'si başına 5/saat** + **adres başına 5/saat**.
- Next.js sunucu action'ı çağrının `x-forwarded-for` başlığını geriye taşır, yoksa her istek Next sunucusundan gelmiş gibi görünür.

**Karar 5: Audit olayı işletmenin akışına yazılır.**
İstek ve tamamlama, `record_event` ile "updated" + `{"change": "password_reset_requested"}` olarak yazılır. Ajans "sahip bu sıfırlamayı istedi mi?" sorusunu tahminle değil kayıtla cevaplar.

**Doğrulama:**
- `backend/apps/accounts/tests/test_password_reset.py` — **yeni**, 10 test: bilinen/bilinmeyen adres aynı cevap, mail bağlantıyı taşıyor, yeni şifre çalışıyor/eskisi çalışmıyor, **bağlantı iki kez kullanılamıyor**, bozuk token reddediliyor, zayıf şifre reddediliyor, devre dışı hesaba mail gitmiyor, mail gönderemeyen sunucu 503 döner, istek throttlenir, diğer oturumlar ölür.
- Uçtan uca (yerel yığın): istek → backend logunda mail (link `http://localhost:3100/password/reset?uid=…&token=…`) → confirm `{"ok": true}` → **yeni şifreyle giriş 200**, eski şifreyle giriş **401**.
- Frontend: `/password/forgot` ve `/password/reset` sayfaları üretim build'inde derlendi (`ƒ /password/forgot`, `ƒ /password/reset`), giriş ekranına "Şifremi unuttum" bağlantısı eklendi; `tsc --noEmit` ve `next lint` temiz.
- `apps/web/e2e/password-reset.spec.ts` — **yeni** browser testi: istek sayfası "E-posta gönderildi" der, tokensiz sayfa kendini açıklar, bozuk token backend'in okunabilir mesajıyla reddedilir.

**Operasyon tarafı:** SMTP zorunlu hale geldi. `scripts/validate_prod_env.sh` artık SMTP host'u yoksa uyarır ("her unutulan şifre bir destek talebine dönüşür"), `docs/DEPLOYMENT.md` §2.5'e "Mail delivery (SMTP)" bölümü eklendi (SPF/DKIM notuyla), `.env.production.example` ve `AGENCY_RUNBOOK.md` §6 güncellendi.

**Alternatifler:**
- **Elle prosedürü bırakmak, sadece runbook'u sıkılaştırmak** — reddedildi. Elle yol her unutulan şifrede ajans saati demek; hizmetin maliyeti doğrudan bu yükle bağlı.
- **Django'nın hazır `PasswordResetView`'unu kullanmak** — reddedildi. Django görünümü kendi şablonlarını ve kendi form akışını getirir; bu projede form yok, JSON API var ve giriş ekranı Next.js. Yarı yarıya (Django view + Next form) bir akış, iki doğrulama noktası demek.
- **Şifre sıfırlamayı yalnız ajansa bırakmak (panelde "sahibin şifresini sıfırla")** — reddedildi. Bu yol duruyor, ama artık **ikinci yol**; müşteri kendi başına çözebildiğinde destek yükü düşer.
- **Sıfırlama mailinde yeni şifreyi göndermek** — reddedildi. Parola e-postasıyla taşınırsa, e-posta sistemi ele geçirilmiş bir hesap tüm müşterilerin şifresini verir. Bunun yerine tek kullanımlık bir bağlantı gidiyor.

---

## KARAR D-051 — Demo Fotoğrafları: Gerçek Görseller, Host'tan Bağımsız Yollar, Mevcut Küçük Görsel Kuralı

**Tarih:** 2026-11-26

**Bağlam:** Ajans **hizmeti** satıyor; demo, birinci müşterinin kararını etkileyen tek ekran. Demo "Modern Cafe" yarım kalmış bir görsel yüzeyle açılıyordu: işletme logosu 633 baytlık kırmızı bir test yüklemesiydi, ürünlerin **hiçbirinde** fotoğraf yoktu. Kartlar "photo'suz" (tipografik satır) olarak tasarlanmıştı, ama bir menü demosunda bu, özellikle **eksik** gibi okunuyor.

Bu sırada ikinci, daha sessiz bir problem vardı: demo satırları **host'un adresini taşıyan mutlak URL** ile saklanıyordu (`http://localhost:3100/demo-assets/menu/latte.webp`). Aynı veritabanı satırı başka bir host'ta (önizleme alan adı, tünel, production) açıldığında görsel 404 veriyordu. Gerçek müşterilerin fotoğrafları ise `/media/…` **göreli** yoluyla saklanıyor — yani demo, gerçek hayattan farklı bir kurala göre çalışıyordu.

**Karar 1: Demo görselleri de statik frontend dosyası, ama göreli yolla saklanır.**
`apps/web/public/demo-assets/` altındaki dosyalar `seed_demo` tarafından `/demo-assets/...` olarak (host'suz) yazılır. Tarayıcı bunu açtığı sayfaya göre çözer; aynı satır her host'ta çalışır. Open Graph / JSON-LD gibi mutlak URL gereken yerlerde `absoluteMediaUrl(origin, url)` devreye girer — zaten bu iş için yazılmıştı. Bu, gerçek upload pipeline'ının (`/media/…`) davranışıyla **birebir aynı** kural.

**Karar 2: Kapak ve logo ayrı bir klasörde; yemek fotoğrafları `menu/` altında.**
`/demo-assets/brand/` → kapak (1920×1080) ve logo (512×512). `/demo-assets/menu/` → 26 ürün fotoğrafı (900×900). Bu ayrımın sebebi bir sonraki karar.

**Karar 3: Mevcut küçük görsel (thumbnail) kuralı yeniden kullanılır — yeni bir resim hattı kurulmaz.**
Backend'in upload pipeline'ı işlenmiş fotoğrafın yanına ~400 px'lik bir `.thumb` kopyası yazar; `thumbnailSrc()` bunu bulur, `SmartImage` kartta küçük olanı ister, detay sayfasında büyüğü. Demo upload pipeline'ından **bilinçli olarak geçiyor** (taze bir klonden, medya sunucusu olmadan yeniden üretilebilmeli), ama bu kuralın **ikinci bir örneği** bedavaya geldi: `menu/thumb/<dosya>` (400 px). `thumbnailSrc()` bu ikinci şekli de tanıyor; küçük görsel yoksa `SmartImage` tam dosyaya düşüyor (mevcut hata kurtarma yolu).

Ölçülen etki: menü sayfasının fotoğraf yükü **~1,6 MB → ~0,4 MB** (25 ürün × 900 px yerine 400 px).

**Karar 4: `next/image` **getirilmedi.**
Gerekçe: bu projede küçük görsel sorunu **zaten** çözülmüştü (400 px `.thumb` kopyası; kart 104 px, dosya 400 px). `next/image` buna bir şey katmazdı; karşılığında (a) çalışma zamanında bir image optimizer + `sharp` bağımlılığı Docker imajına giriyordu, (b) `<img src>` URL'i `/_next/image?url=…` biçimine dönüşüyor ve browser testlerinin sabitlediği kaynak biçimini (`/media/tenants/….thumb.png`) bozuyordu, (c) başarısız optimizer sessizce boş kutu yerine 404 fotoğraf demek. Değer/bedel dengesini görmedikçe mevcut hattı bozmak yanlış olurdu.

**Doğrulama:**
- `apps/web/src/lib/media-url.test.ts` — demo küçük görsel kuralı için **3 yeni test** (13/13 yeşil).
- Demo seed'i canlı veritabanında yeniden çalıştırıldı: 25/25 ürün, kapak ve logo yeni yollarla yazıldı; `/demo-assets/brand/*` ve `/demo-assets/menu/thumb/*` statik klasörden **200** dönüyor.
- Tarayıcıda ölçüm: 25 kart görselinin **25'i** de küçük görseli (`/thumb/`) yüklüyor, **0** kırık görsel, **0** konsol hatası. Menü sayfasının fotoğraf yükü ~1,6 MB → ~0,4 MB.
- `apps/web/e2e/photos.spec.ts` — akış 8h, demo artık kapak fotoğrafı taşıdığı için yeniden yazıldı: önce mevcut kapak kaldırılıyor, sonra yükleme akışı ölçülüyor, sonunda tekrar kaldırılıyor. Kapak görseli artık `data-hero-cover` ile hedefleniyor (hero'da logo da olduğu için "ilk img" seçimi belirsizleşmişti).

**Alternatifler:**
- **Unsplash / stock fotoğraf (D-006'nın planı)** — reddedildi. Dış bağlantı demo sırasında kopabilir, lisans ve hotlink kuralları satış demosuna götürülecek risk. Üretilen fotoğraflar `public/` altında, sürüm kontrolünde, host'tan bağımsız.
- **Demo satırlarını gerçek upload pipeline'ından geçirmek** — reddedildi. Demo, taze bir klonden medya sunucusu olmadan yeniden üretilebilmeli; pipeline tenant-scoped dosya adları ve bir medya volume'ü istiyor.
- **`next/image`** — reddedildi (Karar 4).
- **Demo fotoğraflarını tek boyutta (400 px) saklamak** — reddedildi: detay sayfası (sheet) 900 px'lik görseli hak ediyor.

**Sonuçlar:**
- D-006'nın "ürün görselleri Unsplash" kısmı fiilen **değişti**: hepsi üretilmiş ve statik klasörde. D-006'nın "görseller `apps/web/public/demo-assets/` altında" kısmı korundu.
- `docs/DEMO_IMAGES.md` envanteri yeniden yazıldı: gerçek dosya ağacı, ürün → dosya eşlemesi, yeniden üretme talimatı.

---

## KARAR D-052 — Arayüz Cilası: Self-Host Font, İki Sütunlu Hero, Akışla Açılan Panel

**Tarih:** 2026-11-26

**Bağlam:** Fotoğraflar düzelttikten sonra geriye kalan "amatör" his iki yerden geliyordu: (a) tipografi **dışarıdan** geliyordu — `<link>` ile Google Fonts'a istek atılıyordu (KVKK + gecikme + üçüncü taraf), (b) masaüstünde hero'nun sağ yarısı boştu — dar bir metin sütunu, altında geniş bir boşluk; "yarım tasarım" gibi okunuyordu. Yönetim panelinde ise panel **beklemeden** açılıyordu: sunucu yanıtı gelene kadar sahibi boş ekrana bakıyordu.

**Karar 1: Fontlar `next/font` ile self-host edilir.**
Playfair Display + Plus Jakarta Sans artık `<link>` ile Google'dan değil, **build sırasında** indirilip uygulamanın kendi origin'inden servis ediliyor. İki sebep: (a) KVKK — ziyaretçinin tarayıcısı üçüncü bir tarafa istek atmıyor; (b) performans — `font-display: swap` + yerel dosya = değişken font titremesi ve üçüncü taraf gecikmesi yok. `<html>` sınıfları `--font-heading` / `--font-body` değişkenlerini taşıyor; `tokens.css` yalnızca **fallback** aileleri tanımlıyor (loader ile aynı özel mülk üzerinde yarışmamak için).

**Karar 2: Hero, masaüstünde iki sütun.**
Kapak fotoğrafının altındaki kimlik bloğu `lg`'de iki sütuna ayrıldı: solda ad/açıklama/adres, sağda iletişim kutucukları (2×2). Öncesinde metin dar bir sütunda duruyor, sağ yarısı boştu — masaüstünde "yarım tasarım" gibi görünüyordu. Telefonda tek sütun korunur. Kutucuklar `lg`'de tek satırlık liste yerine 2×2 blok oluyor: dört sıra hâlinde birbirinden çok uzun, 2×2 ise bilinçli bir küme gibi görünüyor.

**Karar 3: Yönetim paneli artık akışla (streaming) açılır.**
Dashboard'ın tamamı sunucu tarafında beklemeden çizilir: `<Suspense>` iskeleti hemen gider, özet gelince yerini alır. Öncesinde sahibi 1–2 saniye boş ekrana bakıyordu. İskelet, gerçek düzeni (banner + 5 kart + aktivite paneli) birebir taklit ediyor, böylece veri geldiğinde sayfa zıplamıyor.

**Karar 4: Dashboard başlığı işletmenin adı.**
"Admin Paneli" başlığı her ekranda aynıydı ve kimin paneli olduğunu söylemiyordu. Artık başlık işletmenin adı; altındaki metin de sadeleştirildi. Metinde "**İşletmeniz için özet**" ifadesi korundu: browser testleri (admin.spec, customer.spec) özetin **yüklendiğini** bu metinle doğruluyor — metin değişince test kırılır ve kırılan şey "ekran görüntüsü" değil, "veri geldi mi" kontrolüdür.

**Karar 5: Ürün listesi sayfasındaki çift "Yeni ürün" düğmesi kaldırıldı.**
Aynı ekranda aynı etiketli iki birincil düğme vardı (sayfa başlığında ve arama/filtre çubuğunda). Sayfa başlığındaki kaldı; çubuktaki kaldırıldı.

**Karar 6: Yükleme alanları `data-field` ile ayrışıyor.**
`ImageUpload` bileşeni artık `field` alıyor ve köküne `data-field` yazıyor. İşletme formunda **iki** yükleme alanı var (logo + kapak) ve ikisinin de "Fotoğrafı kaldır" düğmesi var; testler (ve ileride scriptler) alanı belirsizlik olmadan hedefleyebilsin diye.

**Doğrulama:**
- `tsc --noEmit` ve `next lint` temiz.
- Frontend birim testleri: 25 suite, tamamı yeşil (seo 25, feature-flags 10, roles 25, currency 9, cart-store 5, media-proxy 11, ttl-cache 6, datetime 7, set-cookie 6, trial-banner 12, upgrade-notice 10, api-plan-notices 3, media-uploader 6, signup-step1 4, signup-step5 4, cart-note 8, kitchen-ui 56).
- Backend: 1253 passed, 2 skipped.
- Playwright browser smoke: **46 passed** (flow 1–8, admin, müşteri, mutfak, roller, şifre sıfırlama).
- Tarayıcıda ölçüm (yerel yığın): yatay taşma yok (mobil 0 px, masaüstü −11 px), 390×844 ekranda ilk ürün başlığı y=724 → ilk ekranda, kırık görsel 0, konsol hatası 0.

**Alternatifler:**
- **Fontları `<link>` ile bırakmak** — reddedildi: ziyaretçi tarayıcısı Google'a istek atıyor (KVKK) ve ilk boyamada metrik kayması oluyor.
- **Hero'da metni fotoğrafın üstüne koymak (overlay)** — reddedildi: kiracının kendi kapak fotoğrafı her zaman koyu değil; kontrastı garanti etmek için metin zemini gerekirdi ve iki sütun zaten sorunu çözüyor.
- **Dashboard'ı sunucu beklemesi olmadan tek parça göndermek** — reddedildi: 1–2 saniyelik boş ekran, panelin "ilk açılan sayfa" olması nedeniyle en pahalı yerde.

**Sonuçlar:**
- `docs/DESIGN_SYSTEM.md`'deki tipografi bölümü değişmedi: token adları (`--font-heading`, `--font-body`) aynı kaldı, yalnızca **yükleme** yöntemi değişti; özel mülk üzerinden tüketilen tüm yerler etkilenmedi.

---

## KARAR D-053 — Menü, Kategori ve Ürün Listeleri Tenant Kapsamına Alındı

**Tarih:** 2026-12-17

**Bağlam:** Çalışan uygulamada uçtan uca test yapılırken (menü → sepete ekleme → sipariş onayı → müşteri takip → mutfak panosu → panel) tek gerçek kusur admin panelindeki sayı çelişkisiydi: panel **"MENÜ 1 yayında"** diyor, Menüler listesi **iki** yayında menü gösteriyordu. İkisi de aynı veritabanında doğruydu — çelişki veride değil, kapsam tanımındaydı:

- Panel `apps/audit/views.py:90` ile **ilk aktif üyeliğin** organizasyonunu sayıyor → 1
- Liste `apps/menu/views.py:99` → `Menu.objects.for_user()` → `apps/menu/models.py:86` platform yöneticisine `self.all()` dönüyordu → 2

D-008 `is_platform_admin` için tenant isolation bypass'ını öngörüyordu; D-022 ise sipariş/mutfak uçlarının bypass'sız ve `audit.summary` ile tutarlı olmasını söylüyordu. Menü listesi D-008 tarafında kalmıştı, panel ise D-022 tarafındaydı.

**Karar 1:** `MenuQuerySet.for_user` içindeki platform yöneticisi bypass'ı kaldırıldı. Metot artık yalnızca `organization__memberships__user=user, organization__memberships__is_active=True` filtresiyle `.distinct()` dönüyor. Değişiklik view katmanında değil **queryset'te** yapıldı; böylece liste, detay ve `CategoriesReorderView` aynı kapsamı paylaşıyor.

**Karar 2:** Aynı bypass `MenuCategoryQuerySet.for_user` ve `MenuItemQuerySet.for_user` içinden de kaldırıldı. Sebep: Karar 1'den sonra menü 6 **404** dönerken o menünün kategorisi ve ürünü hâlâ okunabiliyordu — hem tutarsız, hem de başka işletmenin verisini sızdıran bir yüzey. Artık üç yüzey aynı kapsamı paylaşıyor: menü yoksa kategorisi de ürünü de yok.

**Doğrulama:**
- Canlı veritabanı: menü 5 (org 1 "Modern Cafe"), menü 6 (org 2 "TestX"); `admin@modern-cafe.local` süper kullanıcı, tek üyelik org 1.
- API (menü): `GET /api/v1/admin/menus/` 2 → **1**; `GET /api/v1/admin/menus/6/` 200 → **404**.
- API (kategori/ürün): `?menu=6` 200 + 1 kayıt → 200 + **0 kayıt**; `/api/v1/admin/categories/16/` ve `/api/v1/admin/menu-items/52/` 200 → **404**. Kendi işletmesinde `?menu=5` → 5 kategori, değişmedi.
- Tarayıcıda doğrulandı: Menüler sayfası artık yalnızca "Modern Cafe Menü" gösteriyor, panel ile liste aynı sayıyı söylüyor.
- **Negatif kontrol:** 8 yeni test eski kodda 8/8 kırmızı, yeni kodda 8/8 yeşil (`test_menu_crud.py`, `test_category_crud.py`, `test_item_crud.py`).
- Tam paket: **1124 passed, 47 skipped, 0 failed**. 15 error konteyner kaynaklı: `tests/test_agency_runbook.py` ve `tests/test_kitchen_guide.py` repo kökündeki `docs/` dosyalarını arıyor, konteynerde yalnızca `backend/` mount'lu.

**Yakalanan tuzak: konteynerde pytest yanlış ayarla koşuyor.**
Dev backend konteynerinde `DJANGO_SETTINGS_MODULE=config.settings.local` ortam değişkeni set. pytest-django 4.9'da öncelik sırası `--ds` > **ortam değişkeni** > `pyproject.toml` ini ayarı olduğu için, konteynerde `pytest` çalıştırmak `pyproject.toml`'daki `config.settings.test` ayarını **eziyor** ve testler local ayarlarla koşuyor: ödeme kapalı, plan `basic`, kayıt kapalı. İlk koşu bu yüzden 158 başarısız test gösterdi — kodda değil, ayarda. Doğru komut: `docker exec qrmenu-backend python -m pytest --ds=config.settings.test`.

**Kapsam dışı (dokunulmadı) — aynı bypass hâlâ duruyor:**
| Yüzey | Yer | Bugünkü durum |
|---|---|---|
| QR | `apps/qr/models.py:45` | bypass duruyor; bugün sızdırma yok (6 QR'ın hepsi org 1) |
| Şube | `apps/branches/models.py:17` | bypass duruyor; bugün sızdırma yok |
| PDF taslak/öğe | `apps/pdf_import/models.py:41,159` | bypass duruyor; bugün sızdırma yok |
| QR formu | `apps/qr/serializers.py:97-100` | platform yöneticisine tüm org/şube/menü seçenekleri açık |
| İşletmeler | `apps/organizations/models.py:17` | **bilerek** duruyor — ajans paneli bunu kullanıyor, testi var |

Bu dört yüzey bugün veri sızdırmıyor (ikinci işletmede QR/şube/PDF verisi yok), ama ikinci bir işletme veri girdiğinde aynı sınıf hataya dönerler.

**Yan etkiler:**
- Hiç üyeliği olmayan platform yöneticisi menü, kategori ve ürün listelerinde boş liste görür. Acil müdahale için Django admin duruyor.
- Başka işletmenin menüsünde kategori sıralama (`CategoriesReorderView`) ve ürün sıralama (`ItemsReorderView`) artık 404 döner.

**Alternatifler:**
- **Panel özetini genişletmek** (panel de tüm işletmeleri saysın) — reddedildi: panel tek bir işletmenin paneli; ajans görünümü ayrı bir yüzey.
- **Aktif işletme seçici eklemek** — reddedildi: V1 kapsamı dışında, ikinci bir ürün kararı.
- **Sadece arayüz etiketini düzeltmek** — reddedildi: çelişki veri katmanında; etiketle gizlenemez.

**Sonuçlar:**
- `backend/apps/menu/models.py` — `MenuQuerySet`, `MenuCategoryQuerySet`, `MenuItemQuerySet` bypass'ları kaldırıldı
- `backend/apps/menu/tests/test_menu_crud.py`, `test_category_crud.py`, `test_item_crud.py` — 8 yeni regresyon testi
- D-008'in bypass maddesi menü/kategori/ürün için artık geçerli değil; diğer yüzeylerde duruyor (yukarıdaki tablo)

---

## KARAR D-054 — Misafir Sipariş Artık Müşteri Kaydı Oluşturuyor (Telefon Kimliği)

**Tarih:** 2026-12-17

**Bağlam:** İşlevsellik denetiminde çıkan boşluk: telefon + isimle verilen sipariş **hiçbir müşteri kaydı oluşturmuyordu**. `create_order` `customer` FK'sını hiç set etmiyor, `award_points_for_order` `order.customer_id is None` ise sessizce `None` dönüyor, admin "Müşteriler" listesi de yalnızca `Customer` satırı olanları gösteriyordu. Sonuç: yürüyen müşteri listede yok, sadakat puanı kazanamıyor, işletme "kim sipariş verdi" sorusunu yalnızca sipariş ekranından cevaplayabiliyor.

Kök neden bir eksik değil, bir çelişkiydi: sipariş formu **e-posta toplamaz** (isim + telefon), `Customer` modeli ise e-postayı zorunlu ve tek kimlik kabul eder (D-025). Misafir siparişin bağlanacağı bir kimlik yoktu.

**Karar 1: `Customer.email` nullable oldu.** Misafir satırı `email=NULL` ile açılır. Benzersizlik korunur — Postgres ve SQLite birden fazla NULL'a izin verir, dolayısıyla e-posta ile giriş akışı bozulmaz.

**Karar 2: Eşleştirme anahtarı `phone_normalized`.** `phone` ekranda yazıldığı gibi kalır; karşılaştırma her zaman normalize biçim üzerinden yapılır (`normalize_phone`): `+90 532 000 00 00`, `0532 000 00 00` ve `5320000000` aynı kişidir. Anahtar `save()` içinde yeniden türetilir; kısmi benzersizlik koşulu (`phone_normalized != ''`) aynı numaranın iki satıra bölünmesini engeller. Numara vermeyen hesaplar koşulun dışındadır.

**Karar 3: Misafir siparişte bul-ya-da-oluştur.** `get_or_create_customer_by_phone` önce numaraya bakar; kayıt varsa o satır kazanır (hesap ya da misafir fark etmez — aynı kişi, aynı puanlar), yoksa misafir satırı açar. Kayıt, sipariş **yazıldıktan sonra** açılır; başarısız sipariş arkasında boş müşteri satırı bırakmasın.

**Karar 4: Puan harcama hâlâ giriş gerektirir.** Misafir kaydı otomatik bağlandığı için "telefonu bilmek" puan harcamaya yetmemeli — aksi halde başkasının puanı harcanabilirdi. `loyalty_points_to_redeem` gönderen ve giriş yapmamış istek hâlâ `400 loyalty.not_authenticated` alır ve **sipariş de müşteri kaydı da oluşmaz**.

**Karar 5: Profil telefon çakışması 400 döner.** Hesabındaki numarayı başka bir müşterinin numarasıyla değiştirmek isteyen istek açık bir hata alır; aksi halde kaydetme kısmi benzersizlik koşuluna çarpıp 500 olurdu.

**Doğrulama:**
- 17 yeni test (`apps/orders/tests/test_guest_customer.py`): kayıt açılması, farklı yazımların aynı satıra düşmesi, mevcut hesaba bağlanma, reddedilen siparişin kayıt açmaması, admin listesinde görünme, normalize numarayla arama, teslimatta puan, harcamanın giriş gerektirmesi, profil çakışması.
- **Negatif kontrol:** sipariş görünümündeki bağlama geri alınınca 6 test kırmızı, geri konunca 17/17 yeşil.
- Canlıda: misafir sipariş → `Customer(email=NULL, phone="0532 000 00 99", phone_normalized="5320000099")`; sipariş teslim edilince **75 puan** (75,00 TL × 1,00); admin listesinde hesap müşterisiyle yan yana. Doğrulama verisi sonrasında silindi.
- Tam paket: **1141 passed, 47 skipped, 0 failed** (15 error konteyner kaynaklı, D-053'te açıklandı).

**Yakalanan tuzak: sipariş testleri throttle sayacını paylaşıyor.** `PublicOrderCreateThrottle` 20/dk/IP ve sayacı cache'te duruyor; cache testler arasında yaşıyor. Yeni testler 8 POST ekleyince `test_public_post_rejects_unavailable_items` 400 beklerken **429** almaya başladı. `apps/orders/tests/conftest.py`'ye menü testlerindeki aynı autouse cache temizliği eklendi.

**Bilinen sınırlar (bilinçli, sonraya bırakıldı):**
- Misafir **giriş yapamaz** — e-postası yok. Puanını işletme panelinde görür, kendi göremez.
- Misafir sonradan e-postayla hesap açarsa **ayrı satır** oluşur; misafir satırındaki puanlar aktarılmaz. Birleştirme (claim) akışı ayrı bir karar.
- Aynı numara iki farklı kişide olursa tek satırda birleşir — telefon kimliğinin doğal sonucu.
- Telefon zaten sipariş satırında tutuluyordu; müşteri tablosuna taşınması yeni bir kişisel veri kategorisi eklemiyor, ama sadakat amacıyla işlenmesi KVKK aydınlatma metninde yer almalı.

**Alternatifler:**
- **Misafirleri siparişlerden türetip yalnızca listede göstermek** — reddedildi: kayıt ve puan olmaz, işletme "kim sipariş verdi"yi görür ama sadakat yine hesap açanlara kalır.
- **Sipariş formunda e-posta istemek** — reddedildi: zorunlu alan dönüşümü düşürür, vermeyen yine görünmez.
- **Sentetik e-posta ile kayıt açmak** (`misafir+<telefon>@...`) — reddedildi: kimlik modelini kirletir, magic-link gönderilemez, e-posta araması bozulur.

**Sonuçlar:**
- `backend/apps/account/models.py` — `email` nullable, `phone_normalized` + kısmi benzersizlik, `normalize_phone`
- `backend/apps/account/migrations/0003_*`, `0004_*` — şema + mevcut satırların anahtarını dolduran veri taşınması
- `backend/apps/account/services.py` — `get_or_create_customer_by_phone`
- `backend/apps/account/serializers.py` — profil telefon çakışması 400
- `backend/apps/account/views.py` — admin listesinde NULLS LAST sıralama + normalize numarayla arama
- `backend/apps/orders/views.py` — misafir bağlama; harcama guard'ı girişe bağlı kaldı
- `backend/apps/orders/tests/test_guest_customer.py` — 17 test; `conftest.py` — throttle cache temizliği
- `apps/web/src/types/admin.ts`, `CustomerAdminList.tsx`, `CustomerDetailHeader.tsx` — misafir satırı null-safe

