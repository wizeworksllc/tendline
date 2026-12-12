// Shared by the user-flow tests (test/flows/). They write to the shared dev
// database, so every name they make carries a run mark and they only add rows.
// Synthetic people only: names "Flow Test <mark>", emails at example.test,
// phones 555-01xx.
import { readFileSync } from "node:fs";
import { expect, request, type APIRequestContext, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { connect } from "@tendline/db";
import { sql } from "drizzle-orm";
import { MAILPIT, ORIGINS, stateFile, type LoginName } from "./places.ts";
import { totp } from "./totp.ts";

/** The API the dev servers use. Node reaches it by its IP; the agency comes from the forwarded host (TEN-02). */
export const API = process.env.FLOW_API_URL ?? "http://127.0.0.1:4000/api/v1";

/** Four random capital letters, so a rerun never meets the names of the last run. */
export function runMark(): string {
  return Array.from({ length: 4 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join("");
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

/**
 * Sends the open dialog's form with its button and waits for the dialog to
 * close and the page to refresh. If it stays open, the failure says what it shows.
 */
export async function save(page: Page, button: string, opts: { acknowledge?: boolean } = {}): Promise<void> {
  const dialog = page.getByRole("dialog");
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
 * The API as a saved staff login, for setup a flow does not test. It carries
 * the login's cookie and the staff app's host, as the staff app does itself.
 */
export async function staffApi(login: LoginName = "owner"): Promise<Api> {
  const saved = JSON.parse(readFileSync(stateFile(login), "utf8")) as { cookies: { name: string; value: string }[] };
  const cookie = saved.cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  const ctx = await request.newContext({ extraHTTPHeaders: { cookie, "x-forwarded-host": new URL(ORIGINS.staff).host } });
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
  post<T>(path: string, body: unknown) {
    return this.call<T>("POST", path, body);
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
 * authorization for its crisis service. For flows that start from a client
 * already on file.
 */
export async function makeClient(
  api: Api,
  mark: string,
  opts: { center?: string; bcbaId?: string | null; startDate: string; endDate: string; units: number },
): Promise<Made> {
  const centers = await api.get<{ items: Omit<Center, "services">[] }>("/settings/regional-centers");
  const centerId = opts.center ?? centers.items.find((c) => c.shortName === "BRC")!.id;
  const center = await api.get<Center>(`/settings/regional-centers/${centerId}`);
  const service = center.services.find((s) => s.kind === "crisis" && s.active)!;
  const client = await api.post<Client>("/clients", {
    firstName: "Flow Test",
    lastName: mark,
    dob: "2013-04-02",
    regionalCenterId: centerId,
    services: ["crisis"],
    coordinatorName: `Coordinator ${mark}`,
    coordinatorEmail: `coordinator.${mark.toLowerCase()}@example.test`,
    coordinatorPhone: "(559) 555-0123",
    ...(opts.bcbaId ? { bcbaId: opts.bcbaId } : {}),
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
  await page.getByRole("button", { name: "Continue" }).click();
  const shown = page.locator("code").first();
  await expect(shown).toBeVisible();
  const key = (await shown.innerText()).replace(/\s/g, "");
  await page.getByLabel("Code from the app").or(page.getByRole("group", { name: "Code from the app" })).first().click();
  // The code goes in by itself once all six digits are typed.
  await page.keyboard.type(totp(key));
  await page.getByRole("button", { name: "I saved them" }).click();
  await page.waitForLoadState("networkidle");
}

/** A password for a staff member a flow makes: long enough, and never a real one. */
export const flowPassword = (mark: string) => `flow test ${mark.toLowerCase()} synthetic password`;
