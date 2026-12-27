// Signs in every test login once and saves its cookies (.auth/<name>.json) for
// the other tests. Staff, consultants and operators pass the two-step check
// with a key the tests keep in .auth/keys.json. A login whose key is missing
// has its two-step reset in the local database first, then set up again.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { expect, request, test as setup, type Browser, type BrowserContext } from "@playwright/test";
import { connect } from "@tendline/db";
import { sql } from "drizzle-orm";
import { API, AUTH_DIR, KEYS_FILE, LOGINS, MAILPIT, ORIGINS, originOf, stateFile, TWO_STEP, type LoginName } from "../src/places.ts";
import { totp } from "../src/totp.ts";
import { keepUnlocked, LOCK_CODE } from "../src/lock.ts";

const password = process.env.DEV_STAFF_PASSWORD ?? "";
type Keys = Partial<Record<LoginName, string>>;

function readKeys(): Keys {
  return existsSync(KEYS_FILE) ? (JSON.parse(readFileSync(KEYS_FILE, "utf8")) as Keys) : {};
}

/** Turns two-step off for each test login asked for with no saved key, so setup can turn it on with a known one. Local database only. */
async function resetTwoStep(keys: Keys, asked: (n: LoginName) => boolean): Promise<void> {
  // Only the ones this run signs in: other stacks share the database, and a reset ends their sign-ins.
  const missing = TWO_STEP.filter((n) => asked(n) && !keys[n]).map((n) => LOGINS[n].email);
  if (!missing.length) return;
  const url = process.env.DATABASE_OWNER_URL ?? "";
  if (!/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) throw new Error("The browser tests reset two-step sign-in only on a local database");
  const { db, close } = connect(url, { max: 1 });
  for (const email of missing) {
    await db.execute(sql`delete from auth.two_factor where user_id = (select id from auth.user where email = ${email})`);
    await db.execute(sql`update auth.user set two_factor_enabled = false where email = ${email}`);
  }
  await close();
}

type Call = (path: string, data: unknown) => Promise<{ status: number; body: string }>;

/**
 * Opens the app's own address and calls its auth routes from inside it. Not the
 * sign-in page: it goes on by itself once the session is there, in the middle of
 * a call. Chrome resolves names such as app.demo.localhost and Node does not, and the
 * cookies land in the browser context, ready to save.
 */
async function openApp(browser: Browser, origin: string): Promise<{ context: BrowserContext; call: Call }> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${origin}/api/v1/auth/get-session`);
  const once: Call = (path, data) =>
    page.evaluate(
      async ([p, d]) => {
        const r = await fetch(p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) });
        return { status: r.status, body: await r.text() };
      },
      [path, data] as const,
    );
  // The dev API restarts when a shared file changes: wait for it rather than fail.
  const call: Call = async (path, data) => {
    for (let i = 0; ; i++) {
      const res = await once(path, data);
      if (res.status < 500 || i === 10) return res;
      await new Promise((r) => setTimeout(r, 2_000));
    }
  };
  return { context, call };
}

async function verify(call: Call, key: string): Promise<void> {
  let res = await call("/api/v1/auth/two-factor/verify-totp", { code: totp(key) });
  if (res.status !== 200) {
    // The code may have just rolled over: try the next one.
    await new Promise((r) => setTimeout(r, 30_000 - (Date.now() % 30_000) + 500));
    res = await call("/api/v1/auth/two-factor/verify-totp", { code: totp(key) });
  }
  expect(res.status, "two-step code").toBe(200);
}

async function passwordSignIn(browser: Browser, name: LoginName, origin: string, keys: Keys): Promise<BrowserContext> {
  const { context, call } = await openApp(browser, origin);
  const res = await call("/api/v1/auth/sign-in/email", { email: LOGINS[name].email, password });
  expect(res.status, `password sign-in for ${name}`).toBe(200);
  const body = JSON.parse(res.body) as { twoFactorRedirect?: boolean };
  if (body.twoFactorRedirect) {
    await verify(call, keys[name]!);
  } else {
    const on = await call("/api/v1/auth/two-factor/enable", { password });
    expect(on.status, "turn on two-step").toBe(200);
    const key = new URL((JSON.parse(on.body) as { totpURI: string }).totpURI).searchParams.get("secret")!;
    keys[name] = key;
    writeFileSync(KEYS_FILE, JSON.stringify(keys, null, 2));
    await verify(call, key);
  }
  return context;
}

/** The portal signs in with an emailed code, read back from Mailpit. */
async function codeSignIn(browser: Browser, origin: string, email: string): Promise<BrowserContext> {
  const { context, call } = await openApp(browser, origin);
  const asked = Date.now();
  const sent = await call("/api/v1/auth/email-otp/send-verification-otp", { email, type: "sign-in" });
  expect(sent.status, "send portal code").toBe(200);
  const mail = await request.newContext({ baseURL: MAILPIT });
  let code: string | undefined;
  for (let i = 0; i < 30 && !code; i++) {
    const found = (await (await mail.get(`/api/v1/search?query=${encodeURIComponent(`to:${email}`)}&limit=5`)).json()) as { messages: { Subject: string; Created: string }[] };
    code = found.messages.find((m) => Date.parse(m.Created) >= asked - 2_000 && /sign-in code/.test(m.Subject))?.Subject.match(/(\d{6})/)?.[1];
    if (!code) await new Promise((r) => setTimeout(r, 500));
  }
  await mail.dispose();
  expect(code, "portal code email").toBeTruthy();
  const res = await call("/api/v1/auth/sign-in/email-otp", { email, otp: code });
  expect(res.status, "portal code sign-in").toBe(200);
  return context;
}

/** Each app's "who am I" call. It passes the API's idle and two-step checks, which the auth route does not. */
const ME = { staff: "/me", field: "/me", console: "/platform/me", portal: "/portal/me" } as const;

/**
 * PLAT-01: asks the API itself whether the session is still in use: 200, or
 * 401 once it has sat unused past the idle limit. The app's own pages cannot
 * say: one run with sign-in off (TENDLINE_DEV_NO_AUTH=1) opens for anyone, so a
 * session the API has ended looked signed in and every page then went round
 * between the page and sign-in. Null when the API cannot be reached.
 */
async function apiAccepts(context: BrowserContext, name: LoginName, origin: string): Promise<boolean | null> {
  const cookie = (await context.cookies(origin)).map((c) => `${c.name}=${c.value}`).join("; ");
  const res = await fetch(`${API}${ME[LOGINS[name].app]}`, { headers: { cookie, "x-forwarded-host": new URL(origin).host } }).catch(() => null);
  return res ? res.ok : null;
}

/** True when the saved cookies for this login still hold a session that has passed two-step and is not idle. */
async function stillSignedIn(browser: Browser, name: LoginName, origin: string): Promise<boolean> {
  if (!existsSync(stateFile(name))) return false;
  const context = await browser.newContext({ storageState: stateFile(name) });
  try {
    const page = await context.newPage();
    // The dev API restarts when a shared file changes, and many test runs share its rate limit
    // (429): wait for it rather than sign in again, which the limit would refuse too.
    for (let i = 0; ; i++) {
      const res = await page.goto(`${origin}/api/v1/auth/get-session`).catch(() => null);
      const status = res?.status() ?? 500;
      if ((status < 500 && status !== 429) || i === 10) {
        if (status !== 200 || !((await res?.text()) ?? "").includes('"user"')) return false;
        break;
      }
      await new Promise((r) => setTimeout(r, status === 429 ? 10_000 : 2_000));
    }
    // PLAT-01: a session unused for 15 minutes is ended by the API, which the auth route does not check.
    if ((await apiAccepts(context, name, origin)) === false) return false;
    // A signed-in page checks it too, when the app asks for sign-in.
    await page.goto(`${origin}/`);
    return !/\/(sign-in|two-step)/.test(new URL(page.url()).pathname);
  } finally {
    await context.close();
  }
}

setup("sign in every test login", async ({ browser }) => {
  setup.setTimeout(240_000);
  expect(password.length, "DEV_STAFF_PASSWORD in .env").toBeGreaterThan(11);
  mkdirSync(AUTH_DIR, { recursive: true });
  const keys = readKeys();
  // A stack of your own may run only some apps: E2E_LOGINS=owner signs in just those.
  const only = process.env.E2E_LOGINS?.split(",");
  const asked = (n: LoginName) => !only || only.includes(n);
  await resetTwoStep(keys, asked);
  for (const name of (Object.keys(LOGINS) as LoginName[]).filter(asked)) {
    const login = LOGINS[name];
    // A saved sign-in that still works is kept: signing in on every run trips the code and password rate limits.
    if (await stillSignedIn(browser, name, originOf(login))) continue;
    const context = login.app === "portal" ? await codeSignIn(browser, ORIGINS.portal, login.email) : await passwordSignIn(browser, name, originOf(login), keys);
    await context.storageState({ path: stateFile(name) });
    await context.close();
  }
  for (const name of (Object.keys(LOGINS) as LoginName[]).filter((n) => LOGINS[n].app === "field" && (!only || only.includes(n)))) {
    await withLockCode(browser, name, originOf(LOGINS[name]));
  }
});

/** PLAT-01: the consultant app asks a new phone for a lock code before it opens. The tests' phone chooses one and keeps it with the saved sign-in. */
async function withLockCode(browser: Browser, name: LoginName, origin: string): Promise<void> {
  const context = await browser.newContext({ storageState: stateFile(name) });
  await keepUnlocked(context);
  const page = await context.newPage();
  await page.goto(`${origin}/`);
  // Found by its boxes, not its words: the demo agency opens in Spanish. Choosing a code has two rows of six.
  const cells = page.locator("[data-app-lock] input");
  const asked = await cells.nth(6).waitFor({ timeout: 10_000 }).then(() => true, () => false);
  if (asked) {
    await cells.nth(0).click();
    await page.keyboard.type(LOCK_CODE);
    await cells.nth(6).click();
    await page.keyboard.type(LOCK_CODE);
    await page.locator("[data-app-lock] .btn-primary").click();
    await expect(page.locator("[data-app-lock]")).toHaveCount(0);
    await context.storageState({ path: stateFile(name) });
  }
  await context.close();
}
