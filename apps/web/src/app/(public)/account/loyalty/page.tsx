/**
 * /account/loyalty — full loyalty ledger + balance card (Sprint 10B / D-025).
 *
 * Server component. Calls /me/loyalty with the org slug: the URL's `?org=`
 * first, otherwise the business of the customer's most recent order (the
 * magic-link flow lands here without a parameter). AccountShell enforces
 * the auth gate.
 */

import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Crown } from "lucide-react";

import {
  AccountApiError,
  fetchCustomerLoyalty,
} from "@/lib/api-account";
import { fetchPublicLoyaltySettings } from "@/lib/api-account";
import { fetchCustomerOrders } from "@/lib/api-account";
import { accountHref, resolveOrgSlug } from "@/lib/account-org";

import { AccountShell } from "../_components/AccountShell";
import { LoyaltyLedgerTable } from "../_components/LoyaltyLedgerTable";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface PageProps {
  searchParams: { org?: string };
}

export default async function AccountLoyaltyPage({ searchParams }: PageProps) {
  const cookieHeader = cookies()
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  // The tenant: the URL first, then the business of the newest order.
  const orders = await fetchCustomerOrders(
    { page: 1 },
    { internal: true, cookieHeader },
  ).catch(() => ({
    count: 0,
    next: null as string | null,
    previous: null as string | null,
    results: [],
  }));
  const orgSlug = resolveOrgSlug(searchParams?.org, orders.results);

  // /me/loyalty returns 404 when the customer has no history at the
  // requested org, or when loyalty is disabled for that org. Treat
  // that as an empty state. A 403 means there is no session at all —
  // send the customer to the login page.
  const [loyalty, publicSettings] = orgSlug
    ? await Promise.all([
        fetchCustomerLoyalty(orgSlug, { internal: true, cookieHeader }).catch(
          (err) => {
            if (err instanceof AccountApiError && err.status === 403) {
              const next = encodeURIComponent(
                accountHref("/account/loyalty", orgSlug),
              );
              redirect(`/account/login?next=${next}`);
            }
            return null;
          },
        ),
        fetchPublicLoyaltySettings(orgSlug, { internal: true }),
      ])
    : [null, null];

  const transactions = loyalty?.transactions ?? [];
  const isEmpty = transactions.length === 0;
  const balance = loyalty?.balance ?? 0;
  const orgName = loyalty?.organization.name ?? orgSlug ?? "İşletmeniz";

  // Effective settings for the heading (best-effort — backend exposes
  // these only if the org has loyalty enabled; we fall back to
  // loyalty-reporting-friendly defaults).
  const earnRate = publicSettings?.points_per_currency_unit ?? "1.00";
  const redeemRate = publicSettings?.redemption_rate ?? "0.10";
  const minPoints = publicSettings?.min_points_to_redeem ?? 100;

  return (
    <AccountShell orgSlug={orgSlug}>
      <header className="mb-4">
        <h1 className="font-heading text-xl font-bold text-text">
          Sadakat Puanlarım
        </h1>
        <p className="mt-1 text-sm text-muted">
          {orgName} için puan kazanın ve bir sonraki siparişinizde
          indirim olarak kullanın.
        </p>
      </header>

      <section
        aria-label="Puan özeti"
        className="rounded-xl border border-warning/30 bg-warning-soft p-5 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <Crown className="h-5 w-5 text-warning" aria-hidden />
          <span className="text-xs font-semibold uppercase tracking-wider text-warning">
            Mevcut Bakiye
          </span>
        </div>
        <p className="mt-2 font-heading text-4xl font-bold tabular-nums text-warning">
          {balance.toLocaleString("tr-TR")}{" "}
          <span className="text-base font-semibold text-warning">puan</span>
        </p>
        <dl className="mt-4 grid grid-cols-1 gap-3 text-xs text-warning sm:grid-cols-3">
          <div>
            <dt className="font-semibold uppercase tracking-wider text-warning">
              Nasıl kazanılır
            </dt>
            <dd className="mt-1">
              Tamamlanan her sipariş için {earnRate}× tutar = puan.
            </dd>
          </div>
          <div>
            <dt className="font-semibold uppercase tracking-wider text-warning">
              Harcama oranı
            </dt>
            <dd className="mt-1">
              1 puan = {redeemRate} ₺ indirim.
            </dd>
          </div>
          <div>
            <dt className="font-semibold uppercase tracking-wider text-warning">
              Minimum
            </dt>
            <dd className="mt-1">
              İndirim kullanmak için en az {minPoints.toLocaleString("tr-TR")}{" "}
              puan gerekir.
            </dd>
          </div>
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={orgSlug ? `/m/${orgSlug}` : "/"}
            className="inline-flex items-center justify-center rounded-full bg-warning px-4 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition hover:bg-warning/90 focus:outline-none focus:ring-2 focus:ring-warning focus:ring-offset-2"
          >
            Menüye dön
          </Link>
          <Link
            href={accountHref("/account", orgSlug)}
            className="inline-flex items-center justify-center rounded-full border border-warning/30 bg-surface px-4 py-2 text-xs font-semibold text-warning transition hover:bg-warning/10 focus:outline-none focus:ring-2 focus:ring-warning"
          >
            ← Hesabım
          </Link>
        </div>
      </section>

      <h2 className="mt-6 mb-2 font-heading text-base font-bold text-text">
        İşlem Geçmişi
      </h2>
      <LoyaltyLedgerTable
        transactions={transactions}
        settings={
          publicSettings ?? {
            is_enabled: true,
            points_per_currency_unit: earnRate,
            redemption_rate: redeemRate,
            min_points_to_redeem: minPoints,
          }
        }
        isEmpty={isEmpty}
      />
    </AccountShell>
  );
}
