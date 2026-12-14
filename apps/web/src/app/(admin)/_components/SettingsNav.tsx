import Link from "next/link";

/**
 * SettingsNav — the section switcher for the account/settings area.
 *
 * Every entry points at a page that already exists in the admin app, so the
 * nav is a shortcut instead of a placeholder. The reference design groups
 * the account area under a single "Ayarlar" heading; we keep the same
 * grouping but as real links (İşletme, Tema, Plan & Limitler, Ekip,
 * Müsaitlik).
 */
const SECTIONS = [
  { href: "/admin/business", label: "İşletme" },
  { href: "/admin/theme", label: "Tema" },
  { href: "/admin/billing", label: "Plan & Limitler" },
  { href: "/admin/team", label: "Ekip" },
] as const;

export function SettingsNav({ current }: { current: string }) {
  return (
    <nav
      aria-label="Ayarlar bölümleri"
      className="-mx-1 overflow-x-auto border-b border-border"
    >
      <ul className="flex min-w-max gap-x-1">
        {SECTIONS.map((section) => {
          const active = current === section.href;
          return (
            <li key={section.href}>
              <Link
                href={section.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-t-lg border-b-2 px-3 pb-2 text-sm font-semibold transition ${
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-muted hover:text-text"
                }`}
              >
                {section.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
