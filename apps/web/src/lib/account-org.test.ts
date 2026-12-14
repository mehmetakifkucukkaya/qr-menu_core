import assert from "node:assert/strict";
import { test } from "node:test";

import { accountHref, resolveOrgSlug } from "./account-org";

test("accountHref keeps the tenant on a plain path", () => {
  assert.equal(
    accountHref("/account/loyalty", "modern-cafe"),
    "/account/loyalty?org=modern-cafe",
  );
});

test("accountHref returns the path untouched when there is no tenant", () => {
  assert.equal(accountHref("/account"), "/account");
  assert.equal(accountHref("/account", null), "/account");
  assert.equal(accountHref("/account", ""), "/account");
});

test("accountHref appends to a path that already has a query", () => {
  assert.equal(
    accountHref("/account/orders?page=2", "akdeniz-pide"),
    "/account/orders?page=2&org=akdeniz-pide",
  );
});

test("accountHref encodes the slug", () => {
  assert.equal(
    accountHref("/account", "kahve & kruvasyon"),
    "/account?org=kahve%20%26%20kruvasyon",
  );
});

test("resolveOrgSlug prefers the query parameter", () => {
  assert.equal(
    resolveOrgSlug("akdeniz-pide", [
      { organization_slug: "modern-cafe" },
    ]),
    "akdeniz-pide",
  );
});

test("resolveOrgSlug falls back to the newest order's tenant", () => {
  assert.equal(
    resolveOrgSlug(undefined, [
      { organization_slug: "akdeniz-pide" },
      { organization_slug: "modern-cafe" },
    ]),
    "akdeniz-pide",
  );
});

test("resolveOrgSlug skips orders without a tenant", () => {
  assert.equal(
    resolveOrgSlug("", [
      { organization_slug: null },
      { organization_slug: "  " },
      { organization_slug: "modern-cafe" },
    ]),
    "modern-cafe",
  );
});

test("resolveOrgSlug returns null when the tenant is unknown", () => {
  // The magic-link flow lands on /account without a parameter; a customer
  // who never ordered has no tenant, and guessing one would show another
  // business' loyalty balance.
  assert.equal(resolveOrgSlug(undefined, []), null);
  assert.equal(resolveOrgSlug(undefined, null), null);
  assert.equal(resolveOrgSlug("   ", []), null);
});
