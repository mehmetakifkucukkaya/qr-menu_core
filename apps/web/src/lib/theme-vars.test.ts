import { test } from "node:test";
import assert from "node:assert/strict";

import { parseHex, readableOn, themeVars } from "./theme-vars.ts";

test("null or undefined theme returns an empty object", () => {
  assert.deepEqual(themeVars(null), {});
  assert.deepEqual(themeVars(undefined), {});
});

test("parseHex handles 6-digit, 3-digit, and invalid hex values", () => {
  assert.deepEqual(parseHex("#8B1E3F"), [139, 30, 63]);
  assert.deepEqual(parseHex("abc"), [170, 187, 204]);
  assert.equal(parseHex("not-a-hex"), null);
  assert.equal(parseHex("#12"), null);
});

test("readableOn picks white on dark backgrounds and ink on light ones", () => {
  assert.deepEqual(readableOn([42, 68, 54]), [255, 255, 255]);
  assert.deepEqual(readableOn([245, 220, 120]), [26, 30, 33]);
});

test("themeVars derives foreground and soft tints for custom primary/secondary", () => {
  const vars = themeVars({
    primary_color: "#8B1E3F",
    secondary_color: "#D97706",
    background_color: "#FFFFFF",
    text_color: "#111827",
  });

  assert.equal(vars["--color-primary"], "139 30 63");
  assert.equal(vars["--color-primary-foreground"], "255 255 255");
  assert.equal(vars["--color-secondary"], "217 119 6");
  assert.equal(vars["--color-background"], "255 255 255");
  assert.equal(vars["--color-text"], "17 24 39");
  assert.ok(vars["--color-primary-soft"]);
  assert.notEqual(vars["--color-primary-soft"], "232 240 235");
  assert.ok(vars["--color-secondary-soft"]);
  assert.notEqual(vars["--color-secondary-soft"], "249 236 228");
});
