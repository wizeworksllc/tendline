// WEB-02: the website has real privacy and terms pages, every header and
// footer link answers, and the pages follow the language switch. Node cannot
// resolve *.localhost names here, so links are checked from inside the browser.
import { expect, test, type Page } from "@playwright/test";
import { ORIGINS } from "../src/places.ts";

/** Opens a site page in the given language, through the switch's own route. */
const openIn = (page: Page, lang: "en" | "es", path: string) =>
  page.goto(`${ORIGINS.site}/language?to=${lang}&back=${encodeURIComponent(path)}`);

/** The agency's legal name, from the footer's "© 2026 <name>" line (WEB-07). */
const agencyName = async (page: Page) =>
  (await page.locator("footer .site-footer-base span").first().innerText()).replace(/^©\s*\d{4}\s*/, "").trim();

for (const [label, path, heading] of [
  ["Privacy", "/privacy", "Privacy policy"],
  ["Terms", "/terms", "Terms of use"],
] as const) {
  test(`WEB-02 the footer's ${label} link opens the ${heading.toLowerCase()} with the agency's name`, async ({ page }) => {
    await openIn(page, "en", "/");
    const agency = await agencyName(page);
    expect(agency).not.toBe("");
    await page.locator("footer").getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(`${ORIGINS.site}${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(page.locator("main")).toContainText(agency);
    await expect(page.getByRole("heading", { level: 2, name: "In short" })).toBeVisible();
  });
}

test("WEB-02 every header and footer link on the home page answers without a 404", async ({ page, context }) => {
  await page.goto(`${ORIGINS.site}/`);
  const hrefs = await page.locator("header a[href], footer a[href]").evaluateAll((links) =>
    [...new Set(links.map((a) => (a as HTMLAnchorElement).href))],
  );
  const local = hrefs.filter((h) => /^https?:\/\/[^/]*localhost(:\d+)?\//.test(h));
  expect(local.length).toBeGreaterThan(3);

  // Same origin: fetched from the page, following redirects (the language switch answers with one).
  const site = local.filter((h) => h.startsWith(`${ORIGINS.site}/`));
  const answers = await page.evaluate(
    (urls) => Promise.all(urls.map(async (u) => ({ url: u, status: (await fetch(u, { redirect: "follow" })).status }))),
    site,
  );
  for (const a of answers) expect(a.status, a.url).toBeLessThan(400);

  // The family and staff sign-in links are other apps on other origins: open them in a tab.
  const tab = await context.newPage();
  for (const url of local.filter((h) => !h.startsWith(`${ORIGINS.site}/`))) {
    const res = await tab.goto(url);
    expect(res?.status(), url).toBeLessThan(400);
  }
  await tab.close();
});

test("WEB-02 the language switch shows the privacy and terms pages in Spanish", async ({ page }) => {
  await openIn(page, "en", "/privacy");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy policy");
  await page.locator("header").getByRole("link", { name: "Español" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Política de privacidad");
  await expect(page.getByRole("heading", { level: 2, name: "En resumen" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Sus derechos de privacidad en California" })).toBeVisible();

  await page.locator("footer").getByRole("link", { name: "Términos", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Términos de uso");
  await expect(page.getByRole("heading", { level: 2, name: "No es para emergencias" })).toBeVisible();
});
