| D-029 | 2026-09-29 | Public Feature Flag Reader + Plan-Aware UI Pattern (Sprint B3 follow-up — /api/v1/public/settings/<slug>/ endpoint strict allow-list + FeatureFlagProvider React context + useFeatureFlag hook + hasFeature pure helper + UpgradeBanner sticky/inline component + CartFab/HeaderCartIcon/AccountHeaderChip/LoyaltyBadge/CheckoutForm plan-aware conditional render + payments_enabled cash-only UX fallback + 60s Next.js revalidate cache + dark mode + reduced-motion + feature-flags-helpers.ts Node test compat) | aktif |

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
| D-029 | 2026-09-29 | Public Feature Flag Reader + Plan-Aware UI Pattern (Sprint B3 follow-up — /api/v1/public/settings/<slug>/ strict allow-list + FeatureFlagProvider context + useFeatureFlag hook + hasFeature pure helper + UpgradeBanner sticky/inline + CartFab/AccountHeaderChip/LoyaltyBadge/CheckoutForm plan-aware conditional render + payments_enabled cash-only UX + 60s Next.js revalidate cache + dark mode + reduced-motion) | aktif |


---

## KARAR D-029 — Public Feature Flag Reader + Plan-Aware UI Pattern (Sprint B3 follow-up)

**Karar:**
- **Backend public settings endpoint:** `GET /api/v1/public/settings/<slug>/` — tenant-safe strict allow-list (slug, name, active_plan, features: {8 flags}). `billing_notes`, `id`, `updated_at` ASLA leak etmez. `is_active=False` → 404 (enumeration safe). 60/min/IP throttle scope `public_settings`.
- **Service signature:** `apps.billing.services.get_public_settings(organization) → dict`. `services.has_feature()` ile AYNI source of truth — D-028 single source of truth.
- **Frontend types:** `apps/web/src/types/public.ts` — `PlanTier` (`'basic'|'pro'|'orders'|'ops'`), `FeatureName` (8 flag union), `PublicSettings`, `PublicEnvelope<T>`. `PlanTier` admin `Plan`'ın public-facing alias'ı.
- **Frontend api wrapper:** `apps/web/src/lib/api-public.ts` — `fetchPublicSettings(slug, opts)` with `{internal: true, next: {revalidate: 60}}` (Docker network short-circuit + 60s ISR cache). `fetchPublicSettingsWithRetry()` 429 exponential backoff.
- **FeatureFlagProvider pattern:** `apps/web/src/lib/feature-flags.tsx`:
  - `<FeatureFlagProvider settings={...}>` wraps children, exposes context
  - `useFeatureFlag(feature: FeatureName): boolean` — provider dışında throw (debug-friendly)
  - `useFeatureFlags(): PublicSettings | null` — read full settings
  - `hasFeature(settings, feature): boolean` — pure helper (server component'ler + test'ler)
- **`feature-flags-helpers.ts` split:** Node test runner `--experimental-strip-types` JSX desteklemiyor. Pure helper `.ts`'e taşındı, `feature-flags.tsx` re-export ediyor. Sprint 12 refactor fırsatı.
- **Server component fetch:** `/m/[businessSlug]/page.tsx` → `fetchPublicSettings(slug, {internal: true, next: {revalidate: 60}}).catch(() => null)` + null fallback. Sprint 8B/10B pattern reuse.
- **Plan-aware conditional render (5 client component updated):**
  - `AccountHeaderChip` — `customer_accounts_enabled` false → Hesabım + Giriş Yap null; `loyalty_enabled` false → LoyaltyBadge null
  - `HeaderCartIcon` — `cart_enabled` false → null
  - `ItemCard` — `cart_enabled` false → "Sepete ekle" / qty selector null (chevron tetap)
  - `CartDrawer` — `orders_enabled` false → "Sipariş Ver" → "Sipariş verme pakete dahil değil" statü mesajı
  - `CheckoutForm` — `payments_enabled` false → UpgradeBanner inline + "Kapıda nakit ödeme" onay checkbox + submit disabled + hata mesajı
- **`<UpgradeBanner>` component** (`apps/web/src/components/billing/UpgradeBanner.tsx`):
  - İki varyant: `sticky` (default) + `inline` (modal/card içinde)
  - Sticky: `sticky top-0 z-40`, amber tint, Sparkles + TrendingUp ikonları, "Yükselt →" CTA `/admin/billing`
  - Inline: Sprint 12A `<Card variant="outline">` + `<IconButton>` primitive
  - Hide rule: `hasFeature(settings, feature)` true ise `null` döner
  - Dark mode + reduced-motion respect
- **Cash-only UX kararı:** `payments_enabled=false` → warning-only YETERLİ değil. Kullanıcı yanlışlıkla Stripe/iyzico butonuna basıp hata alabilir. Çözüm: butonlar gizli + nakit onay checkbox zorunlu + submit disabled. Kullanıcı bilinçli tercih yapar.
- **`revalidate: 60` cache strategy:** PlanSettings değişikliği en geç 60 saniye içinde public menüye yansır. Demo'da hard reload veya Next.js dev HMR ile anında. V2 SaaS feature: webhook-driven `revalidateTag('public_settings:<slug>')`.
- **LocaleSelector sticky banner overlap (V1 trade-off):** BASIC'te UpgradeBanner `z-40` + Header `z-30` → banner header'ın üstünde. Geriye logo + name + LocaleSelector. V1 demo için kabul edilebilir, V2 follow-up (banner dismiss butonu).
- **Sprint B1 endpoint guards (D-028) hâlâ geçerli:** Backend `require_feature('payments_enabled')` CheckoutForm'dan önce 403 döner. Frontend conditional render UX'i kolaylaştırır ama ASLA security guard değildir.
- **Sprint B1 + B2 + B3 reuse:** D-022 (tenant isolation), D-024 (Sprint A fix), D-025 (LoyaltySettings OneToOne pattern), D-026 (payments_enabled guard), D-027 (UI primitives), D-028 (PlanSettings backend source of truth).
- **Out-of-scope (V2 SaaS):** Webhook-driven cache invalidation, dismissable banner, banner A/B test, feature flag analytics, multi-region pricing banner, currency-specific CTA copy.

**Tarih:** 2026-09-29

**Bağlam:** Sprint B1 backend (D-028) tamamlandıktan sonra public menü tarafında tenant-aware UX için frontend feature reader gerekiyordu. "Önce sade ve sağlam QR Menü Basic/Pro satılabilir hale gelsin; sipariş, mutfak, sadakat, ödeme upsell olarak konumlansın" felsefesi gereği cart/loyalty/account/payment özellikleri olmayan tenantlar için UI gizlemeli + upsell CTA görünür olmalı. Sprint A + Sprint B1 + Sprint B2 ardından Faz 3.2 + Faz 2.2 public tarafı.

**Alternatifler:**
- **Server component fetch vs Client-side fetch:** Server component + ISR SEO-safe + cache. Client-side real-time ama ek HTTP request + bundle. Server + revalidate tercih
- **React Context (Provider) vs prop drilling:** 5+ client component feature flag → context kaçınılmaz
- **Pure helper `.ts` vs `.tsx`:** Node test compat için split + re-export
- **UpgradeBanner sticky vs modal:** Sticky etki yüksek, modal V2 option. V1 sticky
- **`hasFeature` provider dışında throw vs silent false:** Throw = debug kolaylığı
- **Cash-only checkbox zorunlu vs warning only:** Checkbox zorunlu kullanıcı bilinçli tercih yapar
- **`revalidate: 60` vs no-cache vs webhook:** No-cache latency + DB load. Webhook real-time ama backend complexity. 60s balance
- **`PublicSettingsError` typed class vs Error:** Typed catch UI override (404 vs 429 vs 5xx)

**Seçim gerekçesi:**
- **Server component + ISR revalidate 60:** Sprint 8B/10B pattern reuse, SSR/SEO-safe
- **Provider + hook + pure helper 3 katman:** Separation of concerns temiz
- **5 client component minimal diff ile plan-aware:** Server page tek fetch + provider wrap
- **UpgradeBanner sticky (default) + inline (modal):** V1 demo sticky etki yüksek
- **`feature-flags-helpers.ts` split:** Node test compat pragmatic çözüm
- **Cash-only checkbox zorunlu:** Backend 403 fallback zaten var (D-028 guard)
- **`hasFeature` provider dışında throw:** Bug surface anında görünür
- **Strict allow-list public response:** billing_notes ASLA public'e leak etmez

**Sonuçlar:**
- **Backend (3 commit):** `get_public_settings` service + `PublicSettingsView` + `urls_public.py` mount + `public_settings: "60/min"` throttle + 9 yeşil test (unknown slug 404, inactive 404, OPS full-true, BASIC all-false, manual override, internal field leak, throttle scope, 4 plan tier renderability, service unit). Test sayısı: 429 → **438 yeşil** (+9). 18 payment spec gap unchanged.
- **Frontend B3a (4 commit):** `types/public.ts` (83 satır) + `lib/api-public.ts` (215 satır) + `lib/feature-flags.tsx` (167 satır) + empty verify.
- **Frontend B3b (6 commit):** MenuViewClient FeatureFlagProvider wrap + sticky header + page server fetch + AccountHeaderChip/HeaderCartIcon/ItemCard/CartDrawer/CheckoutForm plan-aware gates + UpgradeBanner gerçek component (190 satır) + feature-flags-helpers.ts split + feature-flags.test.ts (10 case) + package.json test:feature-flags script + placeholder export cleanup.
- **Commit toplam Sprint B:** 25 commit (B1: 7, B2: 8, B3 backend: 3, B3a: 4, B3b: 6)
- **Demo test:** Modern Cafe BASIC geçişi → CartFab/HeaderCartIcon/AccountHeaderChip/LoyaltyBadge/CheckoutForm tüm gate'lerde null/conditional. UpgradeBanner sticky top. OPS geri dönüş → hepsi restore.

**Notlar:**
- Sprint B3 backend root session tarafından yazıldı (worker auth-expire oldu — 5. kez). Frontend B3a + B3b parçalı worker scope (4-5 + 5-6 commit) ile başarılı
- `revalidate: 60` cache stratejisi Sprint 8B/10B uyumlu. Sprint C'de webhook-driven invalidation eklenebilir
- `feature-flags-helpers.ts` Sprint 12 refactor fırsatı: pure helpers `.ts`'e standardize
- Cash-only UX kararı Sprint C onboarding wizard'da "Sipariş yöntemi" step'inde de kullanılabilir
- Pre-existing 18 payment test failures Sprint 11B scope, dokunulmadı
- `backend/apps/payment/migrations/__init__.py` untracked — Django 5.x için gerekli değil
- Worker auth-expire parçalı scope stratejisi Sprint C (büyük onboarding wizard) için önceden planlanmalı
- D-028 ile yüksek cohesion: aynı `has_feature()` source of truth hem backend hem frontend
- Sprint B raporu: `docs/SPRINT_B_REPORT.md` (B1+B2+B3 birleşik final, 15 KB)

# D-035 — Velouté Hospitality Suite Design Integration (Sprint G/H)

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
  1. `feat(frontend): Velouté Hospitality Suite design tokens (D-035)` — 7 dosya (tokens.css + PremiumHero + MenuViewClient + ItemCard + CategoryNav + layout.tsx + DECISONS.md)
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


# D-036 — Mobile-First Responsive Pattern (Sprint I)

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

# D-037 — Signup Akışının Uçtan Uca Çalışır Hale Getirilmesi (CSRF + Idempotency + Locale Kalıcılığı)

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

# D-038 — GitHub Actions CI: `scripts/release_gate.sh` Her Push'ta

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

# D-039 — Kullanım Limitlerinin Tamamlanması + 402 "Yükselt" Banner'ı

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

# D-040 — CI'nin İlk Koşusunun Bulduğu Yarış: Signup Submit'i Sessizce Düşüyordu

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

# D-041 — CI'nin İkinci Koşusunun Bulduğu Kırık Bağımlılık: `json-logging` Hiç Kurulmamış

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

# D-042 — Frontend Testleri Node 20'de Çalışmıyordu (CI'ın Üçüncü Koşusunun Bulduğu)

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

# D-043 — "Hesabınız Hazır" Ekranı Menü Yazılmadan Önce Görünüyordu (CI'ın Dördüncü Koşusunun Bulduğu)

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

# D-044 — Node 20 EOL'ya Girdi: Prod Runtime'ı Node 24'e Yükseltildi (Dockerfile + CI + Actions v7)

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

# D-045 — Next.js 14.2.18, Bilinen Güvenlik Açıklarından Etkileniyordu (14.2.35)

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

# D-046 — BASIC Planda Mutfak/Sipariş Ekranları Açılıyordu (`orders_enabled` Koruması)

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

# D-047 — Ortak Yükseltme Bildirimi: 402 ve 403 Artık Aynı Yerde, Aynı Dille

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

# D-048 — Dev Frontend Konteyneri Crash-Loop Yapıyordu: İmaj Bozuk Değil, Writable Layer Silinmişti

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

# D-049 — Yedekleme: Veritabanı ve Medya Birlikte, Doğrulanarak, Geri Yüklenebilir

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

# D-050 — Şifre Sıfırlama: Müşteri Kendisi E-Postayla Sıfırlar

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

# D-051 — Demo Fotoğrafları: Gerçek Görseller, Host'tan Bağımsız Yollar, Mevcut Küçük Görsel Kuralı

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

# D-052 — Arayüz Cilası: Self-Host Font, İki Sütunlu Hero, Akışla Açılan Panel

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

