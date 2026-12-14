import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";

import { AccountBlocked } from "../_components/AccountBlocked";
import { AdminHeader } from "../_components/AdminHeader";
import { AdminRoleGuard } from "../_components/AdminRoleGuard";
import { AdminSidebar } from "../_components/AdminSidebar";
import { ForcedPasswordChange } from "../_components/ForcedPasswordChange";
import { KitchenShell } from "../_components/KitchenShell";
import { NoPermission } from "../_components/NoPermission";
import { fetchCurrentOrganization, fetchCurrentUser, AdminApiError } from "@/lib/api-admin";
import { fetchTrialStatus } from "@/lib/api-onboarding";
import { fetchPublicSettings } from "@/lib/api-public";
import { blockedNotice, canAccessAdminPath, landingPathFor, uiRole } from "@/lib/roles";
import type { FeatureFlags } from "@/types/public";
import { UpgradeNotice } from "@/components/billing/UpgradeNotice";
import { TrialBanner } from "@/components/billing/TrialBanner";
import { logoutAction } from "../_actions/auth";

// "/admin" is the role-aware front door (admin/page.tsx redirects to the role's
// landing page), so a stale session sends people back to it after signing in.
const DEFAULT_NEXT = "/admin";

// The layout reads cookies + calls fetch(`/api/v1/me`) on every render.
// Opt out of Next.js's static prerender to avoid "Dynamic server usage"
// errors at build time. Login pages are also dynamic by necessity.
export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Read the entire Cookie header so it can be replayed on outgoing fetches. */
function readCookieHeader(): string {
  return cookies()
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
}

/**
 * (admin)/admin/layout.tsx — the admin shell that wraps every protected
 * page (dashboard, business, theme, menus in Sprint 4B).
 *
 * Server component responsibilities:
 *   1. Authoritative auth check via /api/v1/me. Middleware already
 *      redirected if there's no session cookie; here we verify the
 *      session is actually valid (cookie could be stale).
 *   2. Decide what this person may see: an account on a temporary password
 *      gets only the "set your password" screen; a page the role may not open
 *      becomes a "no permission" notice (the server refuses it as well).
 *   3. Fetch the current organization for the sidebar brand area.
 *   4. A kitchen user gets the kitchen's own frame (KitchenShell: business,
 *      time, sign-out, no menu) instead of the sidebar.
 *   5. Fetch the trial status for the sticky TrialBanner (owners only).
 *      Failure here is non-fatal — the banner just hides.
 *   6. Render sidebar + header + children.
 *
 * Login lives at `/(admin)/login` and intentionally sits outside this
 * layout so it doesn't render the sidebar/header.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieHeader = readCookieHeader();

  // ---- 1. Auth check -----------------------------------------------------
  let user;
  try {
    user = await fetchCurrentUser({
      internal: true,
      cookieHeader,
    });
  } catch (err) {
    // 401 / 403 (or any auth failure) → kick back to /login. Middleware
    // also does a cookie-presence check, but a stale cookie would slip
    // through it and land here.
    if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
      redirect("/login?next=" + DEFAULT_NEXT);
    }
    // Any other error (network, 5xx) is a server problem — re-throw so
    // the admin error boundary shows a friendly screen.
    throw err;
  }

  // ---- 2. Who is this, and what may they see? -----------------------------
  const role = uiRole(user.membership_role, user.is_superuser || user.role === "admin");
  const csrfToken = cookies().get("qr_csrftoken")?.value ?? null;

  // Suspended by the agency, or tied to no business: sign-in refuses such
  // accounts, this is what a session that was already open gets to see.
  const blocked = blockedNotice(user.access_state, role);
  if (blocked !== null || role === null) {
    return (
      <AccountBlocked
        title={blocked?.title ?? "Hesabınız bir işletmeye bağlı değil"}
        message={blocked?.message ?? "Ajansınızla iletişime geçin."}
        logoutAction={logoutAction}
      />
    );
  }

  // A temporary password has to be replaced before anything else.
  if (user.must_change_password) {
    return (
      <ForcedPasswordChange
        csrfToken={csrfToken}
        landingHref={landingPathFor(role)}
        logoutAction={logoutAction}
      />
    );
  }

  // The URL comes from middleware (`x-pathname`); a missing header must never
  // lock anyone out - the server enforces the real rules.
  const pathname = headers().get("x-pathname") ?? "";
  const mayOpenPage = pathname === "" || canAccessAdminPath(role, pathname);

  // ---- 3. Organization (for the sidebar / drawer brand + "view menu") ----
  // Failure here shouldn't block the page — fall back to "İşletmem".
  let businessName = "İşletmem";
  let businessLogo: string | null = null;
  let businessSlug: string | null = null;
  try {
    const org = await fetchCurrentOrganization({
      internal: true,
      cookieHeader,
    });
    businessName = org.name || businessName;
    businessLogo = org.logo;
    businessSlug = org.slug || null;
  } catch {
    // Best-effort; the shell shows the default name and no menu shortcut.
  }

  // ---- 4. A kitchen tablet gets the kitchen's own frame -------------------
  if (role === "kitchen") {
    const body = mayOpenPage ? (
      <AdminRoleGuard role={role}>{children}</AdminRoleGuard>
    ) : (
      <NoPermission landingHref={landingPathFor(role)} />
    );

    // The kitchen screen draws its own full-screen frame (top bar, columns,
    // bottom strip), so the shell would only wrap it in a second header.
    if (pathname.startsWith("/admin/kitchen")) return body;

    return (
      <KitchenShell businessName={businessName} logoutAction={logoutAction}>
        {body}
      </KitchenShell>
    );
  }

  // ---- 5. Trial status & tenant feature flags ---------------------------
  // Owners only for trialStatus: the banner's call to action is the plan page,
  // which only they can open. Non-fatal: any failure (network, 403, etc.) ->
  // status stays null and the banner hides itself.
  let trialStatus = null;
  if (role === "owner") {
    try {
      trialStatus = await fetchTrialStatus({
        internal: true,
        cookieHeader,
      });
    } catch {
      // Banner hides; we keep the layout renderable.
    }
  }

  // Tenant feature flags hide modules disabled in the plan from the sidebar.
  // Failure is non-fatal (fail-open to role-only filtering; backend enforces).
  let features: FeatureFlags | null = null;
  if (businessSlug) {
    try {
      const settings = await fetchPublicSettings(businessSlug, {
        internal: true,
        cache: "no-store",
      });
      features = settings.features;
    } catch {
      // Fail-open: role filtering still runs and the server enforces plan rules.
    }
  }

  // ---- 6. Shell ---------------------------------------------------------
  return (
    <div className="flex min-h-screen bg-background">
      <AdminSidebar
        role={role}
        features={features}
        businessName={businessName}
        businessLogo={businessLogo}
        businessSlug={businessSlug}
        logoutAction={logoutAction}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* A plan problem hit anywhere in the admin surfaces here, with
            the "Yükselt" call to action: 402 ("your plan is too small")
            and 403 ("this module is not in your plan") both land in the
            same banner. Client-side: the notice is raised by the API
            client when the backend answers. */}
        <UpgradeNotice />
        <TrialBanner status={trialStatus} />
        <AdminHeader
          user={user}
          role={role}
          features={features}
          businessName={businessName}
          businessLogo={businessLogo}
          businessSlug={businessSlug}
          logoutAction={logoutAction}
        />

        <main
          id="main-content"
          className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          {/* 1440 px like the reference design: a 240 px rail + a 32 px gutter
              leaves a comfortable measure for the data-dense admin tables. */}
          <div className="mx-auto max-w-[1440px]">
            {mayOpenPage ? (
              <AdminRoleGuard role={role}>{children}</AdminRoleGuard>
            ) : (
              <NoPermission landingHref={landingPathFor(role)} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
