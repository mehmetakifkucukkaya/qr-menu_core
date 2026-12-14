import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  Receipt,
  Phone,
  MapPin,
  Calendar,
  StickyNote,
  ArrowLeft,
  User,
} from "lucide-react";

import {
  fetchOrderDetail,
  AdminApiError,
} from "@/lib/api-admin";
import { formatPrice } from "@/lib/format";
import { OrderStatusBadge } from "../OrderStatusBadge";
import { OrderDetailControls } from "./OrderDetailControls";
import { formatDateTime } from "@/lib/datetime";

// Detail page depends on cookies + the request user; opt out of static
// prerender so Next.js doesn't try to bake it at build time.
export const dynamic = "force-dynamic";
export const revalidate = 0;

function readCookieHeader(): string {
  return cookies()
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
}

interface PageProps {
  params: { orderId: string };
}

function resolveId(raw: string): number | null {
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const TIMELINE_FIELDS = [
  { key: "placed_at", label: "Sipariş Alındı" },
  { key: "confirmed_at", label: "Onaylandı" },
  { key: "preparing_at", label: "Hazırlanıyor" },
  { key: "ready_at", label: "Hazır" },
  { key: "delivered_at", label: "Teslim Edildi" },
  { key: "cancelled_at", label: "İptal Edildi" },
] as const;

/**
 * /admin/orders/{id} — full order detail + status-update controls.
 *
 * Layout:
 *   - Header card: order number + status badge + customer + total
 *   - Status update buttons (client island — needs CSRF)
 *   - Items table (snapshot — price + name preserved even if menu item deleted)
 *   - Customer notes (general + per-line)
 *   - Timeline (placed → confirmed → preparing → ready → delivered)
 */
export default async function OrderDetailPage({ params }: PageProps) {
  const cookieHeader = readCookieHeader();
  const id = resolveId(params.orderId);
  if (id === null) notFound();

  let order;
  try {
    order = await fetchOrderDetail(id, { internal: true, cookieHeader });
  } catch (err) {
    if (err instanceof AdminApiError && err.status === 404) notFound();
    throw err;
  }

  const csrfToken = cookies().get("qr_csrftoken")?.value ?? null;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <Link
        href="/admin/orders"
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted transition hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Sipariş listesine dön
      </Link>

      {/* Header: the order number is the page title, like the reference. */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-text sm:text-3xl">
              {order.order_number}
            </h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" aria-hidden />
                {order.customer_name}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" aria-hidden />
                {order.customer_phone}
              </span>
              {order.table_number ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" aria-hidden />
                  Masa {order.table_number}
                </span>
              ) : null}
              {order.branch_name ? (
                <span className="inline-flex items-center gap-1.5">
                  Şube: {order.branch_name}
                </span>
              ) : null}
            </div>
          </div>
        <div className="flex flex-col items-end gap-1">
          {order.cancel_reason_label ? (
            <p className="text-sm font-medium text-danger">
              İptal nedeni: {order.cancel_reason_label}
            </p>
          ) : null}
          <p className="font-heading text-2xl font-bold text-primary tabular-nums">
            {formatPrice(order.total_amount, order.currency)}
          </p>
          <p className="inline-flex items-center gap-1 text-xs uppercase tracking-wider text-muted">
            <Calendar className="h-3.5 w-3.5" aria-hidden />
            {formatDateTime(order.placed_at)}
          </p>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
      {/* Items */}
      <section
        aria-label="Sipariş kalemleri"
        className="overflow-hidden rounded-2xl bg-surface shadow-card ring-1 ring-border/60"
      >
        <header className="border-b border-border px-5 py-3">
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-text">
            <Receipt className="h-4 w-4 text-muted" aria-hidden />
            Ürünler ({order.items.length})
          </h2>
        </header>
        <table className="w-full table-auto border-collapse text-left text-sm">
          <thead className="bg-background text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-5 py-2 font-medium">Ürün</th>
              <th className="px-5 py-2 text-center font-medium">Adet</th>
              <th className="px-5 py-2 text-right font-medium">Birim</th>
              <th className="px-5 py-2 text-right font-medium">Toplam</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((it) => (
              <tr key={it.id} className="border-t border-border">
                <td className="px-5 py-2.5">
                  <div className="flex flex-col">
                    <span className="font-medium text-text">{it.name}</span>
                    {it.notes ? (
                      <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] italic text-muted">
                        <StickyNote className="h-3 w-3" aria-hidden />
                        {it.notes}
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="px-5 py-2.5 text-center tabular-nums">
                  {it.quantity}
                </td>
                <td className="px-5 py-2.5 text-right tabular-nums">
                  {formatPrice(it.price, order.currency)}
                </td>
                <td className="px-5 py-2.5 text-right font-semibold tabular-nums">
                  {formatPrice(
                    (
                      Number.parseFloat(it.price) * it.quantity
                    ).toFixed(2),
                    order.currency,
                  )}
                </td>
              </tr>
            ))}
            <tr className="border-t border-border bg-background">
              <td className="px-5 py-2.5 text-xs uppercase tracking-wider text-muted">
                Toplam
              </td>
              <td />
              <td />
              <td className="px-5 py-2.5 text-right font-heading text-lg font-bold text-primary tabular-nums">
                {formatPrice(order.total_amount, order.currency)}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* Notes */}
      {order.notes ? (
        <section
          aria-label="Müşteri notu"
          className="rounded-2xl bg-surface p-5 shadow-card ring-1 ring-border/60"
        >
          <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            <StickyNote className="h-3.5 w-3.5" aria-hidden />
            Müşteri Notu
          </h2>
          <p className="text-sm text-text">{order.notes}</p>
        </section>
      ) : null}

        </div>

        <div className="flex flex-col gap-4">
          {/* The status actions live beside the order, like the reference. */}
          <section
            aria-label="Sipariş durumu"
            className="rounded-2xl bg-surface p-5 shadow-card ring-1 ring-border/60"
          >
            <h2 className="mb-3 font-heading text-base font-bold text-text">
              Sipariş durumu
            </h2>
            <OrderDetailControls
              orderId={order.id}
              currentStatus={order.status}
              csrfToken={csrfToken}
              initial={order}
            />
          </section>

      {/* Timeline */}
      <section
        aria-label="Durum zaman çizelgesi"
        className="rounded-2xl bg-surface p-5 shadow-card ring-1 ring-border/60"
      >
        <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
          <Calendar className="h-3.5 w-3.5" aria-hidden />
          Zaman Çizelgesi
        </h2>
        <ul className="space-y-3">
          {TIMELINE_FIELDS.map((field) => {
            const ts = order[field.key as keyof typeof order] as
              | string
              | null
              | undefined;
            const reached = Boolean(ts);
            return (
              <li
                key={field.key}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      reached ? "bg-primary" : "bg-border-strong"
                    }`}
                  />
                  <span
                    className={reached ? "font-medium text-text" : "text-muted"}
                  >
                    {field.label}
                  </span>
                </span>
                <span
                  className={`shrink-0 tabular-nums ${
                    reached ? "text-text" : "text-muted"
                  }`}
                >
                  {ts ? formatDateTime(ts) : "—"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
        </div>
      </div>
    </div>
  );
}