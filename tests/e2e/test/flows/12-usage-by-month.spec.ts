// VISIT-31 (D-153): the month's usage on Service logs, in the office and in the consultant app.
import { expect, test } from "@playwright/test";
import { expectAccessible } from "../../src/axe.ts";
import { english, onDevice, open, openDialog } from "../../src/flows.ts";
import { LOGINS, originOf, stateFile } from "../../src/places.ts";

test("VISIT-31 the office goes from a card's shortage to the person, the month before and the visit to book", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: stateFile("owner") });
  await english(context);
  const page = await context.newPage();
  await open(page, `${originOf(LOGINS.owner)}/approvals`);
  for (const who of ["Total", "Consultants", "Supervisors"]) await expect(page.getByRole("group", { name: who })).toContainText("Authorized");

  await page.getByRole("group", { name: "Total" }).getByRole("link", { name: /short/ }).click();
  await expect(page).toHaveURL(/show=usage/);
  await expect(page).toHaveURL(/result=short/);
  const rows = page.locator("tr[data-result]");
  await expect(rows.first()).toBeVisible();
  expect(await rows.evaluateAll((all) => all.every((r) => r.getAttribute("data-result") === "short"))).toBe(true);

  await rows.first().getByRole("link").click();
  const panel = page.locator("[data-side-panel]");
  await expect(panel).toContainText("Month by month");
  await expect(panel).toContainText("Each month");
  await expect(rows.first()).toBeVisible();
  await expectAccessible(page);
  // Never money on these pages.
  expect(await page.locator("body").innerText()).not.toContain("$");
  await panel.getByRole("link", { name: "Book visit" }).click();
  await expect(openDialog(page)).toBeVisible();

  await open(page, `${originOf(LOGINS.owner)}/approvals?show=usage`);
  const before = await page.getByRole("heading", { level: 2 }).first().innerText();
  await page.getByRole("button", { name: "Month before" }).click();
  await expect(page).toHaveURL(/month=20\d\d-\d\d/);
  await expect(page.getByRole("heading", { level: 2 }).first()).not.toHaveText(before);
  await context.close();
});

test("VISIT-31 a consultant sees their own individuals by first name and initial, on a phone too", async ({ browser }) => {
  const context = await onDevice(browser, "consultant");
  const page = await context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, `${originOf(LOGINS.consultant)}/service-logs?show=usage`);
  await expect(page.locator("[data-usage-card]:visible")).toHaveCount(1);
  await page.getByLabel("Show", { exact: true }).first().selectOption("consultant");
  await expect(page.getByRole("group", { name: "Consultants" })).toBeVisible();
  const name = page.locator("tr[data-result] a").first();
  await expect(name).toHaveText(/^\S+.* \p{L}\.$/u);
  await name.click();
  await expect(page.locator("[data-side-panel]")).toContainText("Authorization");
  await expectAccessible(page);
  expect(await page.locator("body").innerText()).not.toMatch(/UCI|\$/);
  await context.close();
});

test("AUTH-01 VISIT-31 the authorization form works out what each month gets", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: stateFile("owner") });
  await english(context);
  const page = await context.newPage();
  await open(page, `${originOf(LOGINS.owner)}/approvals?show=usage`);
  await page.locator("tr[data-result] a").first().click();
  await page.locator("[data-side-panel] h2 a, [data-side-panel] a[href^='/individuals/']").first().click();
  await expect(page).toHaveURL(/\/individuals\/[0-9a-f-]+/);
  const id = /individuals\/([0-9a-f-]+)/.exec(page.url())![1]!;
  await open(page, `${originOf(LOGINS.owner)}/individuals/${id}/authorizations`);
  await page.getByRole("button", { name: "Change terms" }).first().click();
  const dialog = openDialog(page);
  await expect(dialog.getByRole("status").filter({ hasText: "Each month" })).toContainText("÷");
  const shown = await dialog.getByRole("status").filter({ hasText: "Each month" }).innerText();
  await dialog.getByLabel(/Units authorized/).fill("600");
  await expect(dialog.getByRole("status").filter({ hasText: "Each month" })).toContainText("600");
  expect(await dialog.getByRole("status").filter({ hasText: "Each month" }).innerText()).not.toBe(shown);
  await context.close();
});
