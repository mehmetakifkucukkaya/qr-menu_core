/**
 * account-org — the tenant (organization) slug inside the customer account
 * area.
 *
 * The account pages live at the global `/account` path, but almost
 * everything they show is org-scoped on the backend: the loyalty balance
 * (`/me/loyalty?organization=…`), the loyalty settings
 * (`/account/loyalty/settings?organization=…`) and the menu links back to
 * the business.
 *
 * The slug is resolved in this order:
 *
 *   1. `?org=` — explicit, set by the links we render, so a customer who
 *      comes from a menu lands on the right tenant immediately.
 *   2. the `organization_slug` of the customer's most recent order — this
 *      is what makes the magic-link flow work, because the backend's
 *      verify link only knows `/account`.
 *   3. nothing — the page renders without the org-scoped parts.
 *
 * There is deliberately no hard-coded default slug: falling back to
 * another tenant would show a stranger's loyalty balance and point the
 * "back to the menu" link at the wrong business.
 */

/** Query parameter that carries the organization slug. */
export const ORG_PARAM = "org";

/**
 * Build a link inside the account area that keeps the tenant.
 *
 * `accountHref("/account/loyalty", "modern-cafe")` →
 * `/account/loyalty?org=modern-cafe`
 */
export function accountHref(path: string, orgSlug?: string | null): string {
  if (!orgSlug) return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${ORG_PARAM}=${encodeURIComponent(orgSlug)}`;
}

/**
 * Resolve the organization slug for an account page.
 *
 * @param queryOrg   the raw `?org=` value, if the URL carried one
 * @param orders     the customer's orders — the newest one names the
 *                   tenant they last ordered from
 */
export function resolveOrgSlug(
  queryOrg?: string | null,
  orders?: Array<{ organization_slug?: string | null }> | null,
): string | null {
  const fromQuery =
    typeof queryOrg === "string" ? queryOrg.trim().replace(/^\/+|\/+$/g, "") : "";
  if (fromQuery) return fromQuery;

  for (const order of orders ?? []) {
    const slug = order?.organization_slug?.trim();
    if (slug) return slug;
  }

  return null;
}
