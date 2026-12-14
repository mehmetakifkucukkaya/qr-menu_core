/**
 * /account — customer dashboard (Sprint 10B / D-025).
 *
 * Server component: fetches the customer profile + loyalty + recent
 * orders directly from the backend (cookie-authenticated), then
 * hydrates the client island. AccountShell already bounces unauth'd
 * users to /account/login.
 */

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  fetchCustomerLoyalty,
  fetchCustomerOrders,
  fetchCustomerProfileOrNull,
  fetchPublicLoyaltySettings,
} from "@/lib/api-account";
import { accountHref, resolveOrgSlug } from "@/lib/account-org";

import { AccountShell } from "./_components/AccountShell";
import { CustomerDashboardClient } from "./_components/CustomerDashboardClient";
import { CustomerHydrator } from "./_components/CustomerHydrator";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface PageProps {
  searchParams: { org?: string };
}

export default async function AccountDashboardPage({
  searchParams,
}: PageProps) {
  const cookieHeader = cookies()
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  const profile = await fetchCustomerProfileOrNull({
    internal: true,
    cookieHeader,
  });
  if (!profile) {
    // No session — send the customer to the login page instead of
    // rendering a broken dashboard (the profile request answers 403).
    const next = encodeURIComponent(accountHref("/account", searchParams?.org));
    redirect(`/account/login?next=${next}`);
  }

  const orders = await fetchCustomerOrders(
    { page: 1 },
    { internal: true, cookieHeader },
  ).catch(() => ({
    count: 0,
    next: null as string | null,
    previous: null as string | null,
    results: [],
  }));

  // The tenant comes from the URL first, then from the newest order —
  // the magic-link flow lands here without a query parameter.
  const orgSlug = resolveOrgSlug(searchParams?.org, orders.results);

  const [loyalty, loyaltySettings] = orgSlug
    ? await Promise.all([
        fetchCustomerLoyalty(orgSlug, { internal: true, cookieHeader }).catch(
          () => null,
        ),
        fetchPublicLoyaltySettings(orgSlug, { internal: true, cookieHeader }).catch(
          () => null,
        ),
      ])
    : [null, null];

  return (
    <AccountShell orgSlug={orgSlug}>
      <CustomerHydrator profile={profile} loyalty={loyalty} />
      <CustomerDashboardClient
        initialProfile={profile}
        orgSlug={orgSlug}
        recentOrders={orders.results.slice(0, 5).map((o) => ({
          id: o.id,
          order_number: o.order_number,
          status: o.status,
          total_amount: o.total_amount,
          currency: o.currency,
          placed_at: o.placed_at,
          table_number: o.table_number,
          item_count: o.items.reduce((sum, it) => sum + it.quantity, 0),
        }))}
        loyaltySettings={loyaltySettings}
      />
    </AccountShell>
  );
}
