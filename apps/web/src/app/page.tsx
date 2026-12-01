import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  ChefHat,
  QrCode,
  UtensilsCrossed,
} from "lucide-react";

import { buttonStyles } from "@/components/ui/Button";

export const dynamic = "force-dynamic";

const HIGHLIGHTS = [
  {
    title: "Hızlı QR Menü & Çoklu Dil",
    description:
      "TR/EN menü, alerjen ve mevzuat bilgileri ile anında fiyat güncellemesi.",
    icon: QrCode,
  },
  {
    title: "Masa Siparişi & Sepet",
    description:
      "Müşteriler telefondan ürün notu ekleyerek sipariş verir, adisyon anında düşer.",
    icon: UtensilsCrossed,
  },
  {
    title: "Canlı Mutfak Panosu",
    description:
      "Yüksek kontrastlı koyu mutfak ekranı, sesli bildirim ve tek dokunuş durum takibi.",
    icon: ChefHat,
  },
];

/**
 * Root landing page.
 *
 * - If `DEFAULT_BUSINESS_SLUG` is configured, redirects straight to `/m/<slug>`.
 * - Otherwise renders a clean editorial hospitality gateway (never 404 on a
 *   fresh production server where demo seed wasn't run).
 */
export default function HomePage() {
  const defaultSlug = process.env.DEFAULT_BUSINESS_SLUG?.trim();
  if (defaultSlug) {
    redirect(`/m/${defaultSlug}`);
  }

  const demoSlug = process.env.NEXT_PUBLIC_DEMO_SLUG?.trim() || "modern-cafe";
  const showDemo =
    process.env.NODE_ENV !== "production" ||
    Boolean(process.env.NEXT_PUBLIC_DEMO_SLUG?.trim());

  return (
    <main id="main-content" className="min-h-screen bg-background text-text">
      <header className="border-b border-border/75 bg-surface/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground shadow-sm">
              QR
            </span>
            <span className="font-heading text-lg font-semibold tracking-tight text-text">
              QR Menü
            </span>
          </div>

          <Link
            href="/login"
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            İşletme Girişi
          </Link>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-24 h-72 bg-gradient-to-b from-primary-soft/60 to-transparent"
        />

        <div className="relative mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-2 rounded-pill bg-primary-soft px-3.5 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-primary/15">
              <QrCode className="h-3.5 w-3.5" aria-hidden />
              Restoran &amp; Kafe Platformu
            </span>

            <h1 className="mt-5 font-heading text-4xl font-semibold leading-[1.1] tracking-tight text-text sm:text-5xl">
              Dijital menü, masa siparişi ve mutfak ekranı — tek sistemde.
            </h1>

            <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
              Masanızdaki QR kodu telefonunuzun kamerasıyla okutarak işletmenizin
              güncel menüsüne ulaşabilirsiniz; işletme sahipleri ise yönetim
              panelinden menüyü anlık güncelleyebilir.
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/login"
                className={buttonStyles({ variant: "primary", size: "lg" })}
              >
                <span>İşletme Girişi</span>
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>

              {showDemo ? (
                <Link
                  href={`/m/${demoSlug}`}
                  className={buttonStyles({ variant: "secondary", size: "lg" })}
                >
                  Demo Menüyü Gör
                </Link>
              ) : null}
            </div>
          </div>

          <ul className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.title}
                  className="rounded-2xl bg-surface p-6 shadow-card ring-1 ring-border/75"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary ring-1 ring-inset ring-primary/15">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h2 className="mt-4 font-heading text-lg font-semibold text-text">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {item.description}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </main>
  );
}
