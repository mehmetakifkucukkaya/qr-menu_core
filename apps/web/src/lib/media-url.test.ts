/**
 * Unit tests for `lib/media-url.ts`.
 *
 * Run via: cd apps/web && npm run test:media-url
 *
 * The rule under test: only a loopback host with a `/media/` path is rewritten
 * to a same-origin path (those URLs cannot work for anyone but the machine that
 * created them). Everything else must come back exactly as it went in.
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import { absoluteMediaUrl, mediaSrc, thumbnailSrc } from "./media-url.ts";

test("empty input gives null", () => {
  assert.equal(mediaSrc(null), null);
  assert.equal(mediaSrc(undefined), null);
  assert.equal(mediaSrc(""), null);
});

test("relative paths, data and blob URLs are untouched", () => {
  assert.equal(mediaSrc("/media/tenants/cafe/image/a.jpg"), "/media/tenants/cafe/image/a.jpg");
  assert.equal(mediaSrc("data:image/svg+xml;base64,AAAA"), "data:image/svg+xml;base64,AAAA");
  assert.equal(mediaSrc("blob:http://localhost:3000/1234"), "blob:http://localhost:3000/1234");
});

test("a loopback origin on a /media/ path becomes a same-origin path", () => {
  assert.equal(
    mediaSrc("http://localhost:3000/media/uploads/1/abc-test.jpg"),
    "/media/uploads/1/abc-test.jpg",
  );
  assert.equal(
    mediaSrc("http://127.0.0.1:8000/media/tenants/cafe/image/a.jpg?v=2"),
    "/media/tenants/cafe/image/a.jpg?v=2",
  );
  assert.equal(mediaSrc("http://[::1]:8000/media/x.png"), "/media/x.png");
});

test("a loopback host with a path outside /media/ is left alone", () => {
  assert.equal(mediaSrc("http://localhost:3000/demo-assets/logo.webp"), "http://localhost:3000/demo-assets/logo.webp");
});

test("real hostnames are never rewritten, even on a /media/ path", () => {
  // The production origin and a CDN may legitimately carry /media/.
  assert.equal(mediaSrc("https://menu.example.com/media/a.jpg"), "https://menu.example.com/media/a.jpg");
  assert.equal(mediaSrc("https://cdn.example.com/media/a.jpg"), "https://cdn.example.com/media/a.jpg");
  assert.equal(mediaSrc("https://pub-abc.r2.dev/tenants/x/a.jpg"), "https://pub-abc.r2.dev/tenants/x/a.jpg");
});

test("look-alike hosts are not mistaken for loopback", () => {
  assert.equal(
    mediaSrc("http://localhost.evil.example/media/a.jpg"),
    "http://localhost.evil.example/media/a.jpg",
  );
  assert.equal(
    mediaSrc("http://127.0.0.1.evil.example/media/a.jpg"),
    "http://127.0.0.1.evil.example/media/a.jpg",
  );
});

test("garbage that is not a URL comes back unchanged", () => {
  assert.equal(mediaSrc("not a url"), "not a url");
});

test("absoluteMediaUrl resolves relative paths against the site origin", () => {
  assert.equal(
    absoluteMediaUrl("https://menu.example.com/", "/media/tenants/cafe/image/a.jpg"),
    "https://menu.example.com/media/tenants/cafe/image/a.jpg",
  );
  // A dev URL is first made relative, then resolved against the real origin.
  assert.equal(
    absoluteMediaUrl("https://menu.example.com", "http://localhost:3000/media/uploads/1/a.jpg"),
    "https://menu.example.com/media/uploads/1/a.jpg",
  );
  assert.equal(
    absoluteMediaUrl("https://menu.example.com", "https://cdn.example.com/a.jpg"),
    "https://cdn.example.com/a.jpg",
  );
  assert.equal(absoluteMediaUrl("https://menu.example.com", null), null);
});

const HEX = "0a1b2c3d4e5f60718293a4b5c6d7e8f9";

test("a processed upload has a .thumb companion next to it", () => {
  assert.equal(
    thumbnailSrc(`/media/tenants/modern-cafe/image/${HEX}.jpg`),
    `/media/tenants/modern-cafe/image/${HEX}.thumb.jpg`,
  );
  assert.equal(
    thumbnailSrc(`/media/tenants/modern-cafe/image/${HEX}.png`),
    `/media/tenants/modern-cafe/image/${HEX}.thumb.png`,
  );
  assert.equal(
    thumbnailSrc(`/media/tenants/modern-cafe/image/${HEX}.webp`),
    `/media/tenants/modern-cafe/image/${HEX}.thumb.webp`,
  );
  assert.equal(
    thumbnailSrc(`/media/tenants/modern-cafe/image/${HEX.toUpperCase()}.JPEG`),
    `/media/tenants/modern-cafe/image/${HEX.toUpperCase()}.thumb.JPEG`,
  );
});

test("the thumbnail of a loopback-origin or CDN URL keeps its host and query", () => {
  assert.equal(
    thumbnailSrc(`http://localhost:3000/media/tenants/cafe/image/${HEX}.jpg`),
    `/media/tenants/cafe/image/${HEX}.thumb.jpg`,
  );
  assert.equal(
    thumbnailSrc(`https://cdn.example.com/media/tenants/cafe/image/${HEX}.jpg?v=2`),
    `https://cdn.example.com/media/tenants/cafe/image/${HEX}.thumb.jpg?v=2`,
  );
  assert.equal(
    thumbnailSrc(`https://pub-abc.r2.dev/tenants/cafe/image/${HEX}.png`),
    `https://pub-abc.r2.dev/tenants/cafe/image/${HEX}.thumb.png`,
  );
});

test("anything that is not a processed upload has no thumbnail", () => {
  for (const url of [
    null,
    undefined,
    "",
    "/media/uploads/1/abc-test.jpg", // legacy upload: stored untouched
    "http://localhost:3000/media/uploads/1/abc-test.jpg",
    `/media/tenants/cafe/image/${HEX}.thumb.jpg`, // already a thumbnail
    `/media/tenants/cafe/video/${HEX}.jpg`, // not the image folder
    "/media/tenants/cafe/image/not-a-uuid.jpg", // not a 32-hex name
    `/media/tenants/cafe/image/${HEX}.gif`, // not a processed format
    `/media/tenants/cafe/image/${HEX}`, // no extension
    "data:image/svg+xml;base64,AAAA",
    "blob:http://localhost:3000/1234",
  ]) {
    assert.equal(thumbnailSrc(url), null, String(url));
  }
});

test("a demo photograph has a companion in the thumb folder", () => {
  assert.equal(
    thumbnailSrc("/demo-assets/menu/latte.webp"),
    "/demo-assets/menu/thumb/latte.webp",
  );
  assert.equal(
    thumbnailSrc("/demo-assets/menu/turk-kahvesi.webp?v=2"),
    "/demo-assets/menu/thumb/turk-kahvesi.webp?v=2",
  );
});

test("a demo companion is not asked for a companion of its own", () => {
  assert.equal(thumbnailSrc("/demo-assets/menu/thumb/latte.webp"), null);
  // The cover photo and the logo live in another folder: they have no small
  // version, and the hero shows them at full size anyway.
  assert.equal(thumbnailSrc("/demo-assets/brand/cover-cafe.webp"), null);
  assert.equal(thumbnailSrc("/demo-assets/brand/logo.webp"), null);
});
