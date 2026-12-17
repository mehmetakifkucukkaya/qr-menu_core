import Link from "next/link";
import { Search, X } from "lucide-react";

import type { CustomerAdminSummary } from "@/types/admin";
import { formatDateTime } from "@/lib/datetime";

interface CustomerAdminListProps {
  customers: CustomerAdminSummary[];
  /** Total count returned by the backend (V1 caps at 200, so the
   *  caller should treat this as 'all customers at this org'). */
  count: number;
  /** Currently applied search query (echoed back into the input). */
  searchQuery: string;
}


/**
 * CustomerAdminList — server component, renders the 10A backend's
 * `GET /api/v1/account/admin/customers/` rows.
 *
 * __spec_drift__: total_orders + last_order_at columns are absent on
 * the 10A serializer (they were in the 10C brief). We omit them
 * rather than render empty placeholders. If the backend ships them
 * later, add two new <th>/<td> columns.
 */
export function CustomerAdminList({
  customers,
  count,
  searchQuery,
}: CustomerAdminListProps) {
  return (
    <div className="flex flex-col gap-4">
      <form
        method="get"
        className="flex flex-wrap items-end gap-3 rounded-2xl bg-surface p-3 shadow-card ring-1 ring-border/60"
        aria-label="Müşteri arama"
      >
        <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-xs text-muted">
          E-posta, ad veya telefon
          {/* A plain uncontrolled input, not `FormField`: that one is a
              Client Component and needs an `onChange` function, which a
              Server Component cannot pass down. Next rejected the page with
              "Event handlers cannot be passed to Client Component props"
              and /admin/customers 500'd. The form is a GET form, so the
              browser sends `search` in the query string on submit. */}
          <input
            type="search"
            name="search"
            defaultValue={searchQuery}
            placeholder="Örn. Deniz veya +90 555"
            className="min-h-11 rounded-xl border border-input bg-surface px-3 text-base text-text placeholder:text-outline focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
          />
        </label>
        <button
          type="submit"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <Search className="h-4 w-4" aria-hidden />
          Ara
        </button>
        {searchQuery ? (
          <Link
            href="/admin/customers"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-4 text-sm font-medium text-text transition hover:bg-background focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <X className="h-4 w-4" aria-hidden />
            Temizle
          </Link>
        ) : null}
      </form>

      <div className="flex items-center justify-between rounded-2xl bg-surface-low px-4 py-2.5 text-xs text-muted">
        <span>
          <b className="text-text">{count}</b> müşteri listeleniyor
          {searchQuery ? (
            <>
              {" "}
              · <i>&quot;{searchQuery}&quot;</i> için sonuçlar
            </>
          ) : null}
        </span>
      </div>

      <section
        aria-label="Müşteri listesi"
        className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm"
      >
        <table className="table-stack w-full table-auto border-collapse text-left">
          <thead className="bg-background text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">Müşteri</th>
              <th className="px-4 py-2 font-medium">Ad Soyad</th>
              <th className="px-4 py-2 font-medium">Telefon</th>
              <th className="px-4 py-2 text-center font-medium">Puan</th>
              <th className="px-4 py-2 font-medium">Son Giriş</th>
              <th className="px-4 py-2 font-medium">Kayıt</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr
                key={c.id}
                className="border-t border-border text-sm text-text transition hover:bg-primary/5"
              >
                <td className="px-4 py-2.5">
                  <Link
                    href={`/admin/customers/${c.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {c.email ?? c.phone ?? "Misafir müşteri"}
                  </Link>
                  {!c.email ? (
                    <span className="ml-2 inline-flex items-center rounded-full bg-muted/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Misafir
                    </span>
                  ) : null}
                  {!c.is_active ? (
                    <span className="ml-2 inline-flex items-center rounded-full bg-muted/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Pasif
                    </span>
                  ) : null}
                </td>
                <td data-label="Ad Soyad" className="px-4 py-2.5">{c.full_name || "—"}</td>
                <td data-label="Telefon" className="px-4 py-2.5">
                  {c.phone ? (
                    <span className="tabular-nums">{c.phone}</span>
                  ) : (
                    <span className="italic text-muted">—</span>
                  )}
                </td>
                <td data-label="Puan" className="px-4 py-2.5 text-center">
                  <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
                    {c.loyalty_balance}
                  </span>
                </td>
                <td data-label="Son Giriş" className="px-4 py-2.5 text-xs text-muted">
                  {formatDateTime(c.last_login_at)}
                </td>
                <td data-label="Kayıt" className="px-4 py-2.5 text-xs text-muted">
                  {formatDateTime(c.created_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="rounded-md border border-dashed border-border bg-background px-3 py-2 text-center text-xs text-muted">
        Liste en fazla 200 müşteriyi gösterir. Bir satıra tıklayarak detay
        sayfasına gidebilir, puan ayarlaması yapabilirsiniz.
      </p>
    </div>
  );
}
