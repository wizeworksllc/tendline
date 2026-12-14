// PLAT-01: the set-password page checks its link when it opens: a good link names the account
// and stays usable; a used or made-up one is dead. Synthetic names and addresses only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { memoryEmail } from "@tendline/adapter-email";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { addOperator, createAuth, type Auth } from "../src/index.ts";

const CONSOLE = "console.example.test";
const ORIGIN = `https://${CONSOLE}`;
const EMAIL = "marisol@ops.example.test";

let t: TestDatabase;
let auth: Auth;
const mail = memoryEmail();

beforeAll(async () => {
  t = await createTestDatabase();
  auth = createAuth({
    db: t.owner.db,
    email: mail,
    secret: "test-only-secret-at-least-32-characters-long",
    allowedHosts: [CONSOLE],
    hostOf: (h: Headers) => h.get("x-forwarded-host") ?? h.get("host") ?? "",
    trustProxyHeaders: true,
    secureCookies: true,
    rateLimit: false,
    consoleHost: CONSOLE,
  });
  // The operator's invite is a set-password link, the same link a reset sends.
  await addOperator(auth, t.owner.db, { name: "Marisol Quintero", email: EMAIL, roles: ["platform_admin"], consoleHost: CONSOLE });
});
afterAll(async () => {
  await t?.drop();
});

/** The token in the newest set-password link sent to this address. */
const tokenFor = (to: string) => {
  const message = mail.sent.filter((m) => m.to === to).at(-1);
  const token = message?.text.match(/set-password\?token=([^\s"&]+)/)?.[1];
  if (!token) throw new Error("no set-password link was sent");
  return decodeURIComponent(token);
};

/** The browser's way in: the API's own handler, as the page's server calls it (no cookie). */
const check = async (token: string) => {
  const res = await auth.handler(
    new Request(`${ORIGIN}/api/v1/auth/set-password-link`, {
      method: "POST",
      headers: { "content-type": "application/json", host: CONSOLE, "x-forwarded-host": CONSOLE },
      body: JSON.stringify({ token }),
    }),
  );
  return { status: res.status, body: (await res.json()) as unknown };
};

describe("PLAT-01 checking a set-password link", () => {
  it("names the account for a good link, and leaves the link usable", async () => {
    const token = tokenFor(EMAIL);
    expect(await check(token)).toEqual({ status: 200, body: { valid: true, email: EMAIL } });
    // Checked twice: still good, so the check did not use it up.
    expect(await check(token)).toEqual({ status: 200, body: { valid: true, email: EMAIL } });
    const headers = new Headers({ host: CONSOLE, "x-forwarded-host": CONSOLE });
    const reset = await auth.api.resetPassword({ body: { token, newPassword: "a long enough test phrase" }, headers });
    expect(reset.status).toBe(true);
  });

  it("says a used link is dead", async () => {
    const used = tokenFor(EMAIL);
    expect(await check(used)).toEqual({ status: 200, body: { valid: false } });
  });

  it("says a made-up link is dead, without naming anyone", async () => {
    expect(await check("made-up-token-0000000000")).toEqual({ status: 200, body: { valid: false } });
  });
});
