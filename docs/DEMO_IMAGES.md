# DEMO_IMAGES — Modern Cafe Demo Görseller Envanteri

**Tarih:** 2026-11-26 (güncellendi)
**Karar:** D-051 (güncel) — hepsi üretilmiş görsel, statik klasörde, host'tan bağımsız yol
**Önceki sürüm:** D-006 (2026-09-26) — "logo + kapak AI, ürün görselleri Unsplash URL" **planı**.
Bu plan uygulanmadı: Unsplash yerine **tüm ürün fotoğrafları da üretildi** ve statik klasöre kondu.
Gerekçe: dış bağlantı demo sırasında kopabilir, lisans/hotlink kuralları satış demosuna götürülecek
risktir ve taze bir klondan yeniden üretilebilirlik bozulur.

## Nerede duruyor

```
apps/web/public/demo-assets/
├── brand/
│   ├── cover-cafe.webp      1920×1080  işletme kapak fotoğrafı
│   └── logo.webp             512×512   işletme logosu (düz mark)
├── menu/                    900×900    ürün fotoğrafları (26 adet)
│   └── thumb/               400×400    küçük görseller (kart için)
├── favicon.ico
├── modern-cafe-logo.webp             uygulama logoları (admin, e-posta)
└── og-image.jpg                       link önizleme görseli
```

`menu/` klasöründe **her dosyanın** `thumb/` altında 400 px'lik bir karşılığı vardır. Bu, gerçek
müşterilerin upload pipeline'ının yazdığı `.thumb` kopyasının **demo karşılığıdır**: ürün kartı
(104 px) küçüğü, ürün detay sayfası büyüğü yükler. Kural `apps/web/src/lib/media-url.ts` içindeki
`thumbnailSrc()` ile eşleşir; küçük görsel bulunamazsa kart tam dosyaya düşer.

## Veritabanına nasıl yazılır

`backend/apps/core/management/commands/seed_demo.py` içindeki `DEMO_PHOTOS` sözlüğü ürün adını
dosya adına bağlar. Yazılan değer **göreli yoldur** (`/demo-assets/menu/latte.webp`), host'suz:
tarayıcı bunu açtığı sayfaya göre çözer, aynı veritabanı satırı her host'ta çalışır. Kapak ve logo
`/demo-assets/brand/` altındadır.

**Mutlak URL yazmayın.** Satırda `http://localhost:3100/...` gibi bir adres varsa demo, başka bir
host'ta (önizleme alan adı, tünel, production) 404 veren fotoğraflara dönüşür. `PUBLIC_BASE_URL`
bu yüzden demo seed'inde **kullanılmaz**; yalnızca QR kodlarının basıldığı production ayarında
anlamlıdır.

## Ürün → dosya eşlemesi

| Ürün (TR) | Dosya |
|---|---|
| Türk Kahvesi | `turk-kahvesi.webp` |
| Espresso | `espresso.webp` |
| Latte | `latte.webp` |
| Cappuccino | `cappuccino.webp` |
| Americano | `americano.webp` |
| Iced Latte | `iced-latte.webp` |
| Cold Brew | `cold-brew.webp` |
| Frappé | `frappe.webp` |
| Limonata | `limonata.webp` |
| Berry Smoothie | `berry-smoothie.webp` |
| Tiramisu | `tiramisu.webp` |
| Cheesecake | `cheesecake.webp` |
| Brownie | `brownie.webp` |
| San Sebastian Cheesecake | `san-sebastian.webp` |
| Macaron (4'lü) | `macaron.webp` |
| Serpme Kahvaltı (2 Kişilik) | `serpme-kahvalti.webp` |
| Menemen | `menemen.webp` |
| Avokado Tost | `avokado-tost.webp` |
| Pankek | `pankek.webp` |
| Granola Bowl | `granola-bowl.webp` |
| Club Sandwich | `club-sandwich.webp` |
| Tuna Sandwich | `tuna-sandwich.webp` |
| Veggie Sandwich | `veggie-sandwich.webp` |
| Chicken Panini | `chicken-panini.webp` |
| BLT | `blt.webp` |
| (Croissant — vitrin) | `croissant.webp` |

## Görseli yeniden üretmek / yeniden boyutlandırmak

Görseller WEBP'tir. Küçük görseller `cwebp` ile üretildi:

```bash
cd apps/web/public/demo-assets/menu
cwebp -quiet -resize 400 0 -q 80 latte.webp -o thumb/latte.webp
```

Sıralama/ton tutarlılığı için üretim istemi (image generation): sıcak, doğal ışık, koyu yeşil ve
krem palet (Velouté), 1:1 kadraj, üstten hafif açı, tek obje, boş arka plan.

## Marka kimliği

- **İsim:** Modern Cafe · **Slug:** `modern-cafe`
- **Konsept:** Modern kahveci, minimalist, sıcak atmosfer, İstanbul
- **Renk paleti (uygulama token'ları, `apps/web/src/styles/tokens.css`):**
  - Primary `#1F3D2B` (koyu zeytin) · Secondary `#D4A574` (krem kahve) · Accent `#E07856` (terracotta)
  - Background `#FAF8F5` (linen) · Text koyu
- **Font:** Playfair Display (başlık) + Plus Jakarta Sans (metin) — `next/font` ile self-host

## Bu envanterin yerini alan eski "fallback zinciri"

Eski doküman şu zinciri tarif ediyordu:

```
1. apps/web/public/demo-assets/{slug}.webp
2. https://images.unsplash.com/photo-{id}...
3. /api/v1/placeholder?label=...&color=...
```

1. ve 2. adım **kaldırıldı**. Demo satırları artık doğrudan statik dosyayı gösterir; dosya yoksa
`SmartImage` sessizce ikame kutu çizer (kırmızı kutu değil). Yeni bir ürün eklerken görsel vermek
isteğe bağlıdır — fotoğrafsız ürün de temiz bir tipografik satır olarak çalışır.
