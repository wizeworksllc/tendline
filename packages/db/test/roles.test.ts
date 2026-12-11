// TEN-01, REL-10: the environment's own login. Synthetic names and passwords only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { ensureAppLogin, scramVerifier } from "../src/roles.ts";
import { createTestDatabase, type TestDatabase } from "../src/testing.ts";

const ADMIN_URL = process.env.TEST_ADMIN_URL ?? "postgres://postgres:postgres@localhost:5432/postgres";
const tag = Math.random().toString(36).slice(2, 8);
const LOGIN = `tendline_app_test_${tag}`;
let t: TestDatabase;
let other: TestDatabase;
let ownerUrl: string;

const urlAs = (user: string, password: string, db: string) => {
  const u = new URL(ADMIN_URL);
  u.username = user;
  u.password = encodeURIComponent(password);
  u.pathname = `/${db}`;
  return u.toString();
};
/** Opens one connection, runs one query, closes. Resolves to the error text, or "ok". */
const tryLogin = async (user: string, password: string, db: string) => {
  const c = postgres(urlAs(user, password, db), { max: 1, connect_timeout: 5, onnotice: () => {} });
  try {
    await c`select 1`;
    return "ok";
  } catch (e) {
    return (e as Error).message;
  } finally {
    await c.end({ timeout: 2 });
  }
};
const admin = () => postgres(ADMIN_URL, { max: 1, onnotice: () => {} });

beforeAll(async () => {
  t = await createTestDatabase();
  other = await createTestDatabase();
  ownerUrl = t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner");
});

afterAll(async () => {
  await t?.drop();
  await other?.drop();
  const a = admin();
  try {
    await a.unsafe(`drop role if exists ${LOGIN}`);
    await a.unsafe(`drop role if exists ${LOGIN}_b`);
  } finally {
    await a.end({ timeout: 2 });
  }
});

describe("REL-10 the environment's database login", () => {
  it("writes a SCRAM-SHA-256 verifier, never the password", () => {
    const v = scramVerifier("synthetic-password-1234", Buffer.alloc(16, 1));
    expect(v).toMatch(/^SCRAM-SHA-256\$4096:[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$/);
    expect(v).not.toContain("synthetic-password-1234");
  });

  it("makes a login that signs in, cannot skip row-level security, and is a member of tendline_rw", async () => {
    await ensureAppLogin(ownerUrl, { login: LOGIN, password: "synthetic-password-1234", database: t.name });
    expect(await tryLogin(LOGIN, "synthetic-password-1234", t.name)).toBe("ok");
    const a = admin();
    try {
      const [r] = await a`select rolsuper, rolbypassrls, rolcreatedb, rolcreaterole,
        pg_has_role(rolname, 'tendline_rw', 'member') as rw from pg_roles where rolname = ${LOGIN}`;
      expect(r).toEqual({ rolsuper: false, rolbypassrls: false, rolcreatedb: false, rolcreaterole: false, rw: true });
      // Postgres holds the verifier, so the password was never sent.
      const [s] = await a`select rolpassword like 'SCRAM-SHA-256$4096:%' as scram from pg_authid where rolname = ${LOGIN}`;
      expect(s!.scram).toBe(true);
    } finally {
      await a.end({ timeout: 2 });
    }
  });

  it("can run again, and then the new password works and the old one does not", async () => {
    await ensureAppLogin(ownerUrl, { login: LOGIN, password: "synthetic-password-5678", database: t.name });
    expect(await tryLogin(LOGIN, "synthetic-password-5678", t.name)).toBe("ok");
    expect(await tryLogin(LOGIN, "synthetic-password-1234", t.name)).toMatch(/password authentication failed/);
  });

  it("keeps the login out of every other database, and every other login out of this one", async () => {
    // The other database is another environment's, locked by its own release.
    await ensureAppLogin(other.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"), {
      login: `${LOGIN}_b`,
      password: "synthetic-password-0000",
      database: other.name,
    });
    expect(await tryLogin(LOGIN, "synthetic-password-5678", other.name)).toMatch(/permission denied for database/);
    expect(await tryLogin(`${LOGIN}_b`, "synthetic-password-0000", t.name)).toMatch(/permission denied for database/);
    expect(await tryLogin("tendline_app", "tendline_app", t.name)).toMatch(/permission denied for database/);
  });

  it("refuses a bad login name, database name or short password", async () => {
    await expect(ensureAppLogin(ownerUrl, { login: "x; drop", password: "synthetic-password-1234", database: t.name })).rejects.toThrow(/login name/);
    await expect(ensureAppLogin(ownerUrl, { login: LOGIN, password: "synthetic-password-1234", database: "a b" })).rejects.toThrow(/database name/);
    await expect(ensureAppLogin(ownerUrl, { login: LOGIN, password: "short", database: t.name })).rejects.toThrow(/16 characters/);
  });
});
