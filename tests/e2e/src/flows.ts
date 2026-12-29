// Shared by the user-flow tests (test/flows/). They write to the shared dev
// database, so every name they make carries a run mark and they only add rows.
// Synthetic people only: names "Flow Test <mark>", emails at example.test,
// phones 555-01xx.
import { randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, request, type APIRequestContext, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { connect } from "@tendline/db";
import { sql } from "drizzle-orm";
import { encode } from "uqr";
import { API, LOGINS, MAILPIT, ORIGINS, originOf, stateFile, type LoginName } from "./places.ts";
import { keepUnlocked } from "./lock.ts";
import { totp } from "./totp.ts";

export { API };

/** Four random capital letters, so a rerun never meets the names of the last run. */
export function runMark(): string {
  return Array.from({ length: 4 }, () => String.fromCharCode(65 + randomInt(26))).join("");
}

/** The demo agency speaks Spanish by default; the flows read the English words. */
export async function english(context: BrowserContext): Promise<void> {
  await context.addCookies([
    { name: "tl_lang", value: "en", url: ORIGINS.staff },
    { name: "tl_lang", value: "en", url: ORIGINS.field },
  ]);
}

/**
 * Opens a screen and waits for it to settle. A dev server compiles a page on its
 * first visit and hydrates it after; a dialog opened before then is thrown away.
 */
export async function open(page: Page, url: string): Promise<void> {
  await page.goto(url, { waitUntil: "networkidle" });
}

/** The open form. The "What's new" toast is a dialog too, and it is not the one the flow works in (REL-18). */
export const openDialog = (page: Page): Locator => page.getByRole("dialog").and(page.locator(":not(.toast)"));

/**
 * Sends the open dialog's form with its button and waits for the dialog to
 * close and the page to refresh. If it stays open, the failure says what it shows.
 */
export async function save(page: Page, button: string, opts: { acknowledge?: boolean } = {}): Promise<void> {
  const dialog = openDialog(page);
  await dialog.getByRole("button", { name: button, exact: true }).click();
  // STAFF-04, AUTH-05: a warning to acknowledge, such as a seeded person's credential that lapsed since the seed ran.
  const understand = dialog.getByRole("checkbox", { name: "I understand. Save it anyway." });
  if (opts.acknowledge && (await understand.waitFor({ timeout: 3_000 }).then(() => true, () => false))) {
    await understand.check();
    await dialog.getByRole("button", { name: button, exact: true }).click();
  }
  try {
    await expect(dialog).toBeHidden();
  } catch {
    throw new Error(`The dialog stayed open after "${button}". It shows: ${await dialog.innerText()}`);
  }
  await page.waitForLoadState("networkidle");
}

/** Chooses the one option whose words match, such as a person listed as "Harpreet Mann, Behavior consultant". */
export async function choose(select: Locator, label: RegExp): Promise<void> {
  const options = await select.locator("option").allTextContents();
  const found = options.filter((o) => label.test(o));
  expect(found, `one option matching ${label} among ${options.join(" | ")}`).toHaveLength(1);
  await select.selectOption({ label: found[0]! });
}

/** A day as YYYY-MM-DD, counted from today on this machine's clock. */
export function dayFrom(today: string, days: number): string {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * PLAT-08: sets a date field (DateField, found by its label) to a YYYY-MM-DD day
 * the way a person does: types it into a typed date, or opens the calendar and
 * walks to the month. The flows read English, so the typed order is month, day, year.
 */
export async function fillDate(field: Locator, day: string): Promise<void> {
  const page = field.page();
  const [y, m, d] = day.split("-");
  if ((await field.getAttribute("data-date-field")) === "type") {
    await field.getByRole("spinbutton").first().click();
    await page.keyboard.type(`${m}${d}${y}`);
    await expect(field.locator("input")).toHaveValue(day);
    return;
  }
  await field.getByRole("button").click();
  const target = page.locator(`[data-date="${day}"][data-in-month]`);
  for (let step = 0; step < 36 && !(await target.isVisible()); step++) {
    const shown = (await page.locator("[data-date][data-in-month]").first().getAttribute("data-date")) ?? day;
    await page.getByRole("button", { name: shown.slice(0, 7) < day.slice(0, 7) ? "Next month" : "Previous month" }).click();
  }
  await target.click();
  await expect(field.locator("input")).toHaveValue(day);
  // The calendar fades out: the next date field would find two.
  await expect(page.getByRole("button", { name: "Next month" })).toHaveCount(0);
}

/** The browser's clock. The API reads "today" and shows times on the reader's zone (D-26, TIME_ZONE_HEADER). */
export const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The API as a saved login, for setup a flow does not test. It carries the
 * login's cookie, its app's host (another agency's for a T&K login) and the
 * browser's time zone, as the app's own server does.
 */
export async function staffApi(login: LoginName = "owner"): Promise<Api> {
  const origin = new URL(originOf(LOGINS[login]));
  const saved = JSON.parse(readFileSync(stateFile(login), "utf8")) as { cookies: { name: string; value: string; domain: string }[] };
  const cookie = saved.cookies
    .filter((c) => c.domain.replace(/^\./, "") === origin.hostname)
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  const ctx = await request.newContext({ extraHTTPHeaders: { cookie, "x-forwarded-host": origin.host, "x-time-zone": ZONE } });
  return new Api(ctx);
}

export class Api {
  readonly ctx: APIRequestContext;

  constructor(ctx: APIRequestContext) {
    this.ctx = ctx;
  }

  /** One call; a 4xx or 5xx fails the test with the API's own message. The dev API restarts when a shared file changes, so a refused connection is tried again. */
  async call<T>(method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
    for (let i = 0; ; i++) {
      try {
        const res = await this.ctx.fetch(`${API}${path}`, { method, data: body === undefined ? undefined : body });
        if (res.status() >= 500 && i < 5) {
          await new Promise((r) => setTimeout(r, 2_000));
          continue;
        }
        if (!res.ok()) throw new Error(`${method} ${path} answered ${res.status()}: ${await res.text()}`);
        return (res.status() === 204 ? null : await res.json()) as T;
      } catch (e) {
        if (i < 5 && /ECONNREFUSED|ECONNRESET|socket hang up/.test(String(e))) {
          await new Promise((r) => setTimeout(r, 2_000));
          continue;
        }
        throw e;
      }
    }
  }

  get<T>(path: string) {
    return this.call<T>("GET", path);
  }
  post<T>(path: string, body: unknown = {}) {
    return this.call<T>("POST", path, body);
  }
  put<T>(path: string, body: unknown) {
    return this.call<T>("PUT", path, body);
  }
  patch<T>(path: string, body: unknown) {
    return this.call<T>("PATCH", path, body);
  }

  dispose() {
    return this.ctx.dispose();
  }
}

/** The parts of the API's answers the flows read. */
interface Center {
  id: string;
  name: string;
  shortName: string | null;
  services: { id: string; kind: string | null; active: boolean }[];
}
interface Client {
  id: string;
  authorizations: { id: string; number: string }[];
}

export interface Made {
  clientId: string;
  authorizationId: string;
  number: string;
}

/**
 * Setup: a client named "Flow Test <mark>" at a Regional Center with one
 * authorization for one of its services, crisis unless named. For flows that
 * start from a client already on file.
 */
export async function makeClient(
  api: Api,
  mark: string,
  opts: { center?: string; service?: "crisis" | "fbs"; bcbaId?: string | null; startDate: string; endDate: string; units: number },
): Promise<Made> {
  const kind = opts.service ?? "crisis";
  const centers = await api.get<{ items: Omit<Center, "services">[] }>("/settings/regional-centers");
  const centerId = opts.center ?? centers.items.find((c) => c.shortName === "BRC")!.id;
  const center = await api.get<Center>(`/settings/regional-centers/${centerId}`);
  const service = center.services.find((s) => s.kind === kind && s.active);
  if (!service) throw new Error(`${center.name} offers no active ${kind} service`);
  const client = await api.post<Client>("/clients", {
    firstName: "Flow Test",
    lastName: mark,
    dob: "2013-04-02",
    regionalCenterId: centerId,
    services: [kind],
    coordinatorName: `Coordinator ${mark}`,
    coordinatorEmail: `coordinator.${mark.toLowerCase()}@example.test`,
    coordinatorPhone: "(559) 555-0123",
    // A BCBA's credential may have lapsed since the seed ran (STAFF-04): the flows are not about that.
    ...(opts.bcbaId ? { bcbaId: opts.bcbaId, acknowledge: true } : {}),
  });
  const number = `FT${mark}01`;
  const after = await api.post<Client>(`/clients/${client.id}/authorizations`, {
    vendorServiceId: service.id,
    number,
    startDate: opts.startDate,
    endDate: opts.endDate,
    unitsAuthorized: opts.units,
  });
  return { clientId: client.id, authorizationId: after.authorizations.find((a) => a.number === number)!.id, number };
}

/** The owner connection to the local database, inside the demo agency. For setup the API has no way to do, such as visits in a past month. */
export async function inDemoDb<T>(fn: (db: ReturnType<typeof connect>["db"]) => Promise<T>): Promise<T> {
  const url = process.env.DATABASE_OWNER_URL ?? "";
  if (!/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) throw new Error("The flow tests write to the database directly only when it is local");
  const { db, close } = connect(url, { max: 1 });
  try {
    await db.execute(sql`select set_config('app.tenant_id', (select id::text from platform.tenants where slug = 'demo'), false)`);
    return await fn(db);
  } finally {
    await close();
  }
}

/** The newest set-password link Mailpit holds for this address (PLAT-01 invite). */
export async function inviteLink(email: string): Promise<string> {
  const mail = await request.newContext({ baseURL: MAILPIT });
  try {
    for (let i = 0; i < 30; i++) {
      const found = (await (await mail.get(`/api/v1/search?query=${encodeURIComponent(`to:${email}`)}&limit=1`)).json()) as { messages: { ID: string }[] };
      if (found.messages[0]) {
        const text = ((await (await mail.get(`/api/v1/message/${found.messages[0].ID}`)).json()) as { Text: string }).Text;
        const link = text.match(/https?:\/\/\S+\/set-password\?token=[\w.-]+/)?.[0];
        if (link) return link;
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error(`No invite email for ${email} in Mailpit`);
  } finally {
    await mail.dispose();
  }
}

/** Signs in on the staff app's own sign-in page. */
export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await open(page, `${ORIGINS.staff}/sign-in`);
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

/**
 * A new staff member's first sign-in, as they do it: the invite email's link,
 * a password, then two-step turned on from the key the page shows (PLAT-01).
 * Ends signed in, on the page the app sends them to.
 */
export async function firstSignIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto(await inviteLink(email));
  await page.getByLabel("New password").fill(password);
  await page.getByLabel("Type it again").fill(password);
  await page.getByRole("button", { name: "Set password" }).click();
  await expect(page.getByRole("heading", { name: "Password set" })).toBeVisible();
  await signIn(page, email, password);
  await expect(page.getByRole("heading", { name: "Turn on two-step sign-in" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Next: Scan the code" }).click();
  const shown = page.locator("code").first();
  await expect(shown).toBeVisible();
  const key = (await shown.innerText()).replace(/\s/g, "");
  await page.getByLabel("Code from the app").or(page.getByRole("group", { name: "Code from the app" })).first().click();
  // The code goes in by itself once all six digits are typed.
  await page.keyboard.type(totp(key));
  await page.getByRole("button", { name: "I saved them" }).click();
  await expect(page.getByRole("heading", { name: "Two-step sign-in is on" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForLoadState("networkidle");
}

/** A password for a staff member a flow makes: long enough, and never a real one. */
export const flowPassword = (mark: string) => `flow test ${mark.toLowerCase()} synthetic password`;

// Field visits (flows 2, 3 and 8): a booked visit, a card to scan and a place to stand.

/** Today and the time now on the browser's clock: "2026-12-11" and minutes since midnight. */
export function clockNow(): { day: string; minutes: number } {
  const now = new Date();
  const day = now.toLocaleDateString("en-CA", { timeZone: ZONE });
  const [h, m] = now.toLocaleTimeString("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).split(":").map(Number);
  return { day, minutes: h! * 60 + m! };
}

const hhmm = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export interface NewClient {
  id: string;
  /** "Flow Test QZWK". */
  name: string;
  authorizationId: string;
  /** The token of the client's card, as its QR code carries it. */
  token: string;
}

interface CardSheet {
  card: { shortCode: string; url: string | null } | null;
}

/** The token in a card's link (…/c/<token>). */
export function tokenOf(sheet: CardSheet): string {
  const token = sheet.card?.url?.match(/\/c\/([A-Z2-7]{26})$/)?.[1];
  if (!token) throw new Error(`the card has no link with a token: ${JSON.stringify(sheet.card)}`);
  return token;
}

/**
 * A client for a field visit: "Flow Test <mark>" with a Focus Based Services
 * authorization of 40 units this month to a year on, and the card every new
 * client gets (CLIENT-04). The BCBA, when named, supervises the client.
 */
export async function newClient(owner: Api, mark: string, opts: { bcbaId?: string } = {}): Promise<NewClient> {
  const { day } = clockNow();
  const made = await makeClient(owner, mark, { service: "fbs", bcbaId: opts.bcbaId ?? null, startDate: `${day.slice(0, 7)}-01`, endDate: dayFrom(day, 360), units: 40 });
  const sheet = await owner.get<CardSheet>(`/clients/${made.clientId}/card`);
  return { id: made.clientId, name: `Flow Test ${mark}`, authorizationId: made.authorizationId, token: tokenOf(sheet) };
}

/** A booked visit's length. Short, so a day holds many runs: a person cannot be in two places at once. */
const VISIT_MINUTES = 5;

/**
 * Books a 5-minute home visit today in the first free slot of the staff
 * member's day, from now on, then earlier in the day. Runs before have filled
 * other slots. The day's visits say which slots are taken; a login that sees
 * only some of them (a BCBA) finds the rest when the API refuses a clash.
 */
export async function bookToday(owner: Api, v: { clientId: string; authorizationId: string; staffId: string }): Promise<string> {
  const { day, minutes } = clockNow();
  const at = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const list = await owner
    .get<{ items: { status: string; scheduledStart: { time: string }; scheduledEnd: { day: string; time: string } }[] }>(`/visits?day=${day}&staff=${v.staffId}`)
    .catch(() => ({ items: [] }));
  const taken = list.items
    .filter((x) => x.status !== "cancelled")
    .map((x) => [at(x.scheduledStart.time), x.scheduledEnd.day === day ? at(x.scheduledEnd.time) : 24 * 60] as const);
  const free = (s: number) => taken.every(([a, b]) => s + VISIT_MINUTES <= a || s >= b);
  const now = Math.floor(minutes / VISIT_MINUTES) * VISIT_MINUTES;
  const later = Array.from({ length: (24 * 60 - now) / VISIT_MINUTES }, (_, i) => now + i * VISIT_MINUTES);
  const earlier = Array.from({ length: now / VISIT_MINUTES }, (_, i) => now - (i + 1) * VISIT_MINUTES);
  for (const start of [...later, ...earlier].filter(free)) {
    const end = Math.min(start + VISIT_MINUTES, 24 * 60 - 1);
    try {
      const made = await owner.post<{ id: string }>("/visits", { ...v, day, start: hhmm(start), end: hhmm(end), location: "home", acknowledge: true });
      return made.id;
    } catch (e) {
      if (/answered 400: .*already has/.test(String(e))) continue;
      throw e;
    }
  }
  throw new Error(`no free ${VISIT_MINUTES} minutes left today for staff ${v.staffId}`);
}

/** Checks the consultant out of a visit, submits a short note and then the visit (D-128), as setup or to leave the day tidy. */
export async function finishVisit(visitId: string, narrative = "Practised the morning routine with one reminder."): Promise<void> {
  const consultant = await staffApi("consultant");
  await consultant.post(`/visits/${visitId}/check-out`, { point: null, deviceTime: new Date().toISOString() });
  await consultant.put(`/visits/${visitId}/note`, { answers: { narrative } });
  await consultant.post(`/visits/${visitId}/note/submit`);
  await consultant.put(`/visits/${visitId}/service-log/location`, { place: "on_site" });
  await consultant.put(`/visits/${visitId}/service-log/details`, { servicesPerformed: narrative, additionalDetails: null, answers: {} });
  await consultant.post(`/visits/${visitId}/submit`);
  await consultant.dispose();
}

/** The id of a staff member of the login's agency, by name. */
export async function staffId(api: Api, name: string): Promise<string> {
  const { items } = await api.get<{ items: { id: string; name: string }[] }>("/staff");
  const id = items.find((s) => s.name === name)?.id;
  if (!id) throw new Error(`no staff member named ${name}`);
  return id;
}

/**
 * The phone's camera, for the visit code scanner: a canvas that shows whatever
 * showCode last put in front of it. A real camera's start-up is not tested.
 */
export async function cardCamera(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const size = 480;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const draw = () => {
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, size, size);
      const rows = (window as unknown as { __code?: boolean[][] }).__code;
      if (!rows) return;
      const cell = Math.floor(size / rows.length);
      const offset = Math.floor((size - cell * rows.length) / 2);
      ctx.fillStyle = "#000";
      rows.forEach((row, y) => row.forEach((on, x) => on && ctx.fillRect(offset + x * cell, offset + y * cell, cell, cell)));
    };
    draw();
    setInterval(draw, 100);
    navigator.mediaDevices.getUserMedia = async () => canvas.captureStream(15);
  });
}

/** Holds a QR code with this text up to the camera, on this page and the pages after it. */
export async function showCode(page: Page, text: string): Promise<void> {
  const rows = encode(text, { ecc: "M", border: 4 }).data;
  await page.context().addInitScript((r: boolean[][]) => {
    (window as unknown as { __code?: boolean[][] }).__code = r;
  }, rows);
  await page.evaluate((r: boolean[][]) => {
    (window as unknown as { __code?: boolean[][] }).__code = r;
  }, rows);
}

/** A place in Fresno, where the demo agency works. New clients have no point on the map in dev (no geocoder). */
export async function standAt(context: BrowserContext, origin: string, point = { latitude: 36.7378, longitude: -119.7871 }): Promise<void> {
  await context.grantPermissions(["geolocation"], { origin });
  await context.setGeolocation({ ...point, accuracy: 10 });
}

/** Someone at a desk: the office apps on a 1440 px screen, signed in, in English and past the consultant app lock (PLAT-01), whatever device the project emulates. */
export async function atDesk(browser: Browser, name: LoginName): Promise<BrowserContext> {
  const context = await browser.newContext({ storageState: stateFile(name), viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  await inEnglish(context, originOf(LOGINS[name]));
  await keepUnlocked(context);
  return context;
}

/** Someone on the device the project emulates (a phone in the phone project), signed in, in English and past the consultant app lock (PLAT-01). */
export async function onDevice(browser: Browser, name: LoginName): Promise<BrowserContext> {
  const context = await browser.newContext({ storageState: stateFile(name) });
  await inEnglish(context, originOf(LOGINS[name]));
  await keepUnlocked(context);
  return context;
}

/** VISIT-21: what check-in passed or flagged is on the visit screen; on a phone it is the Details tab. */
export async function showChecks(page: Page): Promise<void> {
  await expect(page.getByRole("link", { name: "Check out" })).toBeVisible();
  const details = page.getByRole("tab", { name: /^Details/ });
  if (await details.isVisible()) await details.click();
}

/** English words on these origins: the demo agency's default language is Spanish. */
export async function inEnglish(context: BrowserContext, ...origins: string[]): Promise<void> {
  await context.addCookies(
    origins.flatMap((o) => {
      const domain = new URL(o).hostname;
      return [
        { name: "tl_lang", value: "en", domain, path: "/" },
        { name: "portal_lang", value: "en", domain, path: "/" },
      ];
    }),
  );
}

/** A message in the corner of the screen, such as "Submitted for review". */
export const said = (page: Page, text: string | RegExp) => page.getByRole("region", { name: "Notifications" }).getByText(text).first();
