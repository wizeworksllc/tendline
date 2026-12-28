// PLAT-09: main screens load in under 2 seconds on 4G. Runs only against a
// production build (a dev server compiles on demand and says nothing about
// speed): set SPEED_STAFF_ORIGIN, such as http://app.demo.localhost:3100, and
// SPEED_FIELD_ORIGIN, such as http://field.demo.localhost:3101, and
// SPEED_PORTAL_ORIGIN, such as http://portal.tk.localhost:3103.
//
// 4G here: 9 Mbit/s down, 1.5 Mbit/s up, 150 ms round trip, empty cache. On
// the phone the CPU also runs 4 times slower, as on a mid-range phone.
import { expect, test, type Page } from "@playwright/test";
import { stateFile, type LoginName } from "../src/places.ts";
import { keepUnlocked } from "../src/lock.ts";

const BUDGET_MS = 2_000;

interface Group {
  app: string;
  origin: string;
  login: LoginName;
  screens: string[];
}

const GROUPS: Group[] = [
  {
    app: "staff",
    origin: process.env.SPEED_STAFF_ORIGIN ?? "",
    login: "owner",
    screens: ["/today", "/notes", "/individuals", "/referrals", "/visits", "/visits/list", "/plans", "/staff", "/billing", "/reports/hours"],
  },
  { app: "field", origin: process.env.SPEED_FIELD_ORIGIN ?? "", login: "consultant", screens: ["/", "/notifications", "/training", "/visits", "/visits/week", "/community-partners", "/settings", "/outbox"] },
  { app: "portal", origin: process.env.SPEED_PORTAL_ORIGIN ?? "", login: "family", screens: ["/", "/plans", "/documents", "/training", "/help"] },
];

interface Timing {
  ttfb: number;
  lcp: number;
  load: number;
}

async function measure(page: Page, url: string): Promise<Timing> {
  await page.goto(url, { waitUntil: "load" });
  return page.evaluate(
    () =>
      new Promise<Timing>((done) => {
        const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const last = entries[entries.length - 1]!;
          done({ ttfb: Math.round(nav.responseStart), lcp: Math.round(last.startTime), load: Math.round(nav.loadEventEnd) });
        }).observe({ type: "largest-contentful-paint", buffered: true });
      }),
  );
}

for (const { app, origin: ORIGIN, login, screens } of GROUPS) test.describe(`PLAT-09 ${app} speed on 4G`, () => {
  test.skip(!ORIGIN, `set SPEED_${app.toUpperCase()}_ORIGIN to a production build`);
  test.use({ storageState: stateFile(login) });
  // PLAT-01: the consultant app opens unlocked, as on a phone in use.
  if (app === "field") test.beforeEach(({ context }) => keepUnlocked(context));

  for (const path of screens) {
    test(`PLAT-09 ${app} ${path} shows its content in under 2 s`, async ({ page, isMobile }) => {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (9_000_000 / 8) | 0, uploadThroughput: (1_500_000 / 8) | 0 });
      if (isMobile) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      const t = await measure(page, ORIGIN + path);
      // A bounce to sign-in would be fast and prove nothing. A screen may open
      // its one item (portal /training opens the only course), so a longer path is fine.
      const landed = new URL(page.url()).pathname;
      expect(landed).not.toMatch(/^\/(sign-in|two-step)/);
      expect(landed.startsWith(path)).toBe(true);
      test.info().annotations.push({ type: "timing", description: `${path}: first byte ${t.ttfb} ms, content ${t.lcp} ms, load ${t.load} ms` });
      console.log(`${isMobile ? "phone  " : "desktop"} ${app.padEnd(6)} ${path.padEnd(14)} first byte ${String(t.ttfb).padStart(5)} ms  content ${String(t.lcp).padStart(5)} ms  load ${String(t.load).padStart(5)} ms`);
      expect(t.lcp, `${path} largest contentful paint`).toBeLessThan(BUDGET_MS);
    });
  }
});
