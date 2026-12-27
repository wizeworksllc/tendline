// NAV-03, NAV-04: the staff sidebar folds to an icon rail by its button and by
// Ctrl+[, and Ctrl+[ does nothing while the person is typing. The choice is
// saved for the person (NAV-05), so the test puts it back as it found it.
import { expect, test, type Page } from "@playwright/test";
import { ORIGINS, stateFile } from "../src/places.ts";

test.use({ storageState: stateFile("owner") });

const aside = (page: Page) => page.locator("aside[data-sidebar]");
const width = async (page: Page) => Math.round((await aside(page).boundingBox())?.width ?? 0);
const expectWidth = (page: Page, px: number) => expect.poll(() => width(page)).toBe(px);

test("NAV-03 NAV-04 folds to a 68 px rail and back by the button and by Ctrl+[, but not while typing", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "Under 1024 px the dock takes the sidebar's place (NAV-11)");
  // The demo agency speaks Spanish by default; this test reads the English button names.
  await page.context().addCookies([{ name: "tl_lang", value: "en", url: ORIGINS.staff }]);
  await page.goto(`${ORIGINS.staff}/individuals`, { waitUntil: "networkidle" });
  const startedFolded = (await width(page)) < 100;
  if (startedFolded) {
    await page.getByRole("button", { name: "Expand sidebar" }).click();
  }
  await expectWidth(page, 264);

  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expectWidth(page, 68);
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();

  await page.locator("body").click({ position: { x: 900, y: 600 } });
  await page.keyboard.press("Control+BracketLeft");
  await expectWidth(page, 264);

  const field = page.getByRole("combobox", { name: "Find a person or add a filter" });
  await field.focus();
  await page.keyboard.press("Control+BracketLeft");
  // Give a toggle the time it would take, then check nothing moved.
  await page.waitForTimeout(400);
  expect(await width(page)).toBe(264);

  if (startedFolded) await page.getByRole("button", { name: "Collapse sidebar" }).click();
});
