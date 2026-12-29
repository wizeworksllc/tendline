// D-172: one record is open in the side panel at a time. Reads only.
import { expect, test, type Page } from "@playwright/test";
import { english, open } from "../../src/flows.ts";
import { keepUnlocked } from "../../src/lock.ts";
import { LOGINS, originOf, stateFile } from "../../src/places.ts";

const RECORD = /^\/(visits|sessions)\/[0-9a-f-]{36}$/;
const panel = (page: Page) => page.locator("[data-side-panel]");
const entries = (page: Page) => page.evaluate(() => history.length);

/** The records on the page that open beside it. A visit in progress is a page of its own on the consultant app. */
async function records(page: Page): Promise<string[]> {
  const links = page.locator("main a:visible");
  await expect.poll(async () => (await links.count()) > 0).toBe(true);
  const found = await links.evaluateAll((all) => all.filter((a) => !/in progress|on now/i.test(a.getAttribute("title") ?? a.textContent ?? "")).map((a) => (a as HTMLAnchorElement).pathname));
  return [...new Set(found)].filter((p) => RECORD.test(p)).slice(0, 4);
}

async function choose(page: Page, path: string) {
  await page.locator(`main a[href^="${path}"]:visible`).first().click();
  await expect(page).toHaveURL(new RegExp(path));
  await expect(panel(page)).toHaveCount(1);
}

for (const [login, path] of [["consultant", "/visits/month"], ["consultant", "/visits/week"], ["owner", "/visits"], ["owner", "/visits/week"]] as const)
  test(`PLAT-08 D-172 ${login} ${path}: another visit takes the place of the open one`, async ({ browser }) => {
    // Wide enough that the month still names its visits beside the panel.
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: stateFile(login) });
    await english(context);
    await keepUnlocked(context);
    const page = await context.newPage();
    await open(page, `${originOf(LOGINS[login])}${path}`);
    const paths = await records(page);
    expect(paths.length, "the seed has records to click between").toBeGreaterThan(1);
    const before = await entries(page);
    for (const p of paths) await choose(page, p);
    expect(await entries(page)).toBe(before + 1);

    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(panel(page)).toHaveCount(0);
    await context.close();
  });

test("PLAT-08 D-172 owner: a note opened in a visit goes back to it, and another visit takes the place of both", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: stateFile("owner") });
  await english(context);
  const page = await context.newPage();
  await open(page, `${originOf(LOGINS.owner)}/visits/list?view=approved&month=all`);
  const [first, second] = await records(page);
  await choose(page, first!);
  const note = panel(page).locator('a[href^="/notes/"]').first();
  await note.click();
  await expect(page).toHaveURL(/\/notes\/[0-9a-f-]{36}/);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(new RegExp(first!));

  await note.click();
  await expect(page).toHaveURL(/\/notes\/[0-9a-f-]{36}/);
  await choose(page, second!);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/visits\/list\?view=approved&month=all$/);
  await expect(panel(page)).toHaveCount(0);
  await context.close();
});
