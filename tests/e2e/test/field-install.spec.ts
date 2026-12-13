// VISIT-12: the consultant app installs to a phone's home screen. Chrome and
// Safari need the page to link an install file that opens the app full
// screen from its start, under the agency's own name.
import { expect, test } from "@playwright/test";
import { ORIGINS, stateFile } from "../src/places.ts";
import { keepUnlocked } from "../src/lock.ts";

test.use({ storageState: stateFile("consultant") });
test.beforeEach(({ context }) => keepUnlocked(context));

test("VISIT-12 links an install file that opens the app full screen under the agency's name", async ({ page }) => {
  await page.goto(`${ORIGINS.field}/`, { waitUntil: "domcontentloaded" });
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toBeTruthy();
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"], meta[name="mobile-web-app-capable"]').first()).toHaveAttribute("content", "yes");

  // Fetched by the browser: Node does not resolve *.localhost names.
  const { ok, type, manifest } = await page.evaluate(async (url) => {
    const res = await fetch(url);
    return { ok: res.ok, type: res.headers.get("content-type") ?? "", manifest: (await res.json()) as { name: string; display: string; start_url: string; icons: unknown[] } };
  }, href!);
  expect(ok).toBe(true);
  expect(type).toContain("application/manifest+json");
  expect(manifest).toMatchObject({ display: "standalone", start_url: "/" });
  // White-label: the demo agency's name, never Tendline's or T&K's.
  expect(manifest.name).toMatch(/Harbor/);
  expect(manifest.icons.length).toBeGreaterThan(0);
});
