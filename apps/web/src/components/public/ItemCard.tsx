"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { Check, Flame, Minus, Plus, Sparkles, Star } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { SmartImage } from "@/components/ui/SmartImage";
import { useCartStore } from "@/lib/cart-store";
import { useFeatureFlag } from "@/lib/feature-flags";
import { formatPrice } from "@/lib/format";
import { isEditorialDuplicateTag } from "@/lib/menu-filter";
import { getPublicCopy } from "@/lib/public-i18n";
import type {
  LocaleCode,
  PublicMenuAllergen,
  PublicMenuCategory,
  PublicMenuDietaryTag,
  PublicMenuItem,
} from "@/types/menu";
import { AllergenBadge } from "./AllergenBadge";
import { DietaryTagBadge } from "./DietaryTagBadge";

interface ItemCardProps {
  item: PublicMenuItem;
  category: PublicMenuCategory;
  locale?: LocaleCode;
  /** Opens the detail sheet. */
  onSelect?: (item: PublicMenuItem) => void;
  /** allergen code → localised name (from the payload's allergen list). */
  allergenNames?: Record<string, string>;
  /** Full allergen metadata (icon + label) for the chip row. */
  allergens?: PublicMenuAllergen[];
  /** Full dietary metadata (icon + colour) for the chip row. */
  dietaryTags?: PublicMenuDietaryTag[];
}

/**
 * ItemCard — one dish, one row in the menu list (mobile first).
 *
 *   ┌────────┬──────────────────────────────────────────┐
 *   │        │ Türk Kahvesi                    ₺75,00   │
 *   │ photo  │ Orta kavrum, bol köpüklü…                 │
 *   │        │ [Vegan] [Süt içerir]              (+)     │
 *   └────────┴──────────────────────────────────────────┘
 *
 * The layout follows the Velouté reference (Stitch): the photo sits on the
 * LEFT, the price is right-aligned on the title line, the allergen / dietary
 * chips sit in a footer row and the add button occupies the right end of that
 * row. Rows are separated by a hairline instead of a card frame, so a long
 * menu reads as one continuous list on a phone.
 *
 * - The whole card opens the detail sheet through a real <button> inside the
 *   <h3> that is stretched over the row (`stretched-link`), so the row is
 *   reachable by keyboard and screen readers.
 * - A dish WITHOUT a photo keeps its slot empty but keeps the layout stable
 *   (the name still starts at the same x on every row).
 * - Add / stepper controls sit above the stretched link (`relative z-raised`)
 *   and keep a 44 px hit area.
 * - Heading level (h3) and the "Sepete Ekle" button name are relied on by the
 *   browser smoke tests (apps/web/e2e).
 */
export function ItemCard({
  item,
  category,
  locale = "tr",
  onSelect,
  allergenNames,
  allergens = [],
  dietaryTags = [],
}: ItemCardProps) {
  const copy = getPublicCopy(locale);
  const cartEnabled = useFeatureFlag("cart_enabled");

  const cartItem = useCartStore((s) =>
    s.items.find((i) => i.menuItemId === item.id),
  );
  const add = useCartStore((s) => s.add);
  const updateQuantity = useCartStore((s) => s.updateQuantity);

  const [justAdded, setJustAdded] = useState(false);
  const resetTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
    },
    [],
  );

  const handleAdd = () => {
    add(
      {
        menuItemId: item.id,
        name: item.name,
        price: item.price,
        currency: item.currency,
        image: item.image ?? null,
        categorySlug: category.slug,
      },
      1,
    );
    setJustAdded(true);
    if (resetTimer.current) window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setJustAdded(false), 900);
  };

  const handleInc = () => {
    if (cartItem) updateQuantity(item.id, cartItem.quantity + 1);
    else handleAdd();
  };
  const handleDec = () => {
    if (cartItem) updateQuantity(item.id, cartItem.quantity - 1);
  };

  const price = formatPrice(item.price, item.currency);
  const currentNum = Number.parseFloat(item.price);
  const compareNum = item.compare_at_price
    ? Number.parseFloat(item.compare_at_price)
    : Number.NaN;
  const hasCompare = Number.isFinite(compareNum) && compareNum > currentNum;
  const comparePrice = hasCompare
    ? formatPrice(item.compare_at_price!, item.currency)
    : null;
  const discountPct =
    hasCompare && compareNum > 0
      ? Math.round((1 - currentNum / compareNum) * 100)
      : 0;

  const hasImage = Boolean(item.image);
  const allergenLabels = (item.allergens ?? []).map(
    (code) => allergenNames?.[code] ?? code,
  );

  // Chip row: the tenant's dietary tags and allergens first (they are the
  // information a guest scans for), then the editorial badges.
  // The catalogue also exposes "popular" / "new" as dietary tags; when the
  // matching editorial badge is on the card the chip would print the same
  // word twice ("Popüler" next to "Popüler"), so it is dropped here.
  const itemDietary = dietaryTags.filter(
    (tag) =>
      (item.dietary_tags ?? []).includes(tag.code) &&
      !isEditorialDuplicateTag(tag.code, item),
  );
  const itemAllergens = allergens.filter((allergen) =>
    (item.allergens ?? []).includes(allergen.code),
  );
  const hasBadges = item.is_featured || item.is_popular || item.is_new;
  const hasChips =
    itemDietary.length > 0 || itemAllergens.length > 0 || hasBadges;

  const control = cartEnabled ? (
    <AddControl
      name={item.name}
      quantity={cartItem?.quantity ?? 0}
      justAdded={justAdded}
      locale={locale}
      onAdd={handleAdd}
      onInc={handleInc}
      onDec={handleDec}
    />
  ) : null;

  return (
    <article
      className={clsx(
        "group relative flex gap-3.5 py-4 sm:gap-5 sm:py-5",
        "has-[.stretched-link:focus-visible]:rounded-xl has-[.stretched-link:focus-visible]:ring-2 has-[.stretched-link:focus-visible]:ring-primary",
      )}
    >
      {/* Photo on the left — 88 px on a phone, 96 px from sm up. */}
      <div className="relative z-raised h-[5.5rem] w-[5.5rem] shrink-0 sm:h-24 sm:w-24">
        {hasImage ? (
          <SmartImage
            src={item.image}
            alt=""
            aria-hidden
            thumbnail
            wrapperClassName="h-full w-full rounded-xl shadow-xs ring-1 ring-inset ring-black/10"
            className="transition-transform duration-500 ease-out-expo group-hover:scale-105"
          />
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Title line: name on the left, price right-aligned. */}
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-heading text-[1.0625rem] font-semibold leading-snug text-text sm:text-lg">
            <button
              type="button"
              onClick={() => onSelect?.(item)}
              aria-haspopup="dialog"
              className="stretched-link line-clamp-2 cursor-pointer text-left focus-visible:outline-none"
            >
              {item.name}
            </button>
          </h3>
          <div className="flex shrink-0 items-baseline gap-2">
            {comparePrice ? (
              <s className="text-xs tabular-nums text-outline sm:text-sm">
                {comparePrice}
              </s>
            ) : null}
            <span className="font-heading text-lg font-semibold tabular-nums text-primary">
              {price}
            </span>
          </div>
        </div>

        {item.description ? (
          <p className="mt-1 line-clamp-2 text-sm leading-5 text-muted">
            {item.description}
          </p>
        ) : null}

        {item.calories || item.spice_level > 0 ? (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-outline">
            {item.spice_level > 0 ? (
              <span className="inline-flex items-center gap-0.5 font-medium text-secondary">
                <Flame className="h-3 w-3" aria-hidden />
                <span className="sr-only">{copy.spiceLevel(item.spice_level)}</span>
              </span>
            ) : null}
            {item.calories ? <span>{Math.round(item.calories)} kcal</span> : null}
          </p>
        ) : null}

        {/* Footer row: chips on the left, the add control on the right. */}
        <div className="mt-2.5 flex items-end justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {itemDietary.map((tag) => (
              <DietaryTagBadge key={tag.code} tag={tag} locale={locale} compact />
            ))}
            {itemAllergens.map((allergen) => (
              <AllergenBadge
                key={allergen.code}
                allergen={allergen}
                locale={locale}
              />
            ))}
            {item.is_featured ? (
              <Badge tone="primary" icon={<Star className="h-3 w-3" aria-hidden />}>
                {copy.badgeFeatured}
              </Badge>
            ) : null}
            {item.is_popular ? (
              <Badge tone="warm" icon={<Flame className="h-3 w-3" aria-hidden />}>
                {copy.badgePopular}
              </Badge>
            ) : null}
            {item.is_new ? (
              <Badge
                tone="success"
                icon={<Sparkles className="h-3 w-3" aria-hidden />}
              >
                {copy.badgeNew}
              </Badge>
            ) : null}
            {!hasChips && allergenLabels.length > 0 ? (
              <span className="text-xs text-outline">
                {copy.containsPrefix} {allergenLabels.slice(0, 3).join(", ")}
              </span>
            ) : null}
          </div>

          {control ? <div className="relative z-raised shrink-0">{control}</div> : null}
        </div>
      </div>
    </article>
  );
}

/* ── Add button / quantity stepper ─────────────────────────────────────── */

interface AddControlProps {
  name: string;
  quantity: number;
  justAdded: boolean;
  locale: LocaleCode;
  onAdd: () => void;
  onInc: () => void;
  onDec: () => void;
}

function AddControl({
  name,
  quantity,
  justAdded,
  locale,
  onAdd,
  onInc,
  onDec,
}: AddControlProps) {
  const copy = getPublicCopy(locale);

  if (quantity > 0) {
    return (
      <div
        role="group"
        aria-label={copy.itemQuantity(name)}
        className="flex h-11 items-center rounded-pill bg-surface shadow-sm ring-1 ring-border-strong animate-pop"
      >
        <button
          type="button"
          onClick={onDec}
          aria-label={copy.decrease}
          className="relative flex h-11 w-11 items-center justify-center rounded-full text-primary transition hover:bg-surface-low active:scale-90 before:absolute before:-inset-1 before:content-['']"
        >
          <Minus className="h-4 w-4" aria-hidden />
        </button>
        <span
          aria-live="polite"
          className="min-w-[1.25rem] text-center text-sm font-bold tabular-nums text-text"
        >
          {quantity}
        </span>
        <button
          type="button"
          onClick={onInc}
          aria-label={copy.increase}
          className="relative flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:bg-primary/90 active:scale-90 before:absolute before:-inset-1 before:content-['']"
        >
          <Plus className="h-4 w-4" aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onAdd}
      aria-label={copy.addToCartItem(name)}
      className={clsx(
        "relative flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm",
        "transition duration-200 hover:bg-primary/90 hover:shadow-md active:scale-90",
        "before:absolute before:-inset-1 before:content-['']",
        justAdded && "animate-pop",
      )}
    >
      {justAdded ? (
        <Check className="h-5 w-5" aria-hidden />
      ) : (
        <Plus className="h-5 w-5" aria-hidden />
      )}
    </button>
  );
}
