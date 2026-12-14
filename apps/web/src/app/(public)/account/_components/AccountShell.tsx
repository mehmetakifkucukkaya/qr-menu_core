/**
 * AccountShell — Sprint 10B (D-025).
 *
 * Server-component wrapper that:
 *   1. Reads the customer cookie and fetches the live profile to
 *      confirm the session is still valid. A stale cookie bounces to
 *      /account/login just like a missing one.
 *   2. Renders a sticky top bar with the customer's initials, name and email
 *      + an optional CTA (e.g. "Sipariş ver").
 *   3. Renders the page contents (children) and the bottom navigation, which
 *      is what a customer on a phone actually reaches for.
 *
 * Used directly by each protected page (dashboard / orders / loyalty);
 * there is no (public)/account/layout.tsx so the login + verify pages
 * can opt out of the shell entirely.
 */

import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";

import { fetchCustomerProfileOrNull } from "@/lib/api-account";
import { accountHref } from "@/lib/account-org";

import { AccountBottomNav } from "./AccountBottomNav";

interface AccountShellProps {
  children: React.ReactNode;
  /** Optional CTA shown next to the brand label (e.g. "Sipariş ver"). */
  brandExtra?: React.ReactNode;
  /** The tenant the customer is looking at. Kept on every link inside the
   *  account area so the loyalty data never belongs to another business. */
  orgSlug?: string | null;
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

function readCookieHeader(): string {
  return cookies()
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
}

/** "Deniz Yılmaz" -> "DY"; no name -> the first letter of the email. */
function initialsOf(fullName: string, email: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return (email.trim()[0] ?? "?").toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export async function AccountShell({
  children,
  brandExtra,
  orgSlug,
}: AccountShellProps) {
  const profile = await fetchCustomerProfileOrNull({
    internal: true,
    cookieHeader: readCookieHeader(),
  });
  if (!profile) {
    // Keep the tenant on the way to the login page so the customer lands
    // back on the business they came from.
    const next = encodeURIComponent(accountHref("/account", orgSlug));
    redirect(`/account/login?next=${next}`);
  }

  const initials = initialsOf(profile.full_name ?? "", profile.email);

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <Link
            href={accountHref("/account", orgSlug)}
            className="flex min-w-0 flex-1 items-center gap-3"
            aria-label="Hesabım anasayfası"
          >
            <span
              aria-hidden
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft font-heading text-sm font-bold text-primary"
            >
              {initials}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-heading text-base font-bold text-text">
                {profile.full_name || "Misafir"}
              </span>
              <span className="block truncate text-xs text-muted">{profile.email}</span>
            </span>
          </Link>
          {brandExtra}
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-5">{children}</main>
      <AccountBottomNav orgSlug={orgSlug} />
    </div>
  );
}
