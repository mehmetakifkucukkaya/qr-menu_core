import { cookies } from "next/headers";
import Link from "next/link";
import { BarChart3, CalendarDays, Sparkles, TrendingUp } from "lucide-react";

import { DailyViewsChart } from "@/app/(admin)/_components/DailyViewsChart";
import { EventBreakdown } from "@/app/(admin)/_components/EventBreakdown";
import { LanguageDistribution } from "@/app/(admin)/_components/LanguageDistribution";
import { TopQRCodes } from "@/app/(admin)/_components/TopQRCodes";
import { AdminEmptyState } from "@/app/(admin)/_components/EmptyState";
import { fetchAnalyticsOverview, AdminApiError } from "@/lib/api-admin";
import { fetchRecentDays } from "@/lib/admin-metrics";
import { formatPrice } from "@/lib/format";

const DEFAULT_NEXT = "/admin/analytics";
const WINDOW_DAYS = 30;

// /admin/analytics — server component, depends on cookies + the
// request user, so opt out of static prerender.
export const dynamic = "force-dynamic";
export const revalidate = 0;

function readCookieHeader(): string {
  return cookies()
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
}

/**
 * /admin/analytics — operator-facing analytics dashboard.
 *
 * Sprint 5B-2 scope:
 *   - 3 stat cards: today / week / month `menu_view` totals
 *   - Event-type breakdown (5 rows, bar list)
 *   - Daily views chart (last 30 days, inline SVG)
 *   - Language distribution (TR/EN donut)
 *   - Top 5 QR codes by scan_count
 *   - Empty state when no events have been recorded yet
 *
 * Auth check: the parent layout already verified /api/v1/me. We
 * additionally check `qr_sessionid` here as defence-in-depth (the
 * dashboard does the same).
 */
export default async function AnalyticsPage() {
  const cookieHeader = readCookieHeader();

  // Defence-in-depth redirect — wraps the `redirect()` outside try/catch
  // so the NEXT_REDIRECT exception isn't swallowed.
  const { redirect } = await import("next/navigation");
  if (!cookies().get("qr_sessionid")?.value) {
    redirect("/login?next=" + DEFAULT_NEXT);
  }

  let overview;
  let fetchError: string | null = null;
  let limitReached = false;
  try {
    overview = await fetchAnalyticsOverview(WINDOW_DAYS, {
      internal: true,
      cookieHeader,
    });
  } catch (err) {
    if (err instanceof AdminApiError) {
      fetchError = err.message;
      // A 402 is not a failure — it says the tenant is at its monthly
      // traffic cap. The page says so and points at the plan page; a
      // generic "try again" would be a lie (retrying will not help).
      limitReached = err.status === 402;
    } else {
      fetchError = err instanceof Error ? err.message : "Bilinmeyen hata";
    }
    overview = null;
  }

  const hasActivity = overview
    ? overview.month_views > 0 || overview.event_counts.menu_view > 0
    : false;

  // Orders and revenue of the last week, from the orders endpoint — the
  // analytics API only knows menu traffic, not what the kitchen sold.
  const week = await fetchRecentDays(cookieHeader, 7);
  const weekOrders = week.reduce((sum, day) => sum + day.count, 0);
  const weekRevenue = week.reduce((sum, day) => sum + day.revenue, 0);
  const weekCurrency = week[week.length - 1]?.currency ?? "TRY";

  return (
    <div className="mx-auto flex max-w-[1360px] flex-col gap-6">
      {/* Header */}
      <header className="rounded-xl border border-border bg-surface p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">
          Pazarlama
        </p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary"
            >
              <BarChart3 className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-heading text-2xl font-bold text-text">
                Analitik
              </h1>
              <p className="mt-1 text-sm text-muted">
                Public menünüzden gelen anonim kullanım verileri.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs text-muted">
            <CalendarDays className="h-3.5 w-3.5" />
            Son {WINDOW_DAYS} gün
          </span>
        </div>
      </header>

      {/* Fetch error banner (non-blocking) */}
      {fetchError && !limitReached ? (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger"
        >
          Analitik verileri yüklenirken bir hata oluştu. Sayfayı yenilemeyi
          deneyin. ({fetchError})
        </div>
      ) : null}

      {/* The monthly traffic cap — the tenant is at its plan's ceiling. */}
      {limitReached ? (
        <div
          role="alert"
          className="rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning"
        >
          <p className="font-semibold">
            Aylık görüntülenme limitiniz doldu.
          </p>
          <p className="mt-1">
            Paketinizi yükselterek analitik verilerine kaldığınız yerden devam
            edebilirsiniz. Menünüz çalışmaya devam eder.
          </p>
          <Link
            href="/admin/billing"
            prefetch={false}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-warning px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-warning/90"
          >
            <TrendingUp className="h-3.5 w-3.5" aria-hidden />
            <span>Yükselt</span>
          </Link>
        </div>
      ) : null}

      {/* Stat cards */}
      {overview ? (
        <section
          aria-label="Hızlı istatistikler"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5"
        >
          <StatCard
            label="Bugün"
            value={overview.today_views}
            hint="menü görüntülenme"
          />
          <StatCard
            label="Bu hafta"
            value={overview.week_views}
            hint="menü görüntülenme"
          />
          <StatCard
            label="Bu ay"
            value={overview.month_views}
            hint="menü görüntülenme"
          />
          <StatCard
            label="Sipariş"
            value={weekOrders}
            hint="son 7 gün"
          />
          <StatCard
            label="Ciro"
            display={formatPrice(weekRevenue.toFixed(2), weekCurrency)}
            hint="son 7 gün"
          />
        </section>
      ) : null}

      {/* Empty state when no overview + no error */}
      {!overview && !fetchError ? (
        <AdminEmptyState
          icon={<BarChart3 className="h-8 w-8" aria-hidden />}
          title="Henüz analitik verisi yok"
          message="Public menünüz ziyaret edildiğinde burada görünecek."
        />
      ) : null}

      {/* All-zero fallback: the overview responded, but the tenant
          hasn't received a single event yet. We still render the layout
          so the operator can see the "zero" state of every panel — it
          doubles as a smoke check that every chart renders correctly. */}
      {overview && !hasActivity ? (
        <AdminEmptyState
          icon={<BarChart3 className="h-8 w-8" aria-hidden />}
          title="Henüz aktivite yok"
          message="Public menüye birkaç ziyaret geldiğinde bu sayfa dolmaya başlayacak."
        />
      ) : null}

      {/* Breakdowns row: events + language */}
      {overview && hasActivity ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <EventBreakdown counts={overview.event_counts} />
          </div>
          <div className="lg:col-span-2">
            <LanguageDistribution
              distribution={overview.language_distribution}
            />
          </div>
        </div>
      ) : null}

      {/* Daily views (full width) */}
      {overview && hasActivity ? (
        <DailyViewsChart data={overview.daily_views} windowDays={WINDOW_DAYS} />
      ) : null}

      {/* Top QR codes (full width) */}
      {overview ? <TopQRCodes codes={overview.top_qr_codes} /> : null}

      <p className="rounded-md border border-dashed border-border bg-background px-3 py-2 text-center text-xs text-muted">
        <Sparkles className="mr-1 inline h-3 w-3 align-text-bottom" />
        IP adresi ve tarayıcı bilgisi hash&apos;li olarak saklanır. Plain
        metin kaydedilmez (D-017).
      </p>
    </div>
  );
}

function StatCard({
  label,
  value,
  display,
  hint,
}: {
  label: string;
  value?: number;
  /** Money and other formatted values come in as a string. */
  display?: string;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-card ring-1 ring-border/60 sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
        {label}
      </p>
      <p className="mt-3 font-heading text-3xl font-bold tabular-nums text-text">
        {display ?? value?.toLocaleString("tr-TR")}
      </p>
      {hint ? <p className="mt-1.5 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
