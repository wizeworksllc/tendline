// PLAT-01: asking for a reset link answers before the email goes, so the answer time does not
// show whether the address has an account. Synthetic names and addresses only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { memoryEmail, type EmailAdapter } from "@tendline/adapter-email";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { addOperator, createAuth, type Auth } from "../src/index.ts";

const CONSOLE = "console.example.test";
const options = (db: TestDatabase["owner"]["db"], email: EmailAdapter) => ({
  db,
  email,
  secret: "test-only-secret-at-least-32-characters-long",
  allowedHosts: [CONSOLE],
  hostOf: (h: Headers) => h.get("x-forwarded-host") ?? h.get("host") ?? "",
  trustProxyHeaders: true,
  secureCookies: true,
  rateLimit: false,
  consoleHost: CONSOLE,
});

let t: TestDatabase;
let open: () => void = () => {};
const gate = new Promise<void>((resolve) => (open = resolve));
const mail = memoryEmail();
// The mail service is slow: nothing is sent until the gate opens.
const slowMail: EmailAdapter = { send: async (m) => gate.then(() => mail.send(m)) };
const tasks: Promise<unknown>[] = [];
let auth: Auth;

beforeAll(async () => {
  t = await createTestDatabase();
  // The operator is made by an auth that waits for its email, as the CLI does.
  await addOperator(createAuth(options(t.owner.db, memoryEmail())), t.owner.db, {
    name: "Rowan Ibarra",
    email: "rowan@ops.example.test",
    roles: ["platform_admin"],
    consoleHost: CONSOLE,
  });
  auth = createAuth({ ...options(t.owner.db, slowMail), background: (task) => void tasks.push(task) });
});
afterAll(async () => {
  open();
  await t?.drop();
});

const ask = (email: string) => {
  const origin = `https://${CONSOLE}`;
  const headers = new Headers({ host: CONSOLE, "x-forwarded-host": CONSOLE, origin });
  return auth.api.requestPasswordReset({
    body: { email },
    headers,
    request: new Request(`${origin}/api/v1/auth/request-password-reset`, { method: "POST", headers }),
  });
};

describe("PLAT-01 asking for a reset link", () => {
  it("answers before the email to an account is sent, then sends it", async () => {
    const answer = await ask("rowan@ops.example.test");
    expect(answer.status).toBe(200);
    expect(mail.sent).toHaveLength(0);
    expect(tasks).toHaveLength(1);
    open();
    await Promise.all(tasks);
    expect(mail.sent.map((m) => m.to)).toEqual(["rowan@ops.example.test"]);
  });

  it("gives an address with no account the same answer, and sends nothing", async () => {
    const before = tasks.length;
    const answer = await ask("nobody@ops.example.test");
    expect(answer.status).toBe(200);
    expect(tasks).toHaveLength(before);
  });
});
