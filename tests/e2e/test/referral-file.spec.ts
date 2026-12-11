// WEB-05: the referral form's file box opens the file picker by mouse and by
// keyboard, and shows the chosen file. The box is not a button: the file input
// inside it is the keyboard control, so this keeps both ways working.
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
  // The page script must be running first: before it, the box has no key handling at all.
  await page.goto(`${ORIGINS.site}/referral`, { waitUntil: "networkidle" });
  // Tab from the field before it, as a keyboard user would.
  await page.locator('[name="reason"]').focus();
  await page.keyboard.press("Tab");
  await expect(page.locator(".dropzone-input")).toBeFocused();
  await expect(box(page)).toHaveCSS("outline-style", "solid");
  const chooser = page.waitForEvent("filechooser");
  await page.keyboard.press("Enter");
  expect(await chooser).toBeTruthy();
});
