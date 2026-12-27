// D-161: a record's first tab has the newest three of each list; "See all" opens the whole list on a tab of that record.
import { expect, test, type Page } from "@playwright/test";
import { english, open } from "../../src/flows.ts";
import { keepUnlocked } from "../../src/lock.ts";
import { LOGINS, originOf, stateFile, type LoginName } from "../../src/places.ts";

const rows = (page: Page) => page.locator("main tbody tr").locator("visible=true");
const tab = (page: Page, name: string) => page.getByRole("tab", { name: new RegExp(`^${name}`) });

async function firstOf(page: Page, origin: string, list: string): Promise<string> {
  await open(page, `${origin}${list}`);
  const href = await page.locator(`main tbody a[href^="${list}/"]`).first().getAttribute("href");
  return href!.split("?")[0]!;
}

const RECORDS: { login: LoginName; list: string; what: string }[] = [
  { login: "owner", list: "/individuals", what: "CLIENT-01 an individual in the office" },
  { login: "owner", list: "/regional-centers", what: "PLAT-07 a Regional Center in the office" },
  { login: "owner", list: "/community-partners", what: "VISIT-17 a community partner in the office" },
  { login: "consultant", list: "/individuals", what: "VISIT-23 an individual in the consultant app" },
];

for (const { login, list, what } of RECORDS)
  test(`${what}: service logs, three on the first tab and all on their own`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: stateFile(login) });
    await english(context);
    if (login === "consultant") await keepUnlocked(context);
    const page = await context.newPage();
    const origin = originOf(LOGINS[login]);
    const record = await firstOf(page, origin, list);
    await open(page, `${origin}${record}`);
    const section = page.getByRole("region", { name: /^(Your s|S)ervice logs/ });
    expect(await section.locator("tbody tr").count()).toBeLessThanOrEqual(3);
    await section.getByRole("link", { name: /^See all/ }).click();
    await expect(page).toHaveURL(`${origin}${record}/service-logs`);
    await expect(tab(page, "Service logs")).toHaveAttribute("aria-selected", "true");
    const when = page.getByRole("columnheader", { name: /^Visit/ });
    await when.getByRole("button").click();
    // The consultant app starts with what is still owed, so there the first click puts the newest first.
    await expect(page).toHaveURL(login === "consultant" ? /sort=-visit/ : /sort=visit/);
    await expect(when).toHaveAttribute("aria-sort", login === "consultant" ? "descending" : "ascending");
    // A log opens beside the list, and the list stays.
    const count = await rows(page).count();
    await rows(page).first().getByRole("link").first().click();
    await expect(page.locator("[data-side-panel]")).toBeVisible();
    await expect(rows(page)).toHaveCount(count);
    await context.close();
  });

test("CLIENT-01 the old Visits address opens Service logs", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: stateFile("owner") });
  const page = await context.newPage();
  const origin = originOf(LOGINS.owner);
  const record = await firstOf(page, origin, "/individuals");
  await page.goto(`${origin}${record}/visits`);
  await expect(page).toHaveURL(`${origin}${record}/service-logs`);
  await context.close();
});
