import type { UiRole } from "@/lib/roles";
import type { FeatureFlags } from "@/types/public";
import { AdminNavList } from "./AdminNav";
import { AdminAccountLinks, AdminBrand } from "./AdminSidebarParts";

interface AdminSidebarProps {
  /** The signed-in role - decides which links are listed. */
  role: UiRole;
  /** Tenant plan feature flags - hides modules disabled on the plan. */
  features?: FeatureFlags | null;
  /** Display name for the sidebar brand area. */
  businessName: string;
  businessLogo?: string | null;
  businessSlug?: string | null;
  /** Logout form action — server-issued POST. */
  logoutAction: (formData: FormData) => void;
}

/**
 * AdminSidebar — the desktop left rail (hidden below `md`, where the header's
 * menu button opens the same navigation as a drawer).
 *
 * It is pinned to the viewport height (`sticky` + `h-screen`): the nav scrolls
 * on its own if it is ever taller than the screen, and the account links stay
 * in reach instead of sinking to the bottom of a long page.
 */
export function AdminSidebar({
  role,
  features,
  businessName,
  businessLogo,
  businessSlug,
  logoutAction,
}: AdminSidebarProps) {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border/80 bg-surface md:flex">
      <div className="border-b border-border/70 px-4 py-4">
        <AdminBrand businessName={businessName} businessLogo={businessLogo} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <AdminNavList role={role} features={features} />
      </div>

      <div className="border-t border-border/70 p-3">
        <AdminAccountLinks
          businessSlug={businessSlug}
          logoutAction={logoutAction}
        />
      </div>
    </aside>
  );
}
