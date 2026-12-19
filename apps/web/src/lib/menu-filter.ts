/**
 * Pure filtering helpers for the public menu search + dietary tag chips.
 *
 * Kept dependency-free (no `@/` imports) so Node's `--import tsx --test`
 * runner can test it directly.
 */

export interface FilterableItem {
  name: string;
  description?: string | null;
  ingredients?: string | null;
  dietary_tags?: readonly string[];
}

export interface FilterableCategory<I extends FilterableItem = FilterableItem> {
  items: readonly I[];
}

export interface DietaryTagOption {
  code: string;
}

const EXCLUDED_TAG_CODES = new Set(["popular", "new"]);

/** The editorial flags a menu item carries, as they arrive in the public
 *  payload (`is_featured` / `is_popular` / `is_new`). */
export interface EditorialFlags {
  is_popular?: boolean;
  is_new?: boolean;
}

/** Dietary-tag code → the editorial flag that renders the SAME word on the
 *  card. The tenant's catalogue models "popular" / "new" both as a dietary
 *  tag and as an editorial flag, so an item can carry both at once. */
const EDITORIAL_TAG_FLAGS: Record<string, keyof EditorialFlags> = {
  popular: "is_popular",
  new: "is_new",
};

/**
 * True when the dietary tag would repeat an editorial badge that is
 * already on the card ("Popüler" next to "Popüler").
 *
 * Only the PAIR is a duplicate: a tenant can tag a dish "popular" without
 * raising the `is_popular` flag, and in that case the chip is the only
 * place the information appears — so it must stay.
 */
export function isEditorialDuplicateTag(
  code: string,
  flags: EditorialFlags,
): boolean {
  const flag = EDITORIAL_TAG_FLAGS[code];
  return flag !== undefined && flags[flag] === true;
}

/**
 * Return only dietary tags that actually appear on at least one dish in the
 * menu, excluding "popular" / "new" which are already surfaced as card badges.
 */
export function collectUsedDietaryTags<T extends DietaryTagOption>(
  categories: readonly FilterableCategory[],
  dietaryTags: readonly T[],
): T[] {
  const usedCodes = new Set<string>();
  for (const cat of categories) {
    for (const item of cat.items) {
      for (const code of item.dietary_tags ?? []) {
        if (!EXCLUDED_TAG_CODES.has(code)) {
          usedCodes.add(code);
        }
      }
    }
  }
  return dietaryTags.filter((tag) => usedCodes.has(tag.code));
}

export interface MenuFilterOptions {
  query?: string;
  activeTags?: readonly string[];
  locale?: string;
}

/**
 * Filter categories by search query (matched across name, description, and
 * ingredients with locale-aware case folding) and active dietary tag codes
 * (AND semantics). Empty categories are dropped from the result.
 */
export function filterMenuCategories<
  I extends FilterableItem,
  C extends FilterableCategory<I> & { items: I[] },
>(categories: readonly C[], options: MenuFilterOptions = {}): C[] {
  const rawQuery = (options.query ?? "").trim();
  const activeTags = options.activeTags ?? [];
  if (!rawQuery && activeTags.length === 0) {
    return [...categories];
  }

  const loc = options.locale === "en" ? "en-US" : "tr-TR";
  const needle = rawQuery.toLocaleLowerCase(loc);
  const needleEn = loc === "tr-TR" ? rawQuery.toLocaleLowerCase("en-US") : needle;

  const result: C[] = [];
  for (const category of categories) {
    const matched = category.items.filter((item) => {
      if (activeTags.length > 0) {
        const itemTags = item.dietary_tags ?? [];
        for (const tag of activeTags) {
          if (!itemTags.includes(tag)) return false;
        }
      }

      if (needle) {
        const rawHaystack = [
          item.name,
          item.description ?? "",
          item.ingredients ?? "",
        ].join("\n");
        const matchesPrimary = rawHaystack.toLocaleLowerCase(loc).includes(needle);
        const haystackEn =
          loc === "tr-TR" ? rawHaystack.toLocaleLowerCase("en-US") : "";
        const matchesAsciiI =
          loc === "tr-TR" &&
          (haystackEn.includes(needle) || haystackEn.includes(needleEn));
        if (!matchesPrimary && !matchesAsciiI) return false;
      }

      return true;
    });

    if (matched.length > 0) {
      result.push({ ...category, items: matched });
    }
  }

  return result;
}
