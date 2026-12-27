// D-159: every list page has one search bar, columns that sort, pages of 10 and tiles that open the rows they count.
import { expect, test, type Page } from "@playwright/test";
import { english, open } from "../../src/flows.ts";
import { LOGINS, originOf, stateFile } from "../../src/places.ts";

const rows = (page: Page) => page.locator("main tbody tr").locator("visible=true");

test("PLAT-08 CLIENT-01 Individuals: sort, page, a tile, and a search that stays out of the address", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: stateFile("owner") });
  await english(context);
  const page = await context.newPage();
  await open(page, `${originOf(LOGINS.owner)}/individuals`);
  await expect(rows(page)).toHaveCount(10);
  const tiles = page.getByRole("main").getByRole("link", { name: /^Active/ }).first();
  const total = await tiles.innerText();
  const first = await rows(page).first().innerText();

  const name = page.getByRole("columnheader", { name: /^Individual/ });
  await name.getByRole("button").click();
  await expect(page).toHaveURL(/sort=-name/);
  await expect(name).toHaveAttribute("aria-sort", "descending");
  await expect(rows(page).first()).not.toHaveText(first);
  await page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name: /2$/ }).click();
  await expect(page).toHaveURL(/page=2/);
  // Neither changes the numbers on top.
  expect(await tiles.innerText()).toBe(total);

  const person = (await rows(page).first().getByRole("link").first().innerText()).trim();
  const last = person.split(" ").at(-1)!;
  await page.getByRole("combobox", { name: "Find a person or add a filter" }).fill(last);
  // Every row left has the words typed.
  await expect.poll(async () => (await rows(page).allInnerTexts()).every((t) => t.includes(last))).toBe(true);
  await expect(rows(page).first()).toBeVisible();
  expect(decodeURIComponent(page.url())).not.toContain(last);
  await context.close();
});

test("WEB-16 D-160 Messages: a row opens beside the list, and Mark done closes it and takes it off the waiting ones", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: stateFile("owner") });
  await english(context);
  const page = await context.newPage();
  await open(page, `${originOf(LOGINS.owner)}/messages`);
  const before = await rows(page).count();
  const link = rows(page).first().getByRole("link");
  const name = (await link.innerText()).trim();
  await link.click();
  await expect(page).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await page.getByRole("button", { name: "Mark done" }).click();
  await expect(page).toHaveURL(/\/messages$/);
  await expect(rows(page)).toHaveCount(before - 1);

  // Put it back, so the test can run again.
  await open(page, `${originOf(LOGINS.owner)}/messages?view=done`);
  await rows(page).getByRole("link", { name: new RegExp(`^${name},`) }).click();
  await page.getByRole("button", { name: "Mark waiting" }).click();
  await expect(page.getByRole("button", { name: "Mark done" })).toBeVisible();
  await context.close();
});
