import type { PublicMenuAllergen, LocaleCode, Translation } from "@/types/menu";
import { pickTranslation } from "@/types/menu";
import { allergenIcon } from "./menuIcons";

interface AllergenBadgeProps {
  allergen: PublicMenuAllergen;
  locale: LocaleCode;
}

/**
 * AllergenBadge — small chip for a single allergen. Used inside
 * ItemDetailDrawer and ItemCard.
 *
 * The icon is the `icon` slug from the backend (e.g. "wheat", "milk") mapped
 * to a Lucide outline glyph. It used to be an emoji, which broke two rules of
 * the design system at once: emoji are not allowed as UI icons, and they
 * cannot follow the tenant palette.
 */
export function AllergenBadge({ allergen, locale }: AllergenBadgeProps) {
  const label = pickTranslation(allergen.name as Translation, locale);
  const Icon = allergenIcon(allergen.icon);
  return (
    <span
      title={label}
      aria-label={label}
      className="inline-flex items-center gap-1 rounded-pill bg-surface-low px-2.5 py-1 text-xs font-medium text-muted ring-1 ring-inset ring-border"
    >
      <Icon className="h-3.5 w-3.5 text-outline" aria-hidden />
      <span>{label}</span>
    </span>
  );
}
