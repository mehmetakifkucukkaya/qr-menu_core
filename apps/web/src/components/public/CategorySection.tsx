import { SmartImage } from "@/components/ui/SmartImage";
import { getPublicCopy } from "@/lib/public-i18n";
import type {
  LocaleCode,
  PublicMenuAllergen,
  PublicMenuCategory,
  PublicMenuDietaryTag,
  PublicMenuItem,
} from "@/types/menu";
import { ItemCard } from "./ItemCard";

interface CategorySectionProps {
  category: PublicMenuCategory;
  locale?: LocaleCode;
  onItemSelect?: (item: PublicMenuItem) => void;
  allergenNames?: Record<string, string>;
  allergens?: PublicMenuAllergen[];
  dietaryTags?: PublicMenuDietaryTag[];
}

/**
 * CategorySection — anchor target for the category chips / rail, plus the
 * section heading and its list of dishes. A category that has a photo shows it
 * as a banner above the heading; the photo is optional, like every image.
 *
 * The heading follows the Velouté reference: the category name in Playfair,
 * the item count next to it as muted copy, and a hairline rule underneath.
 * The rows below are separated by hairlines instead of card frames, so the
 * whole menu reads as one continuous list on a phone.
 *
 * `id="category-{slug}"` makes direct hash links work; `useCategorySpy` reads
 * the same ids for the active-chip highlight. The landing offset under the
 * sticky header + chip row comes from `scroll-padding-top` on <html>
 * (globals.css), so no per-section scroll margin is needed.
 */
export function CategorySection({
  category,
  locale = "tr",
  onItemSelect,
  allergenNames,
  allergens = [],
  dietaryTags = [],
}: CategorySectionProps) {
  if (category.items.length === 0) return null;
  const copy = getPublicCopy(locale);

  return (
    <section
      id={`category-${category.slug}`}
      data-category-anchor={category.slug}
      aria-labelledby={`category-${category.slug}-title`}
    >
      {/* Optional category photo. It is a banner, so a photo that cannot be
          loaded is dropped entirely instead of leaving an empty frame. */}
      {category.image ? (
        <SmartImage
          src={category.image}
          alt=""
          aria-hidden
          hideOnError
          wrapperClassName="mb-4 h-28 w-full rounded-2xl ring-1 ring-black/5 sm:h-36"
        />
      ) : null}

      <header className="mb-1">
        <div className="flex items-baseline gap-3">
          <h2
            id={`category-${category.slug}-title`}
            className="font-heading text-2xl font-semibold tracking-tight text-text sm:text-[1.75rem]"
          >
            {category.name}
          </h2>
          <span className="text-sm tabular-nums text-muted">
            {copy.itemCount(category.items.length)}
          </span>
        </div>
        {category.description ? (
          <p className="mt-1.5 line-clamp-2 max-w-prose text-sm text-muted">
            {category.description}
          </p>
        ) : null}
      </header>

      <ul className="divide-y divide-border/70">
        {category.items.map((item) => (
          <li key={item.id}>
            <ItemCard
              item={item}
              category={category}
              locale={locale}
              onSelect={onItemSelect}
              allergenNames={allergenNames}
              allergens={allergens}
              dietaryTags={dietaryTags}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
