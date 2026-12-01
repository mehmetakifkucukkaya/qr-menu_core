import { test } from "node:test";
import assert from "node:assert/strict";

import { getPublicCopy } from "./public-i18n.ts";

test("Turkish copy preserves exact E2E selector labels", () => {
  const tr = getPublicCopy("tr");
  assert.equal(tr.selectLanguage, "Dil seçimi");
  assert.equal(tr.addToCart, "Sepete Ekle");
  assert.equal(tr.addToCartItem("Türk Kahvesi"), "Sepete Ekle: Türk Kahvesi");
  assert.equal(tr.myCart, "Sepetim");
  assert.equal(tr.myCartWithCount(2), "Sepetim — 2 ürün");
  assert.equal(tr.placeOrder, "Sipariş Ver");
  assert.equal(tr.badgeFeatured, "İmza");
  assert.equal(tr.badgePopular, "Popüler");
  assert.equal(tr.badgeNew, "Yeni");
  assert.equal(tr.containsPrefix, "İçerir:");
  assert.equal(tr.directions, "Yol tarifi");
  assert.equal(tr.call, "Ara");
});

test("English copy returns localized labels and pluralization", () => {
  const en = getPublicCopy("en");
  assert.equal(en.selectLanguage, "Select language");
  assert.equal(en.addToCart, "Add to Cart");
  assert.equal(en.myCart, "My Cart");
  assert.equal(en.myCartWithCount(1), "My Cart — 1 item");
  assert.equal(en.myCartWithCount(3), "My Cart — 3 items");
  assert.equal(en.placeOrder, "Place Order");
  assert.equal(en.badgeFeatured, "Signature");
  assert.equal(en.badgePopular, "Popular");
  assert.equal(en.badgeNew, "New");
  assert.equal(en.containsPrefix, "Contains:");
  assert.equal(en.directions, "Directions");
  assert.equal(en.call, "Call");
});

test("unknown or missing locale falls back to Turkish", () => {
  assert.equal(getPublicCopy(undefined).myCart, "Sepetim");
  assert.equal(getPublicCopy(null).myCart, "Sepetim");
  assert.equal(getPublicCopy("de").myCart, "Sepetim");
});
