"use client";

import clsx from "clsx";
import { Leaf, Search, X } from "lucide-react";

import { getPublicCopy } from "@/lib/public-i18n";
import type { LocaleCode, PublicMenuDietaryTag, Translation } from "@/types/menu";
import { pickTranslation } from "@/types/menu";

interface MenuFilterBarProps {
  query: string;
  onQueryChange: (next: string) => void;
  tags: PublicMenuDietaryTag[];
  activeTags: string[];
  onToggleTag: (code: string) => void;
  onClearAll: () => void;
  locale: LocaleCode;
  totalMatches: number;
  hasActiveFilters: boolean;
}

/**
 * MenuFilterBar — lightweight client-side search + real dietary tag filter
 * chips above the public menu sections. Only displays tags that exist on the
 * tenant's published dishes.
 */
export function MenuFilterBar({
  query,
  onQueryChange,
  tags,
  activeTags,
  onToggleTag,
  onClearAll,
  locale,
  totalMatches,
  hasActiveFilters,
}: MenuFilterBarProps) {
  const copy = getPublicCopy(locale);

  return (
    <div className="mb-6 flex flex-col gap-3">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-outline"
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={copy.searchPlaceholder}
          aria-label={copy.searchLabel}
          className={clsx(
            "no-zoom h-11 w-full rounded-2xl bg-surface/95 pl-10 pr-10 text-text placeholder:text-outline",
            "shadow-xs ring-1 ring-border-strong/80 transition-[box-shadow,background-color,border-color] duration-200 focus:bg-surface focus:shadow-md focus:outline-none focus:ring-2 focus:ring-primary/60",
          )}
        />
        {query ? (
          <button
            type="button"
            onClick={() => onQueryChange("")}
            aria-label={copy.clearSearch}
            className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-outline transition hover:bg-surface-low hover:text-text"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
      </div>

      {tags.length > 0 ? (
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          {tags.map((tag) => {
            const active = activeTags.includes(tag.code);
            const label = pickTranslation(tag.name as Translation, locale) || tag.code;
            return (
              <button
                key={tag.code}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleTag(tag.code)}
                className={clsx(
                  "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-pill px-3.5 text-xs font-semibold transition duration-150",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-surface text-muted shadow-xs ring-1 ring-border/80 hover:bg-surface-low hover:text-text",
                )}
              >
                <Leaf className="h-3.5 w-3.5" aria-hidden />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {hasActiveFilters ? (
        <div className="flex items-center justify-between gap-3 text-xs text-muted">
          <span role="status" className="tabular-nums">
            {copy.showingResults(totalMatches)}
          </span>
          <button
            type="button"
            onClick={onClearAll}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            {copy.clearFilters}
          </button>
        </div>
      ) : null}
    </div>
  );
}
