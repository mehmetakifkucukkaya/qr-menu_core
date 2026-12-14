import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import {
  Activity,
  AlertCircle,
  ArrowUpDown,
  Building2,
  ChefHat,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  FolderTree,
  Package,
  Palette,
  Pencil,
  Plus,
  Power,
  PowerOff,
  QrCode,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  UtensilsCrossed,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { AdminEmptyState } from "../../_components/EmptyState";
import { buttonStyles } from "@/components/ui/Button";
import { fetchAdminSummary } from "@/lib/api-admin";
import { fetchRecentDays, type DayMetrics } from "@/lib/admin-metrics";
import { formatPrice } from "@/lib/format";
import type { AuditEvent } from "@/types/admin";

const DEFAULT_NEXT = "/admin/dashboard";

// Dashboard renders personalized content from the request cookie; opt out
// of static prerender so Next.js doesn't try to bake it at build time.
export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Read the entire Cookie header so we can forward it on outgoing fetches. */
function readCookieHeader(): string {
  return cookies()
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
}

/**
 * Human-friendly label for an audit action. The i18n keys would normally live
 * in a translation file; for V1 we keep them inline (admin-only surface,
 * one locale).
 *
 * The backend records far more actions than the first nine (orders, AI menu
 * import, billing, loyalty, sign-up...), and it keeps adding them. Every lookup
 * below is therefore total: an action nobody has dressed yet gets a neutral
 * label and icon. Indexing a fixed table and destructuring the result used to
 * take the whole dashboard down ("Application error: a server-side exception
 * has occurred") the moment a customer placed an order.
 */
const ACTION_LABEL: Record<string, string> = {
  created: "oluşturuldu",
  updated: "güncellendi",
  deleted: "silindi",
  price_changed: "fiyat değişti",
  published: "yayınlandı",
  unpublished: "yayından kaldırıldı",
  deactivated: "pasife alındı",
  reactivated: "aktifleştirildi",
  reordered: "sıralandı",
  // Orders: the events a restaurant sees most.
  order_placed: "sipariş alındı",
  order_confirmed: "sipariş onaylandı",
  order_preparing: "hazırlanıyor",
  order_ready: "hazır",
  order_delivered: "teslim edildi",
  order_cancelled: "iptal edildi",
  order_paid: "ödemesi alındı",
  order_refunded: "iade edildi",
};
const FALLBACK_ACTION_LABEL = "işlem yapıldı";

interface ActionStyle {
  icon: LucideIcon;
  tone: string;
}

const ORDER_STYLE: ActionStyle = { icon: ShoppingBag, tone: "bg-primary-soft text-primary" };

/** Icon + tint per action, so the feed can be scanned by shape and colour. */
const ACTION_STYLE: Record<string, ActionStyle> = {
  created: { icon: Plus, tone: "bg-success-soft text-success" },
  updated: { icon: Pencil, tone: "bg-primary-soft text-primary" },
  deleted: { icon: Trash2, tone: "bg-danger-soft text-danger" },
  price_changed: { icon: Tag, tone: "bg-warning-soft text-warning" },
  published: { icon: Eye, tone: "bg-success-soft text-success" },
  unpublished: { icon: EyeOff, tone: "bg-surface-low text-muted" },
  deactivated: { icon: PowerOff, tone: "bg-surface-low text-muted" },
  reactivated: { icon: Power, tone: "bg-success-soft text-success" },
  reordered: { icon: ArrowUpDown, tone: "bg-surface-low text-muted" },
  order_placed: { ...ORDER_STYLE, tone: "bg-success-soft text-success" },
  order_confirmed: ORDER_STYLE,
  order_preparing: ORDER_STYLE,
  order_ready: ORDER_STYLE,
  order_delivered: ORDER_STYLE,
  order_paid: ORDER_STYLE,
  order_cancelled: { ...ORDER_STYLE, tone: "bg-danger-soft text-danger" },
  order_refunded: { ...ORDER_STYLE, tone: "bg-danger-soft text-danger" },
};
const FALLBACK_ACTION_STYLE: ActionStyle = {
  icon: Activity,
  tone: "bg-surface-low text-muted",
};

const TARGET_LABEL: Record<string, string> = {
  menu: "menü",
  category: "kategori",
  item: "ürün",
  branch: "şube",
  theme: "tema",
  organization: "işletme",
  order: "sipariş",
  payment: "ödeme",
  customer: "müşteri",
  menu_import_draft: "menü içe aktarma",
  plan_settings: "plan",
  membership: "ekip üyesi",
};

/**
 * Compact human summary for an event's payload. We only enrich the most
 * common actions (price_changed) — everything else falls back to a generic
 * "X işlemi gerçekleşti" string.
 */
function payloadSummary(action: string, payload: Record<string, unknown>): string | null {
  if (action === "price_changed") {
    const oldVal = typeof payload.old === "string" ? payload.old : null;
    const newVal = typeof payload.new === "string" ? payload.new : null;
    if (oldVal !== null && newVal !== null) return `${oldVal} → ${newVal}`;
  }
  return null;
}

/** Relative time formatter (TR locale, no seconds — kept light for V1). */
function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const diff = Math.max(0, now - then);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "az önce";
  if (minutes < 60) return `${minutes} dk önce`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} sa önce`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} gün önce`;
  const months = Math.floor(days / 30);
  return `${months} ay önce`;
}

/**
 * /admin/dashboard — landing page after login.
 *
 *   - Welcome banner with the two shortcuts an owner reaches for first
 *   - Live stat cards (menus/categories/items/branches/active items)
 *   - Recent audit events (last 10, newest first) as an icon feed
 *   - Quick links
 *
 * The page streams: the shell (and the skeleton) is painted immediately and
 * the numbers arrive with the summary. Before, the whole screen waited for
 * the backend and the owner looked at a blank page for a second or two.
 *
 * Auth check: the parent layout already verified /api/v1/me with a valid
 * session, so by the time we render here the user is signed in. We
 * also re-check the cookie here as a defence-in-depth redirect.
 */
export default async function DashboardPage() {
  // Touch the cookie header so Next.js knows this page depends on the
  // request cookies (and doesn't try to cache it). The value is also
  // forwarded to the admin summary fetch.
  const cookieHeader = readCookieHeader();

  // Defence-in-depth: redirect OUTSIDE any try/catch — wrapping it
  // swallows the NEXT_REDIRECT exception (see login page for the full story).
  const { redirect } = await import("next/navigation");
  if (!cookies().get("qr_sessionid")?.value) {
    redirect("/login?next=" + DEFAULT_NEXT);
  }

  return (
    <div className="mx-auto flex max-w-[1360px] flex-col gap-6">
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent cookieHeader={cookieHeader} />
      </Suspense>
    </div>
  );
}

/**
 * The part that needs the backend. It is a separate async component so the
 * page can stream: React sends the skeleton first and swaps in this content
 * when the summary resolves.
 */
async function DashboardContent({ cookieHeader }: { cookieHeader: string }) {
  // Fetch the admin summary. If the call fails (network glitch, transient
  // 5xx), surface a friendly error card instead of crashing the page.
  let summary;
  let summaryFailed = false;
  try {
    // `internal: true` — this is a server-side call, so it has to go to the
    // backend over the docker network. Without it the request left for the
    // browser-facing origin (localhost:8000 inside the container, the public
    // domain in production) and the dashboard showed "fetch failed" to the
    // owner on its own front page.
    summary = await fetchAdminSummary({ internal: true, cookieHeader });
  } catch (err) {
    // The technical reason goes to the log, not to the owner's screen: a
    // red band is enough, "(fetch failed)" only confuses.
    console.error("admin summary could not be loaded:", err);
    summaryFailed = true;
    summary = null;
  }

  const slug = summary?.organization?.slug;

  // Today's real numbers, from the same orders endpoint the orders page uses.
  // A failure here must not take the dashboard down: the panel simply hides.
  const days = await fetchRecentDays(cookieHeader, 7);
  const today = days[days.length - 1] ?? null;

  return (
    <>
      {/* Welcome */}
      <header className="relative overflow-hidden rounded-3xl bg-primary px-6 py-8 text-primary-foreground shadow-md sm:px-9 sm:py-10">
        <div
          aria-hidden
          className="absolute -right-12 -top-20 h-64 w-64 rounded-full bg-secondary/50 mix-blend-screen blur-3xl"
        />
        <div
          aria-hidden
          className="absolute -bottom-28 left-1/3 h-64 w-96 rounded-full bg-accent blur-3xl"
        />
        <div
          aria-hidden
          className="absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_90%)]"
          style={{
            backgroundImage:
              "radial-gradient(rgb(255 255 255 / 0.2) 1px, transparent 1.5px)",
            backgroundSize: "20px 20px",
          }}
        />
        <div className="relative md:flex md:items-end md:justify-between md:gap-8">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center rounded-pill bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary-foreground ring-1 ring-inset ring-white/20 backdrop-blur-sm">
                Yönetim Özeti
              </span>
              <p className="text-sm font-medium text-primary-foreground/80">
                Hoş geldin
              </p>
            </div>
            {/* The business name is the title: "Admin Paneli" on every screen
                tells the owner nothing about whose café they are in. */}
            <h1 className="mt-1 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
              {summary?.organization?.name ?? "Yönetim paneli"}
            </h1>
            <p className="mt-2 max-w-2xl text-[0.9375rem] text-primary-foreground/85">
              {summary?.organization ? (
                <>
                  İşletmeniz için özet: menüdeki ürün sayısı, son hareketler ve
                  masaya çıkan siparişler.
                </>
              ) : (
                <>
                  Bugün menünüze yeni ürünler ekleyebilir, fiyatları
                  güncelleyebilir veya temanızı özelleştirebilirsiniz.
                </>
              )}
            </p>
          </div>
          <div className="mt-6 flex shrink-0 flex-wrap gap-2.5 md:mt-0">
            {slug ? (
              <a
                href={`/m/${slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonStyles({ variant: "outline", size: "md" })}
              >
                <ExternalLink className="h-4 w-4" aria-hidden />
                Menüyü görüntüle
                <span className="sr-only"> (yeni sekmede açılır)</span>
              </a>
            ) : null}
            <Link
              href="/admin/qr-codes"
              className={buttonStyles({ variant: "inverse", size: "md" })}
            >
              <QrCode className="h-4 w-4" aria-hidden />
              QR kodlar
            </Link>
          </div>
        </div>
      </header>

      {/* Fetch error banner (non-blocking) */}
      {summaryFailed ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div className="space-y-1">
            <p className="font-semibold">Özet yüklenemedi</p>
            <p>
              Panoya özet verileri çekilemedi. Birkaç saniye sonra tekrar
              deneyin; sorun sürerse ajansınızla iletişime geçin.
            </p>
          </div>
        </div>
      ) : null}

      {/* Live stat cards */}
      {summary ? (
        <section
          aria-label="Hızlı istatistikler"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5"
        >
          <StatCard
            label="Menü"
            value={summary.menu_count}
            hint="Yayında"
            icon={<UtensilsCrossed className="h-4 w-4" aria-hidden />}
          />
          <StatCard
            label="Kategori"
            value={summary.category_count}
            hint="Toplam"
            icon={<FolderTree className="h-4 w-4" aria-hidden />}
          />
          <StatCard
            label="Ürün"
            value={summary.item_count}
            hint="Aktif"
            icon={<Package className="h-4 w-4" aria-hidden />}
          />
          <StatCard
            label="Şube"
            value={summary.branch_count}
            hint="Aktif"
            icon={<Store className="h-4 w-4" aria-hidden />}
          />
          <StatCard
            label="Canlı ürün"
            value={summary.active_item_count}
            hint="Tükenmemiş"
            icon={<Zap className="h-4 w-4" aria-hidden />}
          />
        </section>
      ) : null}

      {/* Recent audit events + today's real numbers */}
      {summary ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <section
            aria-label="Son aktiviteler"
            className="rounded-2xl bg-surface p-5 shadow-card ring-1 ring-border/60 sm:p-6 lg:col-span-2"
          >
            <header className="mb-2 flex items-center justify-between gap-3">
              <h2 className="font-heading text-lg font-semibold text-text">
                Son Aktiviteler
              </h2>
              <span className="text-xs text-muted">
                son {summary.recent_events.length} olay
              </span>
            </header>
            {summary.recent_events.length === 0 ? (
              <AdminEmptyState
                title="Henüz aktivite yok"
                message="Menü veya ürün değişiklikleri burada görünecek."
                icon={<ChefHat className="h-7 w-7" aria-hidden />}
              />
            ) : (
              <ul className="divide-y divide-border">
                {summary.recent_events.map((event) => (
                  <EventRow key={event.id} event={event} />
                ))}
              </ul>
            )}
          </section>

          {today ? <TodayPanel today={today} days={days} /> : null}
        </div>
      ) : null}

      {/* Quick links */}
      <section
        aria-label="Hızlı işlemler"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4"
      >
        <QuickLink
          href="/admin/menus"
          title="Menüler"
          description="Kategori ve ürünleri ekleyin, fiyatları güncelleyin."
          icon={<UtensilsCrossed className="h-4 w-4" aria-hidden />}
        />
        <QuickLink
          href="/admin/qr-codes"
          title="QR kodlar"
          description="Masalarınız için QR kod oluşturun ve indirin."
          icon={<QrCode className="h-5 w-5" aria-hidden />}
        />
        <QuickLink
          href="/admin/business"
          title="İşletme bilgileri"
          description="Logo, iletişim ve adres bilgilerini düzenleyin."
          icon={<Building2 className="h-5 w-5" aria-hidden />}
        />
        <QuickLink
          href="/admin/theme"
          title="Tema ayarları"
          description="Renk paleti ve yerleşim seçeneklerini özelleştirin."
          icon={<Palette className="h-5 w-5" aria-hidden />}
        />
      </section>
    </>
  );
}

/**
 * The shape the dashboard has while the summary is on its way. It mirrors the
 * real layout (banner, five cards, activity panel), so nothing jumps when the
 * numbers arrive.
 */
function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <span className="sr-only">Panel yükleniyor…</span>
      <div className="h-52 rounded-3xl bg-primary/90 sm:h-56" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="rounded-2xl bg-surface p-4 shadow-card ring-1 ring-border/60 sm:p-5">
            <div className="h-10 w-10 rounded-xl skeleton" />
            <div className="mt-4 h-8 w-12 rounded-lg skeleton" />
            <div className="mt-3 h-4 w-20 rounded skeleton" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-surface p-5 shadow-card ring-1 ring-border/60 sm:p-6">
        <div className="h-5 w-32 rounded skeleton" />
        <div className="mt-4 space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3.5">
              <div className="h-9 w-9 shrink-0 rounded-full skeleton" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-2/3 rounded skeleton" />
                <div className="h-3 w-1/3 rounded skeleton" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: number;
  hint?: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-card ring-1 ring-border/60 transition-[box-shadow,transform] duration-200 ease-out-expo hover:-translate-y-0.5 hover:shadow-md sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
          {label}
        </p>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
          {icon}
        </span>
      </div>
      <p className="mt-3 font-heading text-3xl font-bold tabular-nums leading-none text-text">
        {value}
      </p>
      {hint ? (
        <p className="mt-1.5 text-xs uppercase tracking-wider text-outline">{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * "Bugün" — what happened today, read from the orders the business actually
 * took. The last seven days sit under it as a small bar chart, so the owner
 * sees the day in the context of the week.
 */
function TodayPanel({ today, days }: { today: DayMetrics; days: DayMetrics[] }) {
  const peak = Math.max(...days.map((day) => day.count), 1);

  return (
    <section
      aria-label="Bugün"
      className="self-start rounded-2xl bg-surface p-5 shadow-card ring-1 ring-border/60 sm:p-6"
    >
      <header className="flex items-center justify-between gap-3">
        <h2 className="font-heading text-lg font-semibold text-text">Bugün</h2>
        <span className="inline-flex items-center gap-1.5 rounded-pill bg-success-soft px-2.5 py-1 text-xs font-bold text-success">
          <span className="h-2 w-2 rounded-full bg-success" aria-hidden />
          Canlı
        </span>
      </header>

      <dl className="mt-3 divide-y divide-border">
        <MetricRow label="Sipariş" value={String(today.count)} />
        <MetricRow
          label="Ciro"
          value={formatPrice(today.revenue.toFixed(2), today.currency)}
        />
        <MetricRow
          label="Ortalama sepet"
          value={formatPrice(today.averageBasket.toFixed(2), today.currency)}
        />
        <MetricRow label="Masaya çıkan" value={String(today.tableCount)} />
      </dl>

      <div className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
          Son 7 gün
        </p>
        <div className="mt-3 flex items-end gap-2">
          {days.map((day) => (
            <div key={day.key} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="text-xs tabular-nums text-muted">{day.count}</span>
              <div className="flex h-16 w-full items-end">
                <div
                  className={`w-full rounded-t-md ${
                    day.key === today.key ? "bg-primary" : "bg-primary/25"
                  }`}
                  style={{ height: `${Math.max(8, Math.round((day.count / peak) * 100))}%` }}
                />
              </div>
              <span className="text-xs uppercase tracking-wider text-outline">
                {day.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-heading text-lg font-semibold tabular-nums text-text">
        {value}
      </dd>
    </div>
  );
}

function EventRow({ event }: { event: AuditEvent }) {
  const summary = payloadSummary(event.action, event.payload);
  const { icon: Icon, tone } = ACTION_STYLE[event.action] ?? FALLBACK_ACTION_STYLE;
  const actor = event.actor === "system" ? "Sistem" : event.actor;
  return (
    <li className="-mx-2 flex items-start gap-3.5 rounded-xl px-2 py-3.5 transition-colors hover:bg-surface-low/70">
      <span
        aria-hidden
        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tone}`}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-heading text-[0.9375rem] font-semibold text-text">
          {event.target_repr}
        </p>
        <p className="mt-0.5 truncate text-sm text-muted">
          {ACTION_LABEL[event.action] ?? FALLBACK_ACTION_LABEL}
          {summary ? ` · ${summary}` : ""}
        </p>
        <p className="mt-0.5 text-xs text-outline">
          {actor} · {TARGET_LABEL[event.target_type] ?? event.target_type}
        </p>
      </div>
      <time
        dateTime={event.created_at}
        className="shrink-0 rounded-pill bg-surface-low px-2.5 py-0.5 text-xs font-medium text-muted"
      >
        {formatRelative(event.created_at)}
      </time>
    </li>
  );
}

function QuickLink({
  href,
  title,
  description,
  icon,
}: {
  href: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group block rounded-2xl bg-surface p-4 shadow-card ring-1 ring-border/60 transition-[box-shadow,transform] duration-200 ease-out-expo hover:-translate-y-0.5 hover:shadow-md sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground">
          {icon}
        </span>
        <ChevronRight
          className="h-4 w-4 shrink-0 text-outline transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
          aria-hidden
        />
      </div>
      <p className="mt-3 font-heading text-base font-semibold text-text">{title}</p>
      <p className="mt-1 text-sm leading-snug text-muted">{description}</p>
    </Link>
  );
}
