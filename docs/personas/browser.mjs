// Persona testing: a real Chrome for one person, kept between steps.
//
// A step is a small script that imports this, opens the person's browser,
// drives the screens and takes pictures to look at:
//
//   import { open } from "<repo>/docs/personas/browser.mjs";
//   const { page, shot, close } = await open("p01-console");
//   await page.goto("http://console.localhost:3184/");
//   console.log(await shot("tenants"));            // 1440, light
//   console.log(await shot("tenants", { width: 360, dark: true }));
//   await close();
//
// Each name keeps its own Chrome profile under .persona-profiles/, so a sign-in
// made in one step is still there in the next. Pictures go to .persona-shots/.
// Uses the installed Chrome (no download), like tests/e2e. Pacific time.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(resolve(import.meta.dirname, "../../tests/e2e/package.json"));
const { chromium } = require("@playwright/test");

const root = resolve(import.meta.dirname, "../..");
const shots = resolve(root, ".persona-shots");
mkdirSync(shots, { recursive: true });

/** locale: the phone or computer's own language (es-MX for a person who reads Spanish first). */
export async function open(name, { width = 1440, height = 900, locale = "en-US" } = {}) {
  const context = await chromium.launchPersistentContext(resolve(root, ".persona-profiles", name), {
    channel: "chrome",
    headless: true,
    viewport: { width, height },
    timezoneId: "America/Los_Angeles",
    locale,
    // A microphone and camera that need no click: dictation (VISIT-13) records a tone.
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  });
  const page = context.pages()[0] ?? (await context.newPage());
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  /** Saves a picture of the page at a width and theme, then puts both back. */
  async function shot(label, { width: w = 1440, dark = false, full = true } = {}) {
    const before = page.viewportSize();
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
    if (w !== before.width) await page.setViewportSize({ width: w, height: w < 500 ? 780 : 900 });
    await page.waitForTimeout(500);
    const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(4, 14);
    const file = resolve(shots, `${stamp}-${name}-${label.replace(/[^a-z0-9-]+/gi, "-")}-${w}${dark ? "-dark" : ""}.png`);
    await page.screenshot({ path: file, fullPage: full });
    if (w !== before.width) await page.setViewportSize(before);
    await page.emulateMedia({ colorScheme: "light" });
    return file;
  }

  /** The words on the page, for reading what a person would read. */
  const text = async (sel = "main") => (await page.locator(sel).first().innerText().catch(() => page.locator("body").innerText())).trim();

  return { page, context, shot, text, errors, close: () => context.close() };
}
