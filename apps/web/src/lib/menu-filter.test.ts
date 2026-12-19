import { test } from "node:test";
import assert from "node:assert/strict";

import {
  collectUsedDietaryTags,
  filterMenuCategories,
  isEditorialDuplicateTag,
} from "./menu-filter.ts";

const CATEGORIES = [
  {
    id: 1,
    name: "Kahveler",
    items: [
      {
        name: "Türk Kahvesi",
        description: "Geleneksel közde pişmiş kahve",
        ingredients: "Kahve çekirdeği, su",
        dietary_tags: ["vegan", "gluten_free"],
      },
      {
        name: "Iced Latte",
        description: "Soğuk süt ve espresso",
        ingredients: "Espresso, inek sütü, buz",
        dietary_tags: ["vegetarian", "popular"],
      },
    ],
  },
  {
    id: 2,
    name: "Tatlılar",
    items: [
      {
        name: "Çilekli Tart",
        description: "Taze çilek ve krema",
        ingredients: "Buğday unu, ÇİLEK, tereyağı",
        dietary_tags: ["vegetarian", "new"],
      },
    ],
  },
];

const TAGS = [
  { code: "vegan" },
  { code: "vegetarian" },
  { code: "gluten_free" },
  { code: "keto" },
  { code: "popular" },
  { code: "new" },
];

test("collectUsedDietaryTags returns only tags used by dishes and excludes popular/new", () => {
  const used = collectUsedDietaryTags(CATEGORIES, TAGS).map((t) => t.code);
  assert.deepEqual(used, ["vegan", "vegetarian", "gluten_free"]);
});

test("filterMenuCategories handles Turkish case folding across name, description, and ingredients", () => {
  const byName = filterMenuCategories(CATEGORIES, { query: "kahve", locale: "tr" });
  assert.equal(byName.length, 1);
  assert.deepEqual(
    byName[0].items.map((i) => i.name),
    ["Türk Kahvesi"],
  );

  // "çilek" must match uppercase "ÇİLEK" in ingredients with Turkish locale rules.
  const byIngredients = filterMenuCategories(CATEGORIES, {
    query: "çilek",
    locale: "tr",
  });
  assert.equal(byIngredients.length, 1);
  assert.deepEqual(
    byIngredients[0].items.map((i) => i.name),
    ["Çilekli Tart"],
  );

  const byTurkishI = filterMenuCategories(CATEGORIES, { query: "İCE", locale: "tr" });
  assert.equal(byTurkishI.length, 1);
  assert.equal(byTurkishI[0].items[0].name, "Iced Latte");
});

test("filterMenuCategories applies AND semantics for dietary tags and drops empty categories", () => {
  const veganAndGf = filterMenuCategories(CATEGORIES, {
    activeTags: ["vegan", "gluten_free"],
  });
  assert.equal(veganAndGf.length, 1);
  assert.deepEqual(
    veganAndGf[0].items.map((i) => i.name),
    ["Türk Kahvesi"],
  );

  const veg = filterMenuCategories(CATEGORIES, { activeTags: ["vegetarian"] });
  assert.equal(veg.length, 2);
  assert.deepEqual(
    veg.map((c) => c.items.map((i) => i.name)),
    [["Iced Latte"], ["Çilekli Tart"]],
  );
});

test("filterMenuCategories returns empty array when nothing matches", () => {
  const none = filterMenuCategories(CATEGORIES, {
    query: "sushi",
    activeTags: ["vegan"],
  });
  assert.deepEqual(none, []);
});

test("isEditorialDuplicateTag flags a dietary tag only when its badge is also on the card", () => {
  // The badge is on the card → the chip would repeat the same word.
  assert.equal(isEditorialDuplicateTag("popular", { is_popular: true }), true);
  assert.equal(isEditorialDuplicateTag("new", { is_new: true }), true);

  // The tag exists but the badge does not → the chip carries the only
  // mention, so it has to stay.
  assert.equal(isEditorialDuplicateTag("popular", { is_popular: false }), false);
  assert.equal(isEditorialDuplicateTag("new", {}), false);

  // Real dietary tags are never editorial duplicates.
  assert.equal(isEditorialDuplicateTag("vegan", { is_popular: true }), false);
  assert.equal(isEditorialDuplicateTag("gluten_free", { is_new: true }), false);
});
