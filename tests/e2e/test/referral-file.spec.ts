// WEB-05: the referral form's file box opens the file picker by mouse and by
// keyboard, and shows the chosen file. Its file input is hidden from screen
// readers (the box is the button), so this keeps the box working.
import { expect, test } from "@playwright/test";
import { ORIGINS } from "../src/places.ts";

const box = (page: import("@playwright/test").Page) => page.locator(".dropzone");

test("WEB-05 the referral file box opens the picker by mouse", async ({ page }) => {
  await page.goto(`${ORIGINS.site}/referral`);
  const chooser = page.waitForEvent("filechooser");
  await box(page).click();
  await (await chooser).setFiles({ name: "referral-packet.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%synthetic\n") });
  await expect(page.getByText("referral-packet.pdf")).toBeVisible();
});

test("WEB-05 the referral file box opens the picker by keyboard", async ({ page }) => {
  await page.goto(`${ORIGINS.site}/referral`);
  await box(page).focus();
  const chooser = page.waitForEvent("filechooser");
  await page.keyboard.press("Enter");
  expect(await chooser).toBeTruthy();
});
