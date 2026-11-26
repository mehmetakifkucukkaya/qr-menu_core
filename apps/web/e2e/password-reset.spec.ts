import { expect, test } from "./support";

/**
 * "Şifremi unuttum" — the flow a restaurant owner uses when they cannot get
 * into their own panel.
 *
 * Before this existed, a forgotten password became an agency ticket: the
 * agency opened Django admin, reset the password by hand and passed the new
 * one to the customer. The owner now does it themselves, by mail.
 *
 * What this flow proves:
 *   1. the request page accepts an address and says the mail is on its way
 *      (the backend answers the same way for every address — no enumeration);
 *   2. the reset page without a token explains itself instead of showing a
 *      form that cannot work;
 *   3. a broken token is rejected by the backend with a readable message.
 */

const stamp = Date.now().toString(36);

test.describe("password reset", () => {
  test("the owner asks for a reset link and is told the mail is on its way", async ({
    page,
  }) => {
    await page.goto("/password/forgot");

    await page.getByLabel(/^Email/).fill(`owner-${stamp}@example.com`);
    await page.getByRole("button", { name: "Sıfırlama bağlantısı gönder" }).click();

    // The backend answers 200 for every address, so the page must not claim
    // anything about the account either.
    await expect(page.getByText("E-posta gönderildi")).toBeVisible();
    await expect(page.getByText(/adresine şifre sıfırlama bağlantısı gönderdik/)).toBeVisible();
  });

  test("a link without a token explains itself", async ({ page }) => {
    await page.goto("/password/reset");

    await expect(page.getByText(/bağlantı eksik ya da geçersiz/i)).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Yeni sıfırlama bağlantısı iste" }),
    ).toBeVisible();
  });

  test("a broken token is refused with a readable message", async ({ page }) => {
    await page.goto("/password/reset?uid=MQ&token=not-a-real-token");

    // The label carries a required marker, so the accessible name is matched
    // by role instead (the marker is aria-hidden and drops out of it).
    await page.getByRole("textbox", { name: "Yeni şifre", exact: true }).fill("Yeni-Sifre-2026!");
    await page.getByRole("textbox", { name: "Yeni şifre (tekrar)" }).fill("Yeni-Sifre-2026!");
    await page.getByRole("button", { name: "Şifreyi kaydet" }).click();

    await expect(page.getByText(/geçersiz veya süresi dolmuş/i)).toBeVisible();
  });
});
