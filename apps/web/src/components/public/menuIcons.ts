import {
  Bean,
  Egg,
  Fish,
  Flame,
  Leaf,
  Milk,
  Nut,
  Salad,
  ShieldCheck,
  Shell,
  Sparkles,
  Sprout,
  Star,
  Wheat,
  type LucideIcon,
} from "lucide-react";

/**
 * Backend icon slugs → Lucide components.
 *
 * The allergen / dietary payloads carry a slug ("wheat", "leaf", ...). They
 * used to be rendered as emoji, which broke two design rules at once: the
 * guardrails forbid emoji as UI icons, and emoji ignore the tenant palette.
 * Lucide outline icons keep the 1.75 px stroke language of the rest of the UI.
 */
const ALLERGEN_ICONS: Record<string, LucideIcon> = {
  wheat: Wheat,
  milk: Milk,
  nut: Nut,
  egg: Egg,
  bean: Bean,
  fish: Fish,
  shell: Shell,
  seed: Sprout,
};

const DIETARY_ICONS: Record<string, LucideIcon> = {
  leaf: Leaf,
  salad: Salad,
  flame: Flame,
  star: Star,
  sparkles: Sparkles,
  shield: ShieldCheck,
};

/** Icon for an allergen slug; falls back to a neutral leaf. */
export function allergenIcon(slug?: string | null): LucideIcon {
  return (slug && ALLERGEN_ICONS[slug]) || Leaf;
}

/** Icon for a dietary tag slug; falls back to a neutral leaf. */
export function dietaryIcon(slug?: string | null): LucideIcon {
  return (slug && DIETARY_ICONS[slug]) || Leaf;
}
