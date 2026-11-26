import fs from "node:fs";
import path from "node:path";

import type { Page } from "@playwright/test";

import {
  API_ORIGIN,
  MEDIA_DIR,
  clickCentered,
  expect,
  loadedImageWidth,
  loginAsAdmin,
  makePng,
  test,
} from "./support";

/**
 * Flow 8 - photos are optional.
 *
 * A business may add a photo to a product or to a category, or leave both out.
 * These flows walk the whole path a photo takes: picked in the admin form ->
 * checked in the browser -> uploaded and resized by the backend -> saved with
 * the product -> served on the public menu. They run in order against the
 * harness's fresh `seed_demo` data (menu 1, category 1 "Kahveler"), whose
 * dishes now carry the demo photographs (D-051) — so every card here starts
 * out WITH a picture, and the flows below add and remove their own.
 *
 * The step that matters most is the last one: an uploaded picture must really
 * load on the public page. Outside production nothing but the web app answers
 * `/media/...`, and it used to answer 404 - the upload "worked" and the menu
 * showed no photo. `loadedImageWidth` fails on that, because a missing file
 * leaves `naturalWidth` at 0.
 */

const photoSection = (page: Page) => page.getByRole("region", { name: "Fotoğraf", exact: true });
const categoryPhotoSection = (page: Page) =>
  page.getByRole("region", { name: "Kategori fotoğrafı", exact: true });

test.describe.serial("optional photos", () => {
  const productName = `E2E Fotoğraflı ${Date.now()}`;
  let editUrl = "";
  let cardPhotoSrc = ""; // what the public card loaded in 8a (the thumbnail), for 8b

  test("flow 8a: add a product photo - checked, uploaded, resized, shown on the public menu", async ({
    page,
  }) => {
    await loginAsAdmin(page);
    await page.goto("/admin/menus/1/categories/1/items/new");

    const section = photoSection(page);
    await expect(section.getByText("İsteğe bağlı")).toBeVisible();
    const fileInput = section.locator('input[type="file"]');

    // Refused in the browser, before anything is sent.
    await fileInput.setInputFiles({
      name: "menu.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4"),
    });
    await expect(section.getByRole("alert")).toContainText("JPG, PNG veya WEBP");
    await fileInput.setInputFiles({
      name: "buyuk.png",
      mimeType: "image/png",
      buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
    });
    await expect(section.getByRole("alert")).toContainText("en fazla 5 MB");
    await expect(section.locator("img")).toHaveCount(0);

    // A 2400 x 1600 photo is larger than anything a menu needs.
    await fileInput.setInputFiles({
      name: "tatli.png",
      mimeType: "image/png",
      buffer: makePng(2400, 1600),
    });
    await expect(section.getByRole("status")).toContainText("Fotoğraf yüklendi", { timeout: 30_000 });
    const preview = section.locator("img");
    // After the upload the preview is the file the SERVER hands out, not the local copy.
    await expect(preview).toHaveAttribute("src", /^\/media\/tenants\/.+\.png$/);
    await loadedImageWidth(preview);

    await page.getByRole("textbox", { name: /Ürün adı/ }).fill(productName);
    await page.getByRole("textbox", { name: "Fiyat", exact: true }).fill("55");
    await page.getByRole("button", { name: "Ürünü oluştur" }).click();
    await page.waitForURL(/\/items\/\d+\/edit$/);
    editUrl = page.url();

    // Saved with the product: the edit page loads it back from the stored item.
    await loadedImageWidth(photoSection(page).locator("img"));

    // The product list shows it as a thumbnail (the small companion file).
    await page.goto("/admin/menus/1/categories/1/items");
    const listPhoto = page.locator("tr").filter({ hasText: productName }).locator("img");
    await loadedImageWidth(listPhoto);
    await expect(listPhoto).toHaveAttribute("src", /\.thumb\.png$/);

    // And customers see it. A card is ~120 px wide, so it loads the ~400 px
    // companion file instead of the 1620 px one.
    await page.goto("/m/modern-cafe");
    const card = page.locator("article").filter({
      has: page.getByRole("heading", { level: 3, name: productName }),
    });
    const cardPhoto = card.locator("img");
    const thumbWidth = await loadedImageWidth(cardPhoto);
    expect(thumbWidth, "the card should load the thumbnail, not the full photo").toBeLessThanOrEqual(400);
    cardPhotoSrc = (await cardPhoto.getAttribute("src"))!;
    expect(cardPhotoSrc).toMatch(/^\/media\/tenants\/.+\.thumb\.png$/);

    // The detail sheet shows the photo flush with its top edge, with the close
    // button floating over it. (The button used to sit in the page flow: a blank
    // strip above the photo and the X half outside the sheet - a layout only a
    // dish WITH a photo ever reaches.)
    await clickCentered(card.getByRole("button", { name: productName, exact: true }));
    const sheet = page.getByRole("dialog", { name: productName });
    await expect(sheet).toBeVisible();
    // The sheet is large, so it loads the full file: 2400 px in, resized to fit within 1920 px.
    const heroPhoto = sheet.locator("img");
    const fullWidth = await loadedImageWidth(heroPhoto);
    expect(fullWidth, "the sheet should load the full photo").toBeGreaterThan(400);
    expect(fullWidth, "the 2400 px upload should have been resized").toBeLessThanOrEqual(1920);
    await expect(heroPhoto).not.toHaveAttribute("src", /\.thumb\./);
    const panel = (await sheet.locator(":scope > div").first().boundingBox())!;
    const hero = (await heroPhoto.boundingBox())!;
    const close = (await sheet.getByRole("button", { name: "Kapat" }).boundingBox())!;
    const slack = 1.5; // the sheet may still be easing in
    expect(Math.abs(hero.y - panel.y), "the photo starts at the sheet's top edge").toBeLessThanOrEqual(slack);
    expect(close.x, "close button inside the sheet (left)").toBeGreaterThanOrEqual(panel.x - slack);
    expect(close.x + close.width, "close button inside the sheet (right)").toBeLessThanOrEqual(panel.x + panel.width + slack);
    expect(close.y + close.height, "close button floats over the photo").toBeLessThanOrEqual(hero.y + hero.height);
    await sheet.getByRole("button", { name: "Kapat" }).click();
    await expect(sheet).toBeHidden();
  });

  test("flow 8b: if a thumbnail file is missing, the card shows the full photo instead", async ({
    page,
  }) => {
    // The backend writes the ~400 px companion next to the photo. It is a guess
    // about a file, so a card whose companion is gone must not show an empty tile.
    test.skip(!MEDIA_DIR, "needs the media folder of the harness's own backend");
    expect(cardPhotoSrc, "flow 8a must have loaded the card thumbnail").toMatch(/\.thumb\.png$/);
    const onDisk = path.join(MEDIA_DIR, cardPhotoSrc.replace(/^\/media\//, ""));
    expect(fs.existsSync(onDisk), "the harness backend writes thumbnails to its media folder").toBe(true);
    fs.rmSync(onDisk);

    await page.goto("/m/modern-cafe");
    const card = page.locator("article").filter({
      has: page.getByRole("heading", { level: 3, name: productName }),
    });
    const cardPhoto = card.locator("img");
    const width = await loadedImageWidth(cardPhoto);
    await expect(cardPhoto).not.toHaveAttribute("src", /\.thumb\./);
    expect(width, "the full photo took over from the missing thumbnail").toBeGreaterThan(400);
  });

  test("flow 8c: removing the photo leaves an ordinary text-only product", async ({ page }) => {
    expect(editUrl, "flow 8a must have created the product").not.toBe("");
    await loginAsAdmin(page);
    await page.goto(editUrl);

    const section = photoSection(page);
    await section.getByRole("button", { name: "Fotoğrafı kaldır" }).click();
    await expect(section.getByRole("status")).toContainText("Fotoğraf kaldırıldı");
    // The empty drop zone is back instead of a stale preview.
    await expect(section.getByText("Ürün fotoğrafı ekle")).toBeVisible();
    await expect(section.locator("img")).toHaveCount(0);

    await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
    await page.waitForURL(/\/categories\/1\/items$/);

    await page.goto("/m/modern-cafe");
    const card = page.locator("article").filter({
      has: page.getByRole("heading", { level: 3, name: productName }),
    });
    await expect(card).toContainText("₺55,00");
    await expect(card.locator("img")).toHaveCount(0);
  });

  test("flow 8d: a category photo is an optional banner above its title", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/admin/menus/1/categories/1/edit");

    const section = categoryPhotoSection(page);
    await expect(section.getByText("İsteğe bağlı")).toBeVisible();
    await section.locator('input[type="file"]').setInputFiles({
      name: "kahve.png",
      mimeType: "image/png",
      buffer: makePng(2400, 1000),
    });
    await expect(section.getByRole("status")).toContainText("Fotoğraf yüklendi", { timeout: 30_000 });
    await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
    await page.waitForURL(/\/categories\/1\/items$/);

    // The banner is the first thing inside the category's section.
    await page.goto("/m/modern-cafe");
    await loadedImageWidth(page.locator("#category-kahveler > div > img"));

    // Put the seed data back: no photo, no banner, the category still shows.
    await page.goto("/admin/menus/1/categories/1/edit");
    await categoryPhotoSection(page).getByRole("button", { name: "Fotoğrafı kaldır" }).click();
    await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
    await page.waitForURL(/\/categories\/1\/items$/);

    await page.goto("/m/modern-cafe");
    await expect(page.getByRole("heading", { level: 2, name: "Kahveler" })).toBeVisible();
    await expect(page.locator("#category-kahveler > div > img")).toHaveCount(0);
  });

  test("flow 8e: a refused upload says so and keeps the photo that was already there", async ({
    page,
  }) => {
    await loginAsAdmin(page);
    await page.goto("/admin/menus/1/categories/1/items/new");
    const section = photoSection(page);
    const fileInput = section.locator('input[type="file"]');

    await fileInput.setInputFiles({ name: "ilk.png", mimeType: "image/png", buffer: makePng(800, 600) });
    await expect(section.getByRole("status")).toContainText("Fotoğraf yüklendi", { timeout: 30_000 });
    const kept = await section.locator("img").getAttribute("src");
    expect(kept).toMatch(/^\/media\//);

    // The server turns the next file down (a 4xx: the guard treats 5xx as a bug).
    await page.route("**/api/v1/admin/media/upload/", (route) =>
      route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          error: { code: "media.invalid_image", message: "Dosya okunamadı. Başka bir fotoğraf deneyin." },
        }),
      }),
    );
    await fileInput.setInputFiles({ name: "ikinci.png", mimeType: "image/png", buffer: makePng(800, 600) });
    await expect(section.getByRole("alert")).toContainText("Dosya okunamadı");
    // Nothing was lost: the first photo is still the one that will be saved.
    await expect(section.locator("img")).toHaveAttribute("src", kept!);
    await expect(section.getByRole("button", { name: "Fotoğrafı kaldır" })).toBeVisible();
  });

  test("flow 8f: /media is read-only and refuses path tricks", async ({ request }) => {
    // A picture that does not exist is a plain 404, not an error page.
    expect((await request.get("/media/tenants/modern-cafe/image/nope.png")).status()).toBe(404);
    // Nothing but GET / HEAD.
    expect((await request.post("/media/tenants/modern-cafe/image/nope.png")).status()).toBe(405);
    // Separators smuggled through percent-escapes never reach the backend.
    for (const evil of ["/media/uploads%2f..%2f..%2fsecret.png", "/media/%2e%2e%2fsecret.png"]) {
      expect((await request.get(evil)).status(), evil).toBe(404);
    }
  });

  test("flow 8g: a file that is not a picture is not served through /media", async ({ request }) => {
    // Imported PDFs live on the same media volume as the photos; the site must
    // never hand them out, even though the backend would.
    test.skip(!MEDIA_DIR, "needs the media folder of the harness's own backend");
    const dir = path.join(MEDIA_DIR, "pdf_imports", "e2e");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "secret.pdf"), "%PDF-1.4\n% e2e fixture\n");
    try {
      // Precondition: the backend itself serves it, so the 404 below is the proxy's decision.
      const direct = await request.get(`${API_ORIGIN}/media/pdf_imports/e2e/secret.pdf`);
      expect(direct.status(), "the harness backend should serve its media folder").toBe(200);
      expect(direct.headers()["content-type"]).toContain("application/pdf");

      expect((await request.get("/media/pdf_imports/e2e/secret.pdf")).status()).toBe(404);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test("flow 8h: the cover photo is resized and shown in the menu's hero", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/admin/business");

    // The demo tenant ships with a cover photograph and a logo (D-051), so
    // the flow starts from a known state: the cover that is already there is
    // removed first. The upload field is addressed by `data-field` — the form
    // has TWO upload fields (logo and cover) and both say "Fotoğrafı kaldır".
    const coverField = page.locator('[data-field="cover"]');
    if (await coverField.getByRole("button", { name: "Fotoğrafı kaldır" }).count()) {
      await coverField.getByRole("button", { name: "Fotoğrafı kaldır" }).click();
      await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
      await expect(page.getByText("Değişiklikler kaydedildi.")).toBeVisible();
    }

    // The cover goes through the same resizing pipeline as dish photos: it is
    // the first picture every visitor downloads.
    await coverField.getByLabel(/Kapak fotoğrafı ekle/).setInputFiles({
      name: "kapak.png",
      mimeType: "image/png",
      buffer: makePng(2400, 1000),
    });
    await expect(page.getByText("Fotoğraf yüklendi")).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
    await expect(page.getByText("Değişiklikler kaydedildi.")).toBeVisible();

    await page.goto("/m/modern-cafe");
    // Scoped to the hero: other products (flow 5b) may carry photos of their
    // own, and the hero also shows the logo.
    const hero = page.locator('section[aria-labelledby="business-name"]');
    const cover = hero.locator("[data-hero-cover]");
    await expect(cover).toHaveAttribute("src", /^\/media\/tenants\/.+\.png$/);
    const width = await loadedImageWidth(cover);
    expect(width, "the 2400 px cover should have been resized").toBeLessThanOrEqual(1920);
    // Link previews need an absolute image URL; the stored one is `/media/...`.
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /^http:\/\/localhost:\d+\/media\/tenants\/.+\.png$/,
    );

    // The cover is optional: removing it brings the hero back to the brand
    // artwork (the harness's own database is thrown away after the run).
    await page.goto("/admin/business");
    await coverField.getByRole("button", { name: "Fotoğrafı kaldır" }).click();
    await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
    await expect(page.getByText("Değişiklikler kaydedildi.")).toBeVisible();
    await page.goto("/m/modern-cafe");
    await expect(hero.locator("[data-hero-cover]")).toHaveCount(0);
    await expect(page.locator('meta[property="og:image"]')).not.toHaveAttribute(
      "content",
      /\/media\/tenants\//,
    );
  });
});
