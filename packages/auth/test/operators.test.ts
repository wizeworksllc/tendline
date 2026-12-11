// TEN-06, D-32: adding a console operator. Synthetic names and addresses only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { memoryEmail } from "@tendline/adapter-email";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { addOperator, createAuth, type Auth } from "../src/index.ts";

const CONSOLE = "console.example.test";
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
    hostOf: (h) => h.get("x-forwarded-host") ?? h.get("host") ?? "",
    trustProxyHeaders: true,
    secureCookies: true,
    rateLimit: false,
    consoleHost: CONSOLE,
  });
});
afterAll(async () => {
  await t?.drop();
});

const operatorRow = async (email: string) =>
  (await t.owner.db.execute<{ name: string; roles: string[]; active: boolean }>(
    sql`select name, roles, active from platform.operators where email = ${email}`,
  ))[0];

describe("TEN-06 adding a console operator", () => {
  it("makes the account and the operator, and emails a set-password link to the console", async () => {
    await addOperator(auth, t.owner.db, { name: "Morgan Hale", email: "Morgan@Ops.Example.test", roles: ["platform_admin"], consoleHost: CONSOLE });
    expect(await operatorRow("morgan@ops.example.test")).toEqual({ name: "Morgan Hale", roles: ["platform_admin"], active: true });
    const sent = mail.sent.at(-1)!;
    expect(sent.to).toBe("morgan@ops.example.test");
    expect(sent.subject).toBe("Set your password");
    expect(sent.text).toMatch(new RegExp(`https://${CONSOLE.replace(/\./g, "\\.")}/set-password\\?token=`));
  });

  it("can run again: one operator, new roles, a fresh email", async () => {
    const before = mail.sent.length;
    await addOperator(auth, t.owner.db, { name: "Morgan Hale", email: "morgan@ops.example.test", roles: ["platform_admin", "platform_support"], consoleHost: CONSOLE });
    expect((await operatorRow("morgan@ops.example.test"))!.roles).toEqual(["platform_admin", "platform_support"]);
    const [count] = await t.owner.db.execute<{ n: number }>(sql`select count(*)::int as n from platform.operators where email = 'morgan@ops.example.test'`);
    expect(count!.n).toBe(1);
    expect(mail.sent.length).toBe(before + 1);
  });

  it("refuses a missing name, a bad address or an unknown role", async () => {
    const base = { name: "Sam Ortiz", email: "sam@ops.example.test", roles: ["platform_support" as const], consoleHost: CONSOLE };
    await expect(addOperator(auth, t.owner.db, { ...base, name: " " })).rejects.toThrow(/name/);
    await expect(addOperator(auth, t.owner.db, { ...base, email: "sam" })).rejects.toThrow(/email/);
    await expect(addOperator(auth, t.owner.db, { ...base, roles: ["owner" as never] })).rejects.toThrow(/Roles/);
    expect(await operatorRow("sam@ops.example.test")).toBeUndefined();
  });
});
