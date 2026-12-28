// VISIT-31 (D-153): the month's usage on Service logs, in the office and in the consultant app.
import { expect, test } from "@playwright/test";
import { expectAccessible } from "../../src/axe.ts";
import { english, onDevice, open, openDialog } from "../../src/flows.ts";
import { LOGINS, originOf, stateFile } from "../../src/places.ts";

test("VISIT-31 the office goes from a card's shortage to the person, the month before and the visit to book", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: stateFile("owner") });
  await english(context);
  const page = await context.newPage();
  await open(page, `${originOf(LOGINS.owner)}/visits/list`);
  // D-156: whose hours the tiles show is a filter of the bar, so the list follows it.
  const whose = page.getByRole("group", { name: "Whose hours" });
  await expect(whose.getByRole("button", { name: /^Total/ })).toHaveAttribute("aria-pressed", "true");
  await whose.getByRole("button", { name: /^Supervisors/ }).click();
  await expect(page).toHaveURL(/who=supervisor/);
  await expect(whose.getByRole("button", { name: /^Supervisors/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-usage-card=supervisor]")).toBeVisible();
  await expectAccessible(page);
  await whose.getByRole("button", { name: /^Total/ }).click();
  await expect(page).not.toHaveURL(/who=/);

  // D-157: every tile opens a list. The large one has everyone, Completed every log.
  await page.locator("main").getByRole("link", { name: /^Hours scheduled/ }).click();
  await expect(page).toHaveURL(/show=usage/);
  await page.locator("main").getByRole("link", { name: /^Completed/ }).click();
  await expect(page).not.toHaveURL(/show=usage/);
  await page.locator("main").getByRole("link", { name: /^Short/ }).click();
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

  await open(page, `${originOf(LOGINS.owner)}/visits/list?show=usage`);
  await page.getByRole("button", { name: "Month before" }).locator("visible=true").click();
  await expect(page).toHaveURL(/month=20\d\d-\d\d/);
  await context.close();
});

test("VISIT-32 one bar filters the numbers and the list: a choice, a person, and Clear", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: stateFile("owner") });
  await english(context);
  const page = await context.newPage();
  await open(page, `${originOf(LOGINS.owner)}/visits/list`);
  const box = page.getByRole("combobox", { name: "Find a person or add a filter" });
  await box.click();
  await page.getByRole("option", { name: /^Service/ }).click();
  // D-139: All is the first choice.
  await expect(page.getByRole("option").first()).toHaveText(/All services/);
  await expectAccessible(page);
  await page.getByRole("option", { name: "Focus Based Services" }).click();
  await expect(page).toHaveURL(/service=/);
  await page.getByRole("button", { name: /^Month: / }).locator("visible=true").click();
  await page.getByRole("option", { name: "All months" }).click();
  await expect(page).toHaveURL(/month=all/);

  const name = (await page.locator("main tbody tr a").first().innerText()).trim();
  await box.fill(name.slice(0, 4));
  await page.getByRole("group", { name: "Individuals" }).getByRole("option", { name: new RegExp(name) }).first().click();
  await expect(page).toHaveURL(/client=[0-9a-f-]+/);
  // The words typed are a name: never in the address.
  expect(decodeURIComponent(page.url())).not.toContain(name.slice(0, 4));
  for (const row of await page.locator("main tbody tr").all()) await expect(row).toContainText(name);
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page).toHaveURL(/\/visits\/list$/);
  await context.close();
});

test("VISIT-32 the notice opens in place, and a dismissed one stays away", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: stateFile("owner") });
  await english(context);
  const page = await context.newPage();
  await open(page, `${originOf(LOGINS.owner)}/visits/list`);
  const pill = page.locator("[data-notice-pill]");
  await pill.getByRole("button", { name: "Show them" }).click();
  await pill.locator("li button").first().click();
  await expect(pill.getByRole("link", { name: "Open log" }).first()).toBeVisible();
  await expect(page).toHaveURL(/\/visits\/list$/);
  await expectAccessible(page);
  await pill.getByRole("button", { name: "Dismiss" }).click();
  await expect(pill).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Find a person or add a filter" })).toBeVisible();
  await expect(pill).toHaveCount(0);
  await context.close();
});

test("VISIT-31 a consultant sees their own individuals by first name and initial, on a phone too", async ({ browser }) => {
  const context = await onDevice(browser, "consultant");
  const page = await context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, `${originOf(LOGINS.consultant)}/service-logs?show=usage`);
  await expect(page.getByRole("group", { name: "Whose hours" }).getByRole("button", { name: /^Consultants/ })).toBeVisible();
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
  await open(page, `${originOf(LOGINS.owner)}/visits/list?show=usage`);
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

test("VISIT-33 Service logs sort by a column's name and turn their pages, and the numbers on top stay", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: stateFile("owner") });
  await english(context);
  const page = await context.newPage();
  await open(page, `${originOf(LOGINS.owner)}/visits/list?month=all`);
  const tiles = page.getByRole("region", { name: /^Usage, / });
  const numbers = await tiles.allInnerTexts();
  const rows = page.locator("main tbody tr");
  await expect(rows).toHaveCount(10);
  await expect(page.getByRole("columnheader", { name: "Visit", exact: true })).toHaveAttribute("aria-sort", "descending");

  await page.getByRole("button", { name: "Individual", exact: true }).click();
  await expect(page).toHaveURL(/sort=client/);
  await expect(page.getByRole("columnheader", { name: "Individual", exact: true })).toHaveAttribute("aria-sort", "ascending");
  const names = () => rows.getByRole("rowheader").getByRole("link").allInnerTexts();
  const first = await names();
  expect(first).toEqual(first.toSorted((a, b) => a.localeCompare(b)));

  const foot = page.locator("[data-pager]");
  await foot.getByRole("button", { name: /2/ }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(foot).toContainText("Showing 11–");
  expect(await tiles.allInnerTexts()).toEqual(numbers);
  await foot.getByRole("combobox", { name: "Rows on a page" }).click();
  await page.getByRole("option", { name: "25" }).click();
  await expect(page).toHaveURL(/size=25/);
  await expect(page).not.toHaveURL(/page=/);
  await expect(foot).toContainText("Showing 1–");
  await expectAccessible(page);
  await context.close();
});

test("VISIT-31 D-156 the hours to review open the logs that wait, in the same month", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: stateFile("owner") });
  await english(context);
  const page = await context.newPage();
  await open(page, `${originOf(LOGINS.owner)}/visits/list`);
  await page.locator("main").getByRole("link", { name: /^Approved.*to review/ }).click();
  await expect(page).toHaveURL(/view=review/);
  await expect(page).not.toHaveURL(/month=all/);
  await expect(page.locator("main tbody tr").first()).toContainText("To review");
  await context.close();
});

test("VISIT-33 a phone sorts from Filters", async ({ browser }) => {
  const context = await onDevice(browser, "consultant");
  const page = await context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, `${originOf(LOGINS.consultant)}/service-logs?month=all`);
  await page.getByRole("button", { name: "Filters" }).locator("visible=true").click();
  await page.getByRole("option", { name: /^Sort/ }).click();
  await page.getByRole("option", { name: "Individual, Z to A" }).click();
  await expect(page).toHaveURL(/sort=-client/);
  await context.close();
});
