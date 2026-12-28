// Sign-in (PLAT-01, TEN-02): invite, set a password, two-step sign-in, and
// sessions that stay on their own agency. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { fileURLToPath } from "node:url";
import { endIdleSessions, importTenants, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryEmail } from "@tendline/adapter-email";
import { createAuth, type Auth } from "@tendline/auth";
import { IDLE_HEADER, type Me, type StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { sql } from "drizzle-orm";

let t: TestDatabase;
let auth: Auth;
const mail = memoryEmail();
const TK = "app.tk.localhost";
const DEMO = "app.demo.localhost";
const PASSWORD = "correct horse battery staple";

/** One browser: keeps the cookies each answer sets, and sends them back. */
function browser() {
  const jar = new Map<string, string>();
  return {
    jar,
    async call(app: ReturnType<typeof createApp>, path: string, host: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
      const headers: Record<string, string> = { host, origin: `http://${host}`, ...init.headers };
      if (jar.size) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
      if (init.body !== undefined) headers["content-type"] = "application/json";
      const res = await app.request(`http://${host}/api/v1${path}`, {
        method: init.method ?? (init.body === undefined ? "GET" : "POST"),
        headers,
        ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
      });
      for (const line of res.headers.getSetCookie()) {
        const [pair] = line.split(";");
        const [name, ...rest] = pair!.split("=");
        const value = rest.join("=");
        if (/max-age=0/i.test(line) || value === "") jar.delete(name!);
        else jar.set(name!, value);
      }
      return res;
    },
  };
}

/** RFC 6238: the six-digit code an authenticator app shows now for this base32 secret. */
function totp(secret: string, at = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secret.replace(/=+$/, "").toUpperCase()) bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const h = createHmac("sha1", key).update(counter).digest();
  const o = h[h.length - 1]! & 0xf;
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000)).padStart(6, "0");
}

const admin = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, auth });
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: false, auth, requireMfa: true });
const json = <T>(res: Response) => res.json() as Promise<T>;

/** The agency's rows about signing in, oldest first (PLAT-03). */
async function accessRows() {
  const [tk] = await t.owner.db.execute<{ id: string }>(sql`select id from platform.tenants where slug = 'tk'`);
  return withTenant(t.app.db, { tenantId: tk!.id }, (tx) =>
    tx.execute<{ action: string; actor_id: string | null; actor_type: string; detail: Record<string, unknown> }>(
      sql`select action, actor_id, actor_type, detail from app.audit_events where entity = 'session' order by at, id`));
}

let person: StaffDetail;
let secret: string;
const pat = browser();

beforeAll(async () => {
  t = await createTestDatabase();
  const ownerUrl = t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner");
  await importTenants({ ownerUrl, tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  auth = createAuth({
    db: t.app.db,
    email: mail,
    secret: "test-only-secret-that-is-long-enough-1234",
    allowedHosts: ["*.localhost"],
    hostOf: (h) => h.get("host") ?? "",
    trustProxyHeaders: false,
    secureCookies: false,
    rateLimit: false,
  });
});
afterAll(async () => { await t?.drop(); });

describe("staff sign-in (PLAT-01)", () => {
  it("PLAT-01 refuses every tenant route without a session", async () => {
    const res = await browser().call(app(), "/me/nav-counts", TK);
    expect(res.status).toBe(401);
  });

  it("PLAT-01 invites a staff member, who sets a password from the email and signs in", async () => {
    const ops = browser();
    const created = await ops.call(admin(), "/staff", TK, { body: { name: "Pat Lee", email: "Pat.Lee@example.test", roles: ["operations"], title: "Operations manager" } });
    expect(created.status).toBe(201);
    person = await json<StaffDetail>(created);
    expect(person.signIn).toBe("none");

    const invited = await ops.call(admin(), `/staff/${person.id}/invite`, TK, { method: "POST" });
    expect(invited.status).toBe(200);
    expect((await json<StaffDetail>(invited)).signIn).toBe("invited");
    const letter = mail.sent.at(-1)!;
    expect(letter.to).toBe("pat.lee@example.test");
    expect(letter.subject).toBe("Set your password");
    const link = letter.text.match(/http:\/\/app\.tk\.localhost\/set-password\?token=(\S+)/);
    expect(link).not.toBeNull();

    const short = await pat.call(app(), "/auth/reset-password", TK, { body: { newPassword: "short", token: decodeURIComponent(link![1]!) } });
    expect(short.status).toBe(400);
    const set = await pat.call(app(), "/auth/reset-password", TK, { body: { newPassword: PASSWORD, token: decodeURIComponent(link![1]!) } });
    expect(set.status).toBe(200);
    expect((await json<StaffDetail>(await ops.call(admin(), `/staff/${person.id}`, TK))).signIn).toBe("ready");

    expect((await pat.call(app(), "/auth/sign-in/email", TK, { body: { email: "pat.lee@example.test", password: "wrong password here" } })).status).toBe(401);
    const signedIn = await pat.call(app(), "/auth/sign-in/email", TK, { body: { email: "pat.lee@example.test", password: PASSWORD } });
    expect(signedIn.status).toBe(200);
    expect(pat.jar.has("tendline.session_token")).toBe(true);
  });

  it("PLAT-01 keeps staff out until two-step sign-in is on, then asks for the code at every sign-in", async () => {
    const blocked = await pat.call(app(), "/me/nav-counts", TK);
    expect(blocked.status).toBe(403);
    expect(((await blocked.json()) as { error: { code: string } }).error.code).toBe("MFA_REQUIRED");

    const enabled = await pat.call(app(), "/auth/two-factor/enable", TK, { body: { password: PASSWORD } });
    expect(enabled.status).toBe(200);
    const { totpURI, backupCodes } = await json<{ totpURI: string; backupCodes: string[] }>(enabled);
    expect(backupCodes.length).toBeGreaterThan(0);
    secret = new URL(totpURI).searchParams.get("secret")!;
    expect((await pat.call(app(), "/auth/two-factor/verify-totp", TK, { body: { code: totp(secret) } })).status).toBe(200);
    expect((await pat.call(app(), "/me/nav-counts", TK)).status).toBe(200);
    // GET /me: who is signed in, for the sidebar and its role-based places.
    const me = await json<Me>(await pat.call(app(), "/me", TK));
    expect(me).toMatchObject({ id: person.id, name: "Pat Lee", email: "pat.lee@example.test", roles: ["operations"] });
    // VISIT-11: where a consultant checks in, for the link on Today.
    expect(me.visitApp).toMatch(/^https:\/\/field\.tk\./);
    expect((await json<StaffDetail>(await browser().call(admin(), `/staff/${person.id}`, TK))).twoStep).toBe(true);

    // PLAT-03: each sign-in is one row in the agency's audit log, made by the step that really signs in.
    const [tk] = await t.owner.db.execute<{ id: string }>(sql`select id from platform.tenants where slug = 'tk'`);
    const signIns = () =>
      withTenant(t.app.db, { tenantId: tk!.id }, async (tx) =>
        (await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.audit_events where action = 'sign_in' and actor_id = ${person.id}`))[0]!.n);
    const before = await signIns();
    expect(before).toBeGreaterThan(0);
    // D-165: so is a wrong password, a sign-out and a new password. An address that is nobody's leaves a row with no person, and never what was typed.
    const rows = accessRows;
    const had = await rows();
    // D-166: turning two-step on is one row; the codes at later sign-ins are not.
    expect(had.filter((r) => r.detail.twoStep)).toEqual([{ action: "update", actor_id: person.id, actor_type: "staff", detail: { twoStep: "on" } }]);
    expect(had).toContainEqual({ action: "sign_in_failed", actor_id: person.id, actor_type: "staff", detail: {} });
    expect(had).toContainEqual({ action: "update", actor_id: person.id, actor_type: "staff", detail: { fields: ["password"] } });
    expect((await browser().call(app(), "/auth/sign-in/email", TK, { body: { email: "nobody.here@example.test", password: "typed by mistake" } })).status).toBe(401);
    const after = await rows();
    expect(after).toHaveLength(had.length + 1);
    expect(after).toContainEqual({ action: "sign_in_failed", actor_id: null, actor_type: "system", detail: {} });
    expect(JSON.stringify(after)).not.toMatch(/nobody|typed/);
    await pat.call(app(), "/auth/sign-out", TK, { body: {} });
    expect((await pat.call(app(), "/me/nav-counts", TK)).status).toBe(401);
    const first = await pat.call(app(), "/auth/sign-in/email", TK, { body: { email: "pat.lee@example.test", password: PASSWORD } });
    expect(first.status).toBe(200);
    expect(((await first.json()) as { twoFactorRedirect?: boolean }).twoFactorRedirect).toBe(true);
    expect((await pat.call(app(), "/me/nav-counts", TK)).status).toBe(401);
    expect((await pat.call(app(), "/auth/two-factor/verify-totp", TK, { body: { code: "000000" === totp(secret) ? "111111" : "000000" } })).status).toBe(401);
    expect((await pat.call(app(), "/auth/two-factor/verify-totp", TK, { body: { code: totp(secret) } })).status).toBe(200);
    expect((await pat.call(app(), "/me/nav-counts", TK)).status).toBe(200);
    expect(await signIns()).toBe(before + 1);
    const later = (await rows()).slice(after.length).map((r) => [r.action, r.actor_id]);
    expect(later.toSorted()).toEqual([["sign_in", person.id], ["sign_in_failed", person.id], ["sign_out", person.id]]);
  });

  it("TEN-02 a session made on one agency's address does nothing on another's, and a non-member can't sign in there", async () => {
    expect((await pat.call(app(), "/me/nav-counts", DEMO)).status).toBe(401);
    const elsewhere = browser();
    const res = await elsewhere.call(app(), "/auth/sign-in/email", DEMO, { body: { email: "pat.lee@example.test", password: PASSWORD } });
    // Two-step sign-in comes first; the agency check refuses the session that would follow.
    if (res.status === 200) {
      expect((await elsewhere.call(app(), "/auth/two-factor/verify-totp", DEMO, { body: { code: totp(secret) } })).status).toBe(403);
    } else {
      expect(res.status).toBe(403);
    }
    expect((await elsewhere.call(app(), "/me/nav-counts", DEMO)).status).toBe(401);
  });

  it("PLAT-01 signs a person out of the office app after 15 minutes without use, and every sign-in ends after 12 hours", async () => {
    const sessions = () =>
      t.owner.db.execute<{ id: string; hours: number }>(
        sql`select s.id, extract(epoch from s.expires_at - s.created_at) / 3600 as hours from auth.session s join auth."user" u on u.id = s.user_id where u.email = 'pat.lee@example.test'`,
      );
    const [made] = await sessions();
    expect(Math.round(Number(made!.hours))).toBe(12);
    // Use keeps it open, and never stretches it past 12 hours.
    expect((await pat.call(app(), "/me/still-here", TK, { method: "POST" })).status).toBe(204);
    expect(Math.round(Number((await sessions())[0]!.hours))).toBe(12);
    const idle = () => t.owner.db.execute(sql`update auth.session set last_seen_at = now() - interval '16 minutes' where id = ${made!.id}`);
    // The consultant app locks on the phone instead, so 16 minutes there still lets the person in.
    await idle();
    expect((await pat.call(app(), "/me/nav-counts", "field.tk.localhost")).status).toBe(200);
    // D-61: dev's longer limit (8 hours) keeps a 16-minute pause signed in.
    await idle();
    const dev = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: false, auth, requireMfa: true, idleMinutes: 480 });
    expect((await pat.call(dev, "/me/nav-counts", TK)).status).toBe(200);
    await idle();
    const before = (await accessRows()).length;
    const out = await pat.call(app(), "/me/nav-counts", TK);
    expect(out.status).toBe(401);
    expect(((await out.json()) as { error: { code: string } }).error.code).toBe("SIGNED_OUT_IDLE");
    // It stays ended: the next request gets the same answer, and the session expires within 2 minutes.
    const again = await pat.call(app(), "/me", TK);
    expect(((await again.json()) as { error: { code: string } }).error.code).toBe("SIGNED_OUT_IDLE");
    const [ended] = await t.owner.db.execute<{ soon: boolean }>(sql`select expires_at <= now() + interval '2 minutes' as soon from auth.session where id = ${made!.id}`);
    expect(ended!.soon).toBe(true);
    // D-166: logged once as a sign-out for being idle, whatever asks after.
    await pat.call(app(), "/auth/sign-out", TK, { body: {} });
    expect((await accessRows()).slice(before)).toEqual([{ action: "sign_out", actor_id: person.id, actor_type: "staff", detail: { idle: true } }]);
    // Signed in again for the tests that follow.
    expect((await pat.call(app(), "/auth/sign-in/email", TK, { body: { email: "pat.lee@example.test", password: PASSWORD } })).status).toBe(200);
    expect((await pat.call(app(), "/auth/two-factor/verify-totp", TK, { body: { code: totp(secret) } })).status).toBe(200);
  });

  it("PLAT-01 PLAT-03 ends and logs a session nobody came back to, and says when the browser signed an idle person out (D-166)", async () => {
    const again = async (host = TK) => {
      const b = browser();
      await b.call(app(), "/auth/sign-in/email", host, { body: { email: "pat.lee@example.test", password: PASSWORD } });
      expect((await b.call(app(), "/auth/two-factor/verify-totp", host, { body: { code: totp(secret) } })).status).toBe(200);
      return b;
    };
    const idleOut = { action: "sign_out", actor_id: person.id, actor_type: "staff", detail: { idle: true } };
    // pat stays in use; the closed tab and the phone have not been used for 20 minutes.
    await t.owner.db.execute(sql`update auth.session set last_seen_at = now() where app = 'staff'`);
    const known = (await t.owner.db.execute<{ id: string }>(sql`select id from auth.session`)).map((s) => s.id);
    const closed = await again();
    const phone = await again("field.tk.localhost");
    for (const { id } of await t.owner.db.execute<{ id: string }>(sql`select id from auth.session`)) {
      if (!known.includes(id)) await t.owner.db.execute(sql`update auth.session set last_seen_at = now() - interval '20 minutes' where id = ${id}`);
    }
    const before = (await accessRows()).length;
    // Dev's longer limit leaves it alone. Two copies of the API at once log it once.
    expect(await endIdleSessions(t.app.db, 480)).toBe(0);
    expect((await Promise.all([endIdleSessions(t.app.db, 15), endIdleSessions(t.app.db, 15)])).toSorted()).toEqual([0, 1]);
    expect((await accessRows()).slice(before)).toEqual([idleOut]);
    expect((await closed.call(app(), "/me/nav-counts", TK)).status).toBe(401);
    expect((await phone.call(app(), "/me/nav-counts", "field.tk.localhost")).status).toBe(200);
    expect((await pat.call(app(), "/me/nav-counts", TK)).status).toBe(200);

    const open = await again();
    const then = (await accessRows()).length;
    await open.call(app(), "/auth/sign-out", TK, { body: {}, headers: { [IDLE_HEADER]: "1" } });
    expect((await accessRows()).slice(then)).toEqual([idleOut]);
  });

  it("PLAT-01 PLAT-03 logs new backup codes and turning two-step off (D-166)", async () => {
    const before = (await accessRows()).length;
    expect((await pat.call(app(), "/auth/two-factor/generate-backup-codes", TK, { body: { password: "not this one" } })).status).toBe(400);
    expect((await pat.call(app(), "/auth/two-factor/generate-backup-codes", TK, { body: { password: PASSWORD } })).status).toBe(200);
    expect((await pat.call(app(), "/auth/two-factor/disable", TK, { body: { password: PASSWORD } })).status).toBe(200);
    const said = (await accessRows()).slice(before).map((r) => r.detail.twoStep).filter(Boolean);
    expect(said).toEqual(["codes", "off"]);
    // On again for the tests that follow.
    const { totpURI } = await json<{ totpURI: string }>(await pat.call(app(), "/auth/two-factor/enable", TK, { body: { password: PASSWORD } }));
    secret = new URL(totpURI).searchParams.get("secret")!;
    expect((await pat.call(app(), "/auth/two-factor/verify-totp", TK, { body: { code: totp(secret) } })).status).toBe(200);
  });

  it("PLAT-01 turning someone off ends their sessions at once, and they can't sign in again", async () => {
    const off = await browser().call(admin(), `/staff/${person.id}`, TK, { method: "PATCH", body: { active: false } });
    expect(off.status).toBe(200);
    expect((await pat.call(app(), "/me/nav-counts", TK)).status).toBe(401);
    const again = browser();
    const first = await again.call(app(), "/auth/sign-in/email", TK, { body: { email: "pat.lee@example.test", password: PASSWORD } });
    // Their password matched, so they are told their account is switched off, not to find another address (#071).
    const refused = first.status === 200 ? await again.call(app(), "/auth/two-factor/verify-totp", TK, { body: { code: totp(secret) } }) : first;
    expect(refused.status).toBe(403);
    expect((await json<{ code?: string }>(refused)).code).toBe("ACCOUNT_OFF");
    expect((await again.call(app(), "/me/nav-counts", TK)).status).toBe(401);
  });

  it("PLAT-01 a forgotten password gets a reset email, not an invitation (#072)", async () => {
    const before = mail.sent.length;
    expect((await browser().call(app(), "/auth/request-password-reset", TK, { body: { email: "pat.lee@example.test" } })).status).toBe(200);
    const letter = mail.sent.at(-1)!;
    expect(mail.sent.length).toBe(before + 1);
    expect(letter.subject).toBe("Reset your password");
    expect(letter.text).toContain("Someone asked to reset your password");
    expect(letter.text).not.toContain("gave you an account");
  });
});
