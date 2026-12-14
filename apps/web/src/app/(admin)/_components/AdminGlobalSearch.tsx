"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

import { ADMIN_NAV_GROUPS } from "./AdminNav";
import { filterNavGroups, type UiRole } from "@/lib/roles";
import type { FeatureFlags } from "@/types/public";

interface AdminGlobalSearchProps {
  role: UiRole;
  features?: FeatureFlags | null;
}

/**
 * AdminGlobalSearch — the top bar's quick jump ("Menü, ürün, QR kodu ara…").
 *
 * The reference design (Stitch) puts a global search field in the admin top
 * bar. There is no cross-module search endpoint on the backend yet, so instead
 * of a dead field this searches the admin's own information architecture: the
 * same nav list the sidebar renders, filtered by the signed-in role and the
 * tenant's plan flags. It answers "where do I go for X?" in one keystroke and
 * keeps every result a real, reachable page.
 */
export function AdminGlobalSearch({ role, features }: AdminGlobalSearchProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const items = useMemo(() => {
    const groups = filterNavGroups(ADMIN_NAV_GROUPS, role, features);
    return groups.flatMap((group) =>
      group.items.map((item) => ({
        href: item.href,
        label: item.label,
        group: group.label ?? "Genel",
      })),
    );
  }, [role, features]);

  const results = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr-TR");
    if (!q) return [];
    return items
      .filter((item) => item.label.toLocaleLowerCase("tr-TR").includes(q))
      .slice(0, 6);
  }, [items, query]);

  // Close the popover when the click lands outside the field.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  function go(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  return (
    <div ref={containerRef} className="relative hidden w-full max-w-md lg:block">
      <label className="sr-only" htmlFor="admin-global-search">
        Menü, ürün, QR kodu ara
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-outline"
          aria-hidden
        />
        <input
          id="admin-global-search"
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              return;
            }
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((i) => Math.min(i + 1, results.length - 1));
              return;
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
              return;
            }
            if (event.key === "Enter" && results[active]) {
              event.preventDefault();
              go(results[active].href);
            }
          }}
          placeholder="Menü, ürün, QR kodu ara…"
          className="h-11 w-full rounded-xl border border-input bg-surface pl-10 pr-14 font-body text-sm text-on-surface placeholder:text-muted focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
        />
        <kbd
          aria-hidden
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-border bg-surface-low px-1.5 py-0.5 text-[10px] font-semibold text-muted"
        >
          ⌘K
        </kbd>
      </div>

      {open && query.trim() ? (
        <div
          role="listbox"
          aria-label="Arama sonuçları"
          className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-nav overflow-hidden rounded-2xl border border-border bg-surface shadow-lg"
        >
          {results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted">
              &quot;{query}&quot; için sonuç yok.
            </p>
          ) : (
            <ul>
              {results.map((item, index) => (
                <li key={item.href}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={index === active}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => go(item.href)}
                    className={
                      index === active
                        ? "flex w-full items-center justify-between gap-3 bg-surface-low px-4 py-2.5 text-left text-sm font-medium text-text"
                        : "flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm font-medium text-text hover:bg-surface-low"
                    }
                  >
                    <span className="truncate">{item.label}</span>
                    <span className="shrink-0 text-xs font-normal text-outline">
                      {item.group}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
