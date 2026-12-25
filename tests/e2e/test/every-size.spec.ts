// PLAT-08, D-151: every page of every app fits every screen. The pages come from
// the app's own folders, so a new page is checked without anyone adding it here.
// A page with an ID in its address is opened from the first link to one.
import { globSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { ORIGINS, stateFile, type LoginName } from "../src/places.ts";
import { keepUnlocked } from "../src/lock.ts";

const APPS: { app: "staff" | "field" | "portal" | "console"; login: LoginName }[] = [
  { app: "staff", login: "owner" },
  { app: "field", login: "consultant" },
  { app: "portal", login: "family" },
  { app: "console", login: "operator" },
];
const WIDTHS = [390, 768, 1024, 1440, 1920];
const SHARDS = Number(process.env.SIZE_SHARDS ?? 3);
/** From a laptop up, a page's cards and tables reach at least this much of its room. The portal keeps its reading width (80rem). */
const WIDE = 1440;
const REACH = { staff: 88, field: 88, portal: 85, console: 88 };
/** Pages that are narrow on purpose: the signed-out ones, one card in the middle, and the visit code, which is a sheet to print. */
const NARROW = /^\/(sign-in|set-password|support|sign-out|forgot|reset|invite|two-step|setup-code|verify|welcome|lock|offline)|\/visit-code$/;

/** "/individuals/[id]/notes" for every page.tsx, without the groups in brackets. */
const routesOf = (app: string) =>
  globSync(`../../apps/${app}/app/**/page.tsx`).filter((f) => !/[\\/]@/.test(f)).map((f) => {
    const parts = f.replaceAll("\\", "/").split("/app/")[1]!.split("/").slice(0, -1);
    return "/" + parts.filter((x) => !x.startsWith("(") && x !== "~").join("/");
  });
const matcher = (route: string) => new RegExp("^" + route.replace(/\[[^\]]+\]/g, "[^/]+") + "/?$");
/** The most exact page for an address: /tasks/new is not /tasks/[id]. */
const routeFor = (routes: string[], path: string) => routes.filter((r) => matcher(r).test(path)).sort((a, b) => (a.match(/\[/g)?.length ?? 0) - (b.match(/\[/g)?.length ?? 0))[0];

async function measure(page: Page) {
  return page.evaluate(() => {
    const main = document.querySelector("main");
    if (!main) return null;
    const m = main.getBoundingClientRect();
    const css = getComputedStyle(main);
    // The room is main's place on the screen, not a limit main puts on itself.
    const parent = main.parentElement!.getBoundingClientRect();
    const right = parent.right - Number.parseFloat(css.paddingRight);
    const left = m.left + Number.parseFloat(css.paddingLeft);
    // An open record's side panel takes the rest of the room beside its list (D-152).
    const cards = [...main.querySelectorAll(".card, .table, .alert, .stat-strip, .stats"), ...document.querySelectorAll("[data-side-panel]")].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
    return {
      over: document.documentElement.scrollWidth - innerWidth,
      // A form page keeps its fields in one column to read down (FormColumn, layout.md).
      form: !!main.querySelector('[class*="max-w-[680px]"]'),
      used: cards.length ? Math.round(((Math.max(...cards.map((r) => r.right)) - left) / (right - left)) * 100) : null,
    };
  });
}

for (const { app, login } of APPS)
  for (let shard = 0; shard < SHARDS; shard++)
    test(`PLAT-08 every ${app} page fits every screen, part ${shard + 1}`, async ({ browser }) => {
      test.setTimeout(900_000);
      const routes = routesOf(app);
      const context = await browser.newContext({ storageState: stateFile(login), viewport: { width: 1440, height: 900 } });
      if (app === "field") await keepUnlocked(context);
      const page = await context.newPage();
      const at = new Map<string, string>();
      const mine = (r: string) => routes.indexOf(r) % SHARDS === shard;
      const queue = routes.filter((r) => !r.includes("[") && mine(r));
      const rows: string[] = [];
      const wrong: string[] = [];
      const seen = new Set<string>();
      while (queue.length) {
        const next = queue.shift()!;
        const route = routeFor(routes, next.split("?")[0]!)!;
        if (seen.has(route)) continue;
        seen.add(route);
        await page.setViewportSize({ width: 1440, height: 900 });
        const res = await page.goto(ORIGINS[app] + next).catch(() => null);
        if (!res || res.status() >= 400) { rows.push(`${app}\t${route}\t${next}\tSTATUS ${res?.status() ?? "none"}`); continue; }
        await page.waitForLoadState("load");
        await page.waitForTimeout(250);
        const landed = routeFor(routes, new URL(page.url()).pathname);
        if (landed !== route) { rows.push(`${app}\t${route}\t${next}\tGOES TO ${landed}`); if (landed && !seen.has(landed)) queue.push(new URL(page.url()).pathname); continue; }
        at.set(route, next);
        // A page that moves on by itself while it is read is read again.
        const links = () => page.locator("a[href^='/']").evaluateAll((all) => all.map((a) => a.getAttribute("href")!));
        for (const href of await links().catch(() => page.waitForLoadState("load").then(links))) {
          const to = routeFor(routes, href.split(/[?#]/)[0]!);
          if (to?.includes("[") && !seen.has(to) && !/\/(file|export|print|download)/.test(href)) queue.push(href.split("#")[0]!);
        }
        const sizes: string[] = [];
        for (const width of WIDTHS) {
          await page.setViewportSize({ width, height: 900 });
          await page.waitForTimeout(60);
          const read = () => measure(page).catch(() => page.waitForLoadState("load").then(() => measure(page)));
          let m = await read();
          // Something may still be sliding to its new place: a page that sticks out is measured again at rest.
          if (m && m.over > 0) {
            await page.waitForTimeout(600);
            m = await read();
          }
          if (m && m.over > 0) wrong.push(`${route} scrolls sideways by ${m.over}px at ${width}px`);
          if (m && m.used !== null && width >= WIDE && !m.form && !NARROW.test(route) && m.used < REACH[app]) wrong.push(`${route} fills ${m.used}% at ${width}px`);
          sizes.push(m ? `${width}:${m.used ?? "-"}${m.over > 0 ? `!${m.over}` : ""}` : `${width}:nomain`);
        }
        rows.push(`${app}\t${route}\t${next}\t${sizes.join(" ")}`);
      }
      if (process.env.SIZE_OUT) writeFileSync(`${process.env.SIZE_OUT}/size-${app}-${shard}.tsv`, rows.join("\n"));
      await context.close();
      expect(rows.length).toBeGreaterThan(0);
      expect(wrong).toEqual([]);
    });
