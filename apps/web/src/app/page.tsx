import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, QrCode } from "lucide-react";

import { buttonStyles } from "@/components/ui/Button";

export const dynamic = "force-dynamic";

/**
 * Root landing page.
 *
 * - If `DEFAULT_BUSINESS_SLUG` is configured, redirects straight to `/m/<slug>`.
 * - Otherwise renders a safe multi-tenant landing screen (never 404 on a fresh
 *   production server where demo seed wasn't run).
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
    <main
      id="main-content"
      className="flex min-h-screen items-center justify-center bg-background px-4 py-12"
    >
      <section className="w-full max-w-md rounded-3xl bg-surface p-8 text-center shadow-lg ring-1 ring-border/70 sm:p-10">
        <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md">
          <QrCode className="h-7 w-7" aria-hidden />
        </span>

        <h1 className="font-heading text-3xl font-semibold tracking-tight text-text">
          QR Menü
        </h1>

        <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">
          Masanızdaki QR kodu telefonunuzun kamerasıyla okutarak işletmenizin
          güncel menüsüne ulaşabilirsiniz.
        </p>

        <div className="mt-8 flex flex-col gap-3">
          <Link
            href="/login"
            className={buttonStyles({ variant: "primary", size: "lg", fullWidth: true })}
          >
            <span>İşletme Girişi</span>
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>

          {showDemo ? (
            <Link
              href={`/m/${demoSlug}`}
              className={buttonStyles({ variant: "secondary", size: "lg", fullWidth: true })}
            >
              Demo Menüyü Gör
            </Link>
          ) : null}
        </div>
      </section>
    </main>
  );
}
