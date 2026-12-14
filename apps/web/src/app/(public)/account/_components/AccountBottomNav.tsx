"use client";

/**
 * AccountBottomNav — the account's own navigation, pinned to the bottom of the
 * screen like the menu's dock: the four places a customer goes to (profile,
 * orders, loyalty, out). On a phone this is the only navigation that fits.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, LogOut, Receipt, User } from "lucide-react";

import { accountHref } from "@/lib/account-org";

import { LogoutButton } from "./LogoutButton";

interface NavItem {
  href: string;
  label: string;
  icon: typeof User;
}

const ITEMS: NavItem[] = [
  { href: "/account", label: "Profil", icon: User },
  { href: "/account/orders", label: "Siparişler", icon: Receipt },
  { href: "/account/loyalty", label: "Sadakat", icon: Award },
];

export function AccountBottomNav({ orgSlug }: { orgSlug?: string | null }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Hesap menüsü"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/80"
    >
      <div className="mx-auto flex max-w-2xl items-stretch justify-between gap-1 px-2 py-1.5">
        {ITEMS.map((item) => {
          const active =
            item.href === "/account"
              ? pathname === "/account"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={accountHref(item.href, orgSlug)}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold transition ${
                active ? "bg-primary-soft text-primary" : "text-muted hover:text-text"
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden />
              {item.label}
            </Link>
          );
        })}
        <LogoutButton
          label="Çıkış"
          variant="nav"
        />
      </div>
    </nav>
  );
}
