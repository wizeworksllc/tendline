// The family portal (PORTAL-01, PORTAL-02, PORTAL-03): staff invite a contact,
// the contact signs in with an emailed code, sees only their own client and
// what staff shared, and signs a plan. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryEmail } from "@tendline/adapter-email";
import { memorySms } from "@tendline/adapter-sms";
import { memoryStorage } from "@tendline/adapter-storage";
import { createAuth, type Auth } from "@tendline/auth";
import type {
  PortalRoster,
  PlanList,
  ClientContacts,
  ClientDetail,
  ClientDocuments,
  ContentConfirmations,
  ContentPage,
  ContentShelf,
  PlanDetail,
  PortalDocuments,
  PortalHome,
  PortalMe,
  PortalTraining,
  PortalContentConfirmed,
  PortalPlan,
  RegionalCenterSummary,
  StaffDetail,
} from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
let auth: Auth;
const mail = memoryEmail();
const storage = memoryStorage();
const APP = "app.demo.localhost";
const PORTAL = "portal.demo.localhost";
const TK_PORTAL = "portal.tk.localhost";

/** One browser: keeps the cookies each answer sets, and sends them back. */
function browser() {
  const jar = new Map<string, string>();
  return {
    jar,
    async call(path: string, host: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
      const headers: Record<string, string> = { host, origin: `http://${host}`, ...init.headers };
      if (jar.size) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
      if (init.body !== undefined) headers["content-type"] = "application/json";
      const res = await app().request(`http://${host}/api/v1${path}`, {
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

// Staff act through devNoAuth (every role); the portal's own routes always need a real session.
const texts = memorySms();
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, auth, email: mail, sms: texts, storage, portalOrigin: "http://{host}:3003" });
const staffCall = (path: string, method = "GET", body?: object, host = APP) =>
  app().request(`http://${host}/api/v1${path}`, { method, headers: { host, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
const json = <T>(res: Response) => res.json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const agencyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

/** A drawn signature: a short zigzag in the pad's box. */
const SIGNATURE = "M10 60 L40 30 L70 80 L100 35 L130 70 L160 40";
const PDF = new TextEncoder().encode("%PDF-1.7\n1 0 obj << >> endobj\n%%EOF\n");

let tenantId: string;
let clientId: string;
let otherClientId: string;
let rosaId: string;
let bcba: StaffDetail;
const rosa = browser();

async function signIn(who: ReturnType<typeof browser>, email: string, host = PORTAL, lang?: "en" | "es") {
  const asked = await who.call("/auth/email-otp/send-verification-otp", host, { body: { email, type: "sign-in" }, ...(lang ? { headers: { "x-tendline-lang": lang } } : {}) });
  expect(asked.status).toBe(200);
  const code = mail.sent.at(-1)!.subject.match(/(\d{6})/)![1]!;
  return who.call("/auth/sign-in/email-otp", host, { body: { email, otp: code } });
}

/** Asks for a code and says how many emails it sent: the answer is the same either way. */
async function askCode(email: string, host: string, lang?: "en" | "es") {
  const before = mail.sent.length;
  const asked = await browser().call("/auth/email-otp/send-verification-otp", host, { body: { email, type: "sign-in" }, ...(lang ? { headers: { "x-tendline-lang": lang } } : {}) });
  return { status: asked.status, body: await asked.json(), sent: mail.sent.length - before };
}

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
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
  tenantId = (await resolveTenant(t.app.db, APP))!.tenantId;
  const centers = (await json<{ items: RegionalCenterSummary[] }>(await staffCall("/settings/regional-centers"))).items;
  bcba = await json<StaffDetail>(await staffCall("/staff", "POST", { name: "Portal Test BCBA", email: "portal.bcba@demo.example.test", roles: ["bcba"], title: "BCBA" }));
  const client = await json<ClientDetail>(
    await staffCall("/clients", "POST", { firstName: "Adrian", lastName: "Sample", dob: "2013-04-01", regionalCenterId: centers[0]!.id, services: ["crisis"], bcbaId: bcba.id }),
  );
  clientId = client.id;
  const other = await json<ClientDetail>(
    await staffCall("/clients", "POST", { firstName: "Bea", lastName: "Other", dob: "2012-02-01", regionalCenterId: centers[0]!.id, services: ["crisis"], bcbaId: bcba.id }),
  );
  otherClientId = other.id;
  const contacts = await json<ClientContacts>(
    await staffCall(`/clients/${clientId}/contacts`, "POST", { name: "Rosa Sample", relationship: "guardian", email: "rosa.sample@example.test", contactBy: ["email"], language: "es" }),
  );
  rosaId = contacts.items.find((k) => k.name === "Rosa Sample")!.id;
});
afterAll(async () => {
  await t?.drop();
});

describe("portal invites (PORTAL-01)", () => {
  it("PORTAL-01 refuses a contact with no email", async () => {
    const list = await json<ClientContacts>(
      await staffCall(`/clients/${clientId}/contacts`, "POST", { name: "Phone Only", relationship: "family", phone: "(559) 555-0142", contactBy: ["call"] }),
    );
    const k = list.items.find((x) => x.name === "Phone Only")!;
    const res = await staffCall(`/clients/${clientId}/contacts/${k.id}/portal`, "POST");
    expect(res.status).toBe(400);
    expect(await message(res)).toMatch(/Add an email/);
  });

  it("PORTAL-01 never turns a staff member's email into a portal sign-in", async () => {
    const person = await json<StaffDetail>(await staffCall("/staff", "POST", { name: "Staff Parent", email: "staff.parent@demo.example.test", roles: ["consultant"], title: "Consultant" }));
    expect((await staffCall(`/staff/${person.id}/invite`, "POST")).status).toBe(200);
    const list = await json<ClientContacts>(
      await staffCall(`/clients/${clientId}/contacts`, "POST", { name: "Staff Parent", relationship: "parent", email: "staff.parent@demo.example.test", contactBy: ["email"] }),
    );
    const k = list.items.find((x) => x.name === "Staff Parent")!;
    const res = await staffCall(`/clients/${clientId}/contacts/${k.id}/portal`, "POST");
    expect(res.status).toBe(400);
    expect(await message(res)).toMatch(/belongs to a staff member/);
  });

  it("PORTAL-01 invites a contact by email, and the email names no client", async () => {
    const before = mail.sent.length;
    const res = await staffCall(`/clients/${clientId}/contacts/${rosaId}/portal`, "POST");
    expect(res.status).toBe(200);
    const list = await json<ClientContacts>(res);
    expect(list.items.find((k) => k.id === rosaId)!.portalInvitedOn).toBe(agencyToday());
    expect(mail.sent.length).toBe(before + 1);
    const letter = mail.sent.at(-1)!;
    expect(letter.to).toBe("rosa.sample@example.test");
    expect(letter.text).toContain("http://portal.demo.localhost:3003");
    // Every family email carries the agency's own crisis line at its foot (PLAT-10); nothing says which service the client gets.
    expect(`${letter.subject} ${letter.text} ${letter.html}`).not.toMatch(/Adrian|Sample, |crisis (plan|services|h\.e\.l\.p)|plan de crisis/i);
    expect((await staffCall(`/clients/${clientId}/contacts/${rosaId}/portal`, "POST")).status).toBe(400);
    // Changing the email while the portal is on would leave the old address signed in.
    const changed = await staffCall(`/clients/${clientId}/contacts/${rosaId}`, "PUT", { name: "Rosa Sample", relationship: "guardian", email: "new.rosa@example.test", contactBy: ["email"] });
    expect(changed.status).toBe(400);
  });

  it("PORTAL-01 emails a code only to a portal member, asked on their own portal; anyone else gets the same answer and no email", async () => {
    const same = { status: 200, body: { success: true } };
    expect(await askCode("rosa.sample@example.test", PORTAL)).toEqual({ ...same, sent: 1 });
    // An address with no account.
    expect(await askCode("nobody.here@example.test", PORTAL)).toEqual({ ...same, sent: 0 });
    // A staff member with an account, on the portal.
    const person = await json<StaffDetail>(await staffCall("/staff", "POST", { name: "Code Staffer", email: "code.staffer@demo.example.test", roles: ["consultant"], title: "Consultant" }));
    expect((await staffCall(`/staff/${person.id}/invite`, "POST")).status).toBe(200);
    expect(await askCode("code.staffer@demo.example.test", PORTAL)).toEqual({ ...same, sent: 0 });
    // A portal member, asked on the staff app's address or on another agency's portal.
    expect(await askCode("rosa.sample@example.test", APP)).toEqual({ ...same, sent: 0 });
    expect(await askCode("rosa.sample@example.test", TK_PORTAL)).toEqual({ ...same, sent: 0 });
  });

  it("PORTAL-01 PLAT-01 answers before any code email is sent, so the answer time does not show who has access", async () => {
    const tasks: Promise<unknown>[] = [];
    const later = memoryEmail();
    const slow = createAuth({
      db: t.app.db,
      email: later,
      secret: "test-only-secret-that-is-long-enough-1234",
      allowedHosts: ["*.localhost"],
      hostOf: (h) => h.get("host") ?? "",
      trustProxyHeaders: false,
      secureCookies: false,
      rateLimit: false,
      background: (task) => void tasks.push(task),
    });
    const ask = (email: string) =>
      slow.api.sendVerificationOTP({ body: { email, type: "sign-in" }, headers: new Headers({ host: PORTAL, origin: `http://${PORTAL}` }) });
    // A member: the answer comes first, and the email goes after it.
    expect(await ask("rosa.sample@example.test")).toEqual({ success: true });
    expect(later.sent).toHaveLength(0);
    await Promise.all(tasks.splice(0));
    expect(later.sent.map((m) => m.to)).toEqual(["rosa.sample@example.test"]);
    // A staff member with an account: the same answer, and the check after it sends nothing.
    expect(await ask("code.staffer@demo.example.test")).toEqual({ success: true });
    await Promise.all(tasks.splice(0));
    expect(later.sent).toHaveLength(1);
  });

  it("PORTAL-01 signs in with an emailed code on the portal address only", async () => {
    // A code from the agency's own portal does not open the staff app's address or another agency's portal.
    for (const host of [APP, TK_PORTAL]) {
      await askCode("rosa.sample@example.test", PORTAL, "en");
      const code = mail.sent.at(-1)!.subject.match(/(\d{6})/)![1]!;
      expect((await browser().call("/auth/sign-in/email-otp", host, { body: { email: "rosa.sample@example.test", otp: code } })).status).toBe(403);
    }

    expect((await rosa.call("/portal/me", PORTAL)).status).toBe(401);
    const ok = await signIn(rosa, "rosa.sample@example.test", PORTAL, "es");
    expect(ok.status).toBe(200);
    // D-40: the code comes in the language of the screen that asked for it.
    expect(mail.sent.at(-1)!.subject).toMatch(/^Su código para entrar: \d{6}$/);
    expect(mail.sent.at(-2)!.subject).toMatch(/^Your sign-in code: \d{6}$/);
    const me = await json<PortalMe>(await rosa.call("/portal/me", PORTAL));
    expect(me).toEqual({ name: "Rosa Sample", email: "rosa.sample@example.test", language: "es", clients: [{ id: clientId, name: "Adrian Sample", relationship: "guardian" }], facility: false, training: false, houseManager: false, toSign: 0 });
    // A portal session is not a staff session.
    expect((await rosa.call("/me", PORTAL)).status).toBe(404);
    expect((await rosa.call(`/clients/${clientId}/overview`, PORTAL)).status).toBe(404);
  });

  it("PLAT-01 signs a family member out of the portal after 15 minutes without use", async () => {
    const tablet = browser();
    expect((await signIn(tablet, "rosa.sample@example.test")).status).toBe(200);
    expect((await tablet.call("/portal/still-here", PORTAL, { method: "POST" })).status).toBe(204);
    await t.owner.db.execute(sql`update auth.session set last_seen_at = now() - interval '16 minutes'
      where id = (select s.id from auth.session s join auth."user" u on u.id = s.user_id where u.email = 'rosa.sample@example.test' order by s.created_at desc limit 1)`);
    const out = await tablet.call("/portal/me", PORTAL);
    expect(out.status).toBe(401);
    expect(((await out.json()) as { error: { code: string } }).error.code).toBe("SIGNED_OUT_IDLE");
    const [row] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ detail: object }>(sql`select detail from app.audit_events where actor_type = 'portal' and action = 'sign_out' order by at desc limit 1`));
    expect(row!.detail).toEqual({ idle: true });
    // Her other sign-in, still in use, is not touched.
    expect((await rosa.call("/portal/me", PORTAL)).status).toBe(200);
  });

  it("PLAT-10 the sign-in code comes from the portal's agency, in the contact's language, as text and HTML, and names no client", async () => {
    expect((await browser().call("/auth/email-otp/send-verification-otp", PORTAL, { body: { email: "rosa.sample@example.test", type: "sign-in" } })).status).toBe(200);
    const letter = mail.sent.at(-1)!;
    expect(letter.subject).toMatch(/^Su código para entrar: \d{6}$/);
    expect(letter.text).toContain(`Se lo enviamos porque alguien pidió entrar al portal de ${letter.fromName}`);
    expect(letter.html).toContain("<!doctype html>");
    expect(`${letter.subject} ${letter.text} ${letter.html}`).not.toMatch(/Adrian|Sample/);
  });
});

describe("portal documents and signing (PORTAL-02, PORTAL-03)", () => {
  let planId: string;

  it("PORTAL-03 staff choose the contact as a signer, and sending emails them without naming the plan", async () => {
    const draft = await json<PlanDetail>(await staffCall("/plans", "POST", { clientId, type: "crisis" }));
    planId = draft.id;
    await staffCall(`/plans/${planId}`, "PATCH", { key: "triggers", value: ["Loud rooms"] });
    await staffCall(`/plans/${planId}`, "PATCH", { key: "deescalation", value: [{ title: "Give space", do: "Step back", say: "I'm here" }] });
    await staffCall(`/plans/${planId}`, "PATCH", { key: "when_to_call", value: [{ label: "Crisis line", detail: "After 15 minutes" }] });
    // A contact of another client is refused.
    const others = await json<ClientContacts>(
      await staffCall(`/clients/${otherClientId}/contacts`, "POST", { name: "Other Parent", relationship: "parent", email: "other.parent@example.test", contactBy: ["email"] }),
    );
    const bad = await staffCall(`/plans/${planId}/signers`, "PUT", { signers: [{ role: "guardian", name: "Other Parent", contactId: others.items[0]!.id }] });
    expect(bad.status).toBe(400);
    const set = await json<PlanDetail>(
      await staffCall(`/plans/${planId}/signers`, "PUT", {
        signers: [
          { role: "bcba", name: bcba.name, staffId: bcba.id },
          { role: "guardian", name: "Rosa Sample", contactId: rosaId },
        ],
      }),
    );
    expect(set.signers[1]).toMatchObject({ contactId: rosaId, portal: true });
    const before = mail.sent.length;
    const sent = await json<PlanDetail>(await staffCall(`/plans/${planId}/send`, "POST"));
    expect(sent.status).toBe("signing");
    expect(mail.sent.length).toBe(before + 1);
    const letter = mail.sent.at(-1)!;
    expect(letter.to).toBe("rosa.sample@example.test");
    expect(`${letter.subject} ${letter.text} ${letter.html}`).not.toMatch(/Adrian|crisis (plan|h\.e\.l\.p)|plan de crisis|safety plan|Loud rooms/i);
    expect(letter.html).toContain("<!doctype html>");
    // Staff never record a portal signature for someone.
    expect((await staffCall(`/plans/${planId}/signers/${sent.signers[1]!.id}/sign`, "POST", { method: "portal", signedOn: agencyToday() })).status).toBe(400);
  });

  it("PORTAL-02 home and documents show what waits for them, and only shared files", async () => {
    const home = await json<PortalHome>(await rosa.call("/portal/home", PORTAL));
    expect(home.toSign).toEqual([expect.objectContaining({ planId, version: 1, client: expect.objectContaining({ name: "Adrian Sample" }), requestedBy: "Portal Test BCBA" })]);
    // The count on Documents in the navigation, on every page.
    expect(home.me.toSign).toBe(1);
    expect((await json<PortalMe>(await rosa.call("/portal/me", PORTAL))).toSign).toBe(1);

    const form = (title: string) => {
      const f = new FormData();
      f.set("title", title);
      f.set("kind", "report");
      f.set("file", new File([PDF as Uint8Array<ArrayBuffer>], `${title}.pdf`, { type: "application/pdf" }));
      return f;
    };
    const upload = (title: string) => app().request(`http://${APP}/api/v1/clients/${clientId}/documents`, { method: "POST", headers: { host: APP }, body: form(title) });
    expect((await upload("Progress report")).status).toBe(201);
    expect((await upload("Staff only notes")).status).toBe(201);
    const docs = (await json<ClientDocuments>(await staffCall(`/clients/${clientId}/documents`))).items;
    const shared = docs.find((d) => d.title === "Progress report")!;
    const hidden = docs.find((d) => d.title === "Staff only notes")!;
    expect((await staffCall(`/documents/${shared.id}`, "PATCH", { familyCanSee: true })).status).toBe(200);

    const list = await json<PortalDocuments>(await rosa.call("/portal/documents", PORTAL));
    expect(list.items.map((d) => [d.kind, d.title, d.state])).toEqual([
      // D-40: Rosa reads Spanish, so the plan has its Spanish name.
      ["plan", "Plan de seguridad", "to_sign"],
      ["file", "Progress report", "file"],
    ]);
    // Page review P04: a file says its type (the portal shows "PDF"), and a plan has none.
    expect(list.items.map((d) => d.contentType)).toEqual([null, "application/pdf"]);
    expect((await rosa.call(`/portal/documents/${shared.id}/file`, PORTAL)).status).toBe(200);
    expect((await rosa.call(`/portal/documents/${hidden.id}/file`, PORTAL)).status).toBe(404);
  });

  it("PORTAL-02 does not show a draft, another client's plan, or another agency's portal", async () => {
    const otherDraft = await json<PlanDetail>(await staffCall("/plans", "POST", { clientId: otherClientId, type: "crisis" }));
    expect((await rosa.call(`/portal/plans/${otherDraft.id}`, PORTAL)).status).toBe(404);
    // The session belongs to this agency's portal.
    expect((await rosa.call("/portal/me", TK_PORTAL)).status).toBe(401);
  });

  it("CLIENT-02 PLAT-03 a portal session cannot get the staff plan PDF, even of a plan sent to them", async () => {
    const res = await rosa.call(`/plans/${planId}/pdf`, PORTAL);
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).not.toBe("application/pdf");
  });

  it("PORTAL-03 signs with a typed name and a drawn signature; the last signature makes the plan final", async () => {
    const plan = await json<PortalPlan>(await rosa.call(`/portal/plans/${planId}`, PORTAL));
    expect(plan).toMatchObject({ status: "signing", client: { name: "Adrian Sample" }, bcba: "Portal Test BCBA", changes: null });
    expect(plan.mySigner).not.toBeNull();
    const signerId = plan.mySigner!.id;

    expect((await rosa.call(`/portal/plans/${planId}/sign`, PORTAL, { body: { signerId, name: "Rosa Sample", signature: SIGNATURE, agreed: false } })).status).toBe(400);
    expect((await rosa.call(`/portal/plans/${planId}/sign`, PORTAL, { body: { signerId, name: "Rosa Sample", signature: "M1 1", agreed: true } })).status).toBe(400);
    expect((await rosa.call(`/portal/plans/${planId}/sign`, PORTAL, { body: { signerId, name: "Rosa Sample", signature: "<script>", agreed: true } })).status).toBe(400);
    // Someone else's signature line is not theirs to sign.
    const staffLine = (await json<PlanDetail>(await staffCall(`/plans/${planId}`))).signers[0]!.id;
    expect((await rosa.call(`/portal/plans/${planId}/sign`, PORTAL, { body: { signerId: staffLine, name: "Rosa Sample", signature: SIGNATURE, agreed: true } })).status).toBe(404);

    // The BCBA signs first, so the family's signature is the last one.
    expect((await staffCall(`/plans/${planId}/signers/${staffLine}/sign`, "POST", { method: "in_app", signedOn: agencyToday() })).status).toBe(200);
    const signed = await rosa.call(`/portal/plans/${planId}/sign`, PORTAL, { body: { signerId, name: "Rosa Sample", signature: SIGNATURE, agreed: true } });
    expect(signed.status).toBe(200);
    const after = await json<PortalPlan>(signed);
    expect(after.status).toBe("final");
    expect(after.mySigner).toBeNull();
    expect(after.signers.find((s) => s.you)!.signedOn).toBe(agencyToday());
    const staffView = await json<PlanDetail>(await staffCall(`/plans/${planId}`));
    expect(staffView.status).toBe("final");
    expect(staffView.signers[1]).toMatchObject({ method: "portal", signedOn: agencyToday() });
    expect((await rosa.call(`/portal/plans/${planId}/sign`, PORTAL, { body: { signerId, name: "Rosa Sample", signature: SIGNATURE, agreed: true } })).status).toBe(400);

    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ action: string; actor_type: string }>(sql`select action, actor_type from app.audit_events where entity = 'plan' and entity_id = ${planId} and actor_type = 'portal' order by at, id`),
    );
    // The signature and the plan turning final share one transaction, so one timestamp: compare without order.
    expect(rows.map((r) => r.action).sort()).toEqual(["sign", "update", "view"]);
  });

  it("PORTAL-02 downloads a plan they can see as a PDF, audited as an export, and nothing else", async () => {
    const res = await rosa.call(`/portal/plans/${planId}/pdf?lang=es&download=1`, PORTAL);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toMatch(/^attachment; filename="plan-v1-\d{4}-\d{2}-\d{2}\.pdf"$/);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(new TextDecoder().decode((await res.arrayBuffer()).slice(0, 5))).toBe("%PDF-");

    const otherDraft = await json<PlanDetail>(await staffCall("/plans", "POST", { clientId: otherClientId, type: "deescalation" }));
    expect((await rosa.call(`/portal/plans/${otherDraft.id}/pdf`, PORTAL)).status).toBe(404);
    expect((await rosa.call("/portal/plans/not-a-plan/pdf", PORTAL)).status).toBe(404);
    expect((await rosa.call(`/portal/plans/${planId}/pdf`, TK_PORTAL)).status).toBe(401);

    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: { format: string } }>(sql`select detail from app.audit_events where entity = 'plan' and entity_id = ${planId} and actor_type = 'portal' and action = 'export'`),
    );
    expect(rows.map((r) => r.detail.format)).toEqual(["pdf"]);
  });

  it("PORTAL-02 a new version says which items were added and taken out, and the plan in use stays on home", async () => {
    const v2 = await json<PlanDetail>(await staffCall(`/plans/${planId}/revise`, "POST"));
    await staffCall(`/plans/${v2.id}`, "PATCH", { key: "triggers", value: ["Sirens, close by"] });
    // PORTAL-03: staff may ask for a day to sign by, today or later.
    expect((await staffCall(`/plans/${v2.id}/send`, "POST", { signBy: "2020-01-01" })).status).toBe(400);
    const signBy = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    const sentV2 = await json<PlanDetail>(await staffCall(`/plans/${v2.id}/send`, "POST", { signBy }));
    expect(sentV2.signBy).toBe(signBy);
    expect((await json<PortalHome>(await rosa.call("/portal/home", PORTAL))).toSign).toEqual([expect.objectContaining({ planId: v2.id, signBy })]);
    expect((await json<PortalPlan>(await rosa.call(`/portal/plans/${v2.id}`, PORTAL))).signBy).toBe(signBy);

    const plan = await json<PortalPlan>(await rosa.call(`/portal/plans/${v2.id}`, PORTAL));
    expect(plan.changes).toEqual({ version: 1, sections: [{ key: "triggers", title: expect.any(String), added: ["Sirens, close by"], removed: ["Loud rooms"] }] });

    const home = await json<PortalHome>(await rosa.call("/portal/home", PORTAL));
    expect(home.plans).toEqual([expect.objectContaining({ planId, version: 1, finalOn: agencyToday() })]);
    const list = await json<PortalDocuments>(await rosa.call("/portal/documents", PORTAL));
    expect(list.items.filter((d) => d.kind === "plan").map((d) => [d.version, d.state])).toEqual([
      [2, "to_sign"],
      [1, "final"],
    ]);
  });

  it("PORTAL-02, D-40 shows the plan's name and headings in the reader's language, and their words as written", async () => {
    const es = await json<PortalPlan>(await rosa.call(`/portal/plans/${planId}`, PORTAL));
    expect(es.title).toBe("Plan de seguridad");
    expect(es.sections.map((x) => x.title)).toEqual(["Desencadenantes", "Qué hacer", "A quién llamar"]);
    expect(es.content.triggers).toEqual(["Loud rooms"]);
    // The language chosen on the portal wins over the contact record.
    const en = await json<PortalPlan>(await rosa.call(`/portal/plans/${planId}`, PORTAL, { headers: { "x-tendline-lang": "en" } }));
    expect(en.title).toBe("Safety plan");
    expect(en.sections.map((x) => x.title)).toEqual(["Triggers", "What to do", "Who to call"]);
    expect(en.sections.every((x) => x.es === undefined)).toBe(true);
    const docs = await json<PortalDocuments>(await rosa.call("/portal/documents", PORTAL, { headers: { "x-tendline-lang": "en" } }));
    expect(docs.items.filter((d) => d.kind === "plan").map((d) => d.title)).toContain("Safety plan");
  });

  it("PORTAL-03 CLIENT-02 a signer asks for a change instead of signing; staff see it and mark it answered", async () => {
    const nextId = (await json<PortalHome>(await rosa.call("/portal/home", PORTAL))).toSign[0]!.planId;
    expect((await json<PortalPlan>(await rosa.call(`/portal/plans/${nextId}`, PORTAL))).myChange).toBeNull();
    expect((await rosa.call(`/portal/plans/${nextId}/change`, PORTAL, { body: { note: "  " } })).status).toBe(400);
    const asked = await rosa.call(`/portal/plans/${nextId}/change`, PORTAL, { body: { note: "Please add his school as a place he gets upset." } });
    expect(asked.status).toBe(200);
    const mine = await json<PortalPlan>(asked);
    expect(mine.myChange).toEqual({ note: "Please add his school as a place he gets upset.", askedOn: agencyToday() });
    // They can still sign this version, and one open request is enough.
    expect(mine.mySigner).not.toBeNull();
    expect((await rosa.call(`/portal/plans/${nextId}/change`, PORTAL, { body: { note: "Again" } })).status).toBe(400);

    // Staff: the list says changes were asked for, by whom and when; the plan has the note.
    const row = (await json<PlanList>(await staffCall("/plans?view=action"))).items.find((x) => x.id === nextId)!;
    expect(row.changeRequest).toEqual({ from: "Rosa Sample", role: "guardian", askedOn: agencyToday() });
    const detail = await json<PlanDetail>(await staffCall(`/plans/${nextId}`));
    expect(detail.changeRequests).toEqual([
      { id: expect.any(String), from: "Rosa Sample", role: "guardian", note: "Please add his school as a place he gets upset.", askedOn: agencyToday(), answeredOn: null, answeredBy: null },
    ]);
    const requestId = detail.changeRequests[0]!.id;
    const asBcba = (path: string) => app().request(`http://${APP}/api/v1${path}`, { method: "POST", headers: { host: APP, "content-type": "application/json", "x-tendline-dev-staff": bcba.id } });
    const answered = await json<PlanDetail>(await asBcba(`/plans/${nextId}/change-requests/${requestId}/answer`));
    expect(answered.changeRequests[0]).toMatchObject({ answeredOn: agencyToday(), answeredBy: "Portal Test BCBA" });
    expect(answered.changeRequest).toBeNull();
    expect((await staffCall(`/plans/${nextId}/change-requests/${requestId}/answer`, "POST")).status).toBe(400);
    expect((await json<PortalPlan>(await rosa.call(`/portal/plans/${nextId}`, PORTAL))).myChange).toBeNull();

    // The audit rows say a change was asked for and answered, never what the family wrote.
    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: unknown }>(sql`select detail from app.audit_events where entity = 'plan' and entity_id = ${nextId} and detail ? 'changeRequest'`),
    );
    expect(rows.map((r) => r.detail)).toEqual(expect.arrayContaining([{ changeRequest: "asked" }, { changeRequest: "answered" }]));
    expect(JSON.stringify(rows)).not.toContain("school");
  });

  it("PORTAL-03 signs with the typed name alone when they choose Type instead", async () => {
    // Version 2, sent in the test above, waits for the BCBA and for Rosa.
    const nextId = (await json<PortalHome>(await rosa.call("/portal/home", PORTAL))).toSign[0]!.planId;
    expect(nextId).not.toBe(planId);
    const lines = (await json<PlanDetail>(await staffCall(`/plans/${nextId}`))).signers;
    const bcbaLine = lines.find((x) => x.staffId)!;
    expect((await staffCall(`/plans/${nextId}/signers/${bcbaLine.id}/sign`, "POST", { method: "in_app", signedOn: agencyToday() })).status).toBe(200);
    const signerId = (await json<PortalPlan>(await rosa.call(`/portal/plans/${nextId}`, PORTAL))).mySigner!.id;

    // The typed name still has to be a name.
    expect((await rosa.call(`/portal/plans/${nextId}/sign`, PORTAL, { body: { signerId, name: "R", signature: null, agreed: true } })).status).toBe(400);
    const signed = await rosa.call(`/portal/plans/${nextId}/sign`, PORTAL, { body: { signerId, name: "Rosa Sample", signature: null, agreed: true } });
    expect(signed.status).toBe(200);
    const finalPlan = await json<PortalPlan>(signed);
    expect(finalPlan.status).toBe("final");
    // Once final, the day asked for no longer shows.
    expect(finalPlan.signBy).toBeNull();
    const staffView = await json<PlanDetail>(await staffCall(`/plans/${nextId}`));
    expect(staffView.signers.find((x) => x.contactId)).toMatchObject({ method: "portal", signedOn: agencyToday(), typed: true });
    // A drawn signature is not marked typed, and staff signatures never are.
    expect((await json<PlanDetail>(await staffCall(`/plans/${planId}`))).signers.map((x) => x.typed)).toEqual([false, false]);

    const [row] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: { typed?: boolean } }>(sql`select detail from app.audit_events where entity = 'plan' and entity_id = ${nextId} and action = 'sign' and actor_type = 'portal'`),
    );
    expect(row!.detail.typed).toBe(true);
    // Version 1 is now superseded. The family sees only version 2, and version 1 is gone from their plans.
    const docs = await json<PortalDocuments>(await rosa.call("/portal/documents", PORTAL));
    expect(docs.items.filter((d) => d.kind === "plan").map((d) => [d.version, d.state])).toEqual([[2, "final"]]);
    expect((await rosa.call(`/portal/plans/${planId}`, PORTAL)).status).toBe(404);
  });
});

describe("portal home: recent visits and the team (PORTAL-02)", () => {
  let consultant: StaffDetail;
  let other: ReturnType<typeof browser>;

  /** A visit that happened `daysAgo`, from `from` for `minutes`, on the reader's clock in Los Angeles. */
  const visitFor = (client: string, staffId: string, daysAgo: number, from: string, minutes: number, status = "approved") => sql`
    insert into app.visits (client_id, staff_id, authorization_id, scheduled_start, scheduled_end, check_in_at, check_out_at, check_in_method, verification, status)
    select ${client}, ${staffId}, a.id, s, s + interval '1 hour', s, s + make_interval(mins => ${minutes}), 'qr', 'verified', ${status}
      from app.authorizations a,
           lateral (select ((current_date - ${daysAgo}::int) + ${from}::time) at time zone 'America/Los_Angeles' as s) t
     where a.client_id = ${client}`;

  beforeAll(async () => {
    consultant = await json<StaffDetail>(await staffCall("/staff", "POST", { name: "Daniela Ortiz", email: "portal.consultant@demo.example.test", roles: ["consultant"], title: "Consultant" }));
    expect((await staffCall(`/clients/${clientId}/team`, "POST", { staffId: consultant.id, role: "consultant", note: "Weekday visits", acknowledge: true })).status).toBe(201);
    expect((await staffCall(`/clients/${otherClientId}/team`, "POST", { staffId: bcba.id, role: "bcba", acknowledge: true })).status).toBe(201);
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      for (const c of [clientId, otherClientId]) {
        await tx.execute(sql`insert into app.authorizations (client_id, vendor_service_id, number, start_date, end_date, units_authorized)
          select ${c}, id, '5550' || substr(md5(${c}), 1, 4), current_date - 60, current_date + 60, 100 from app.vendor_services limit 1`);
      }
      // Adrian: the newest visit still going, then six that happened. One visit for another client.
      for (let d = 1; d <= 6; d++) await tx.execute(visitFor(clientId, consultant.id, d, "09:00", 60 + d));
      await tx.execute(sql`update app.visits set check_out_at = null, status = 'in_progress'
        where id = (select id from app.visits where client_id = ${clientId} order by check_in_at desc limit 1)`);
      await tx.execute(visitFor(clientId, consultant.id, 7, "09:00", 30));
      await tx.execute(visitFor(otherClientId, bcba.id, 1, "10:00", 45));
    });
    // Another family: the other client's parent, with their own portal sign-in.
    const others = await json<ClientContacts>(await staffCall(`/clients/${otherClientId}/contacts`));
    const parent = others.items.find((k) => k.name === "Other Parent")!;
    expect((await staffCall(`/clients/${otherClientId}/contacts/${parent.id}/portal`, "POST")).status).toBe(200);
    other = browser();
    expect((await signIn(other, "other.parent@example.test")).status).toBe(200);
  });

  it("PORTAL-02 home lists the family's last 5 visits that happened: the day, who came and how long", async () => {
    const home = await json<PortalHome>(await rosa.call("/portal/home", PORTAL));
    expect(home.recentVisits).toHaveLength(5);
    expect(home.recentVisits[0]).toEqual({ clientId, day: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), staff: "Daniela Ortiz", minutes: 62 });
    expect(home.recentVisits.map((v) => v.minutes)).toEqual([62, 63, 64, 65, 66]);
    expect(home.recentVisits.every((v) => v.clientId === clientId)).toBe(true);
    // Nothing about what the visit was for.
    expect(Object.keys(home.recentVisits[0]!).sort()).toEqual(["clientId", "day", "minutes", "staff"]);
  });

  it("PORTAL-02 the next visit says who comes and where: at home, in the community or at the residence, never the address", async () => {
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      for (const [days, place] of [[2, "community"], [3, "home"]] as const) {
        await tx.execute(sql`insert into app.visits (client_id, staff_id, authorization_id, scheduled_start, scheduled_end, location_type, status)
          select ${clientId}, ${consultant.id}, a.id, s, s + interval '1 hour', ${place}, 'scheduled'
            from app.authorizations a, lateral (select ((current_date + ${days}::int) + time '10:00') at time zone 'America/Los_Angeles' as s) t
           where a.client_id = ${clientId}`);
      }
    });
    const home = await json<PortalHome>(await rosa.call("/portal/home", PORTAL));
    expect(home.nextVisits).toEqual([{ clientId, start: { day: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), time: "10:00" }, staff: { name: "Daniela Ortiz", role: "consultant", form: "neutral" }, place: "community" }]);
  });

  it("PORTAL-02 home lists the client's team: the people on it now, then the BCBA supervisor, with no staff notes", async () => {
    const home = await json<PortalHome>(await rosa.call("/portal/home", PORTAL));
    expect(home.team).toEqual([
      { clientId, name: "Daniela Ortiz", role: "consultant", form: "neutral" },
      { clientId, name: "Portal Test BCBA", role: "supervisor", form: "neutral" },
    ]);
    // STAFF-01: the form a staff member chose comes with them, for "consultora de conducta" in Spanish.
    expect((await staffCall(`/staff/${consultant.id}`, "PATCH", { titleForm: "feminine" })).status).toBe(200);
    expect((await json<PortalHome>(await rosa.call("/portal/home", PORTAL))).team[0]).toMatchObject({ name: "Daniela Ortiz", form: "feminine" });
    expect((await staffCall(`/staff/${consultant.id}`, "PATCH", { titleForm: "neutral" })).status).toBe(200);
    expect(JSON.stringify(home.team)).not.toContain("Weekday visits");
    // Someone who left the team is no longer listed.
    const leave = (ended: boolean) =>
      withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute(sql`update app.client_team set ended_on = ${ended ? sql`current_date` : null} where client_id = ${clientId} and staff_id = ${consultant.id}`),
      );
    await leave(true);
    const after = await json<PortalHome>(await rosa.call("/portal/home", PORTAL));
    expect(after.team).toEqual([{ clientId, name: "Portal Test BCBA", role: "supervisor", form: "neutral" }]);
    await leave(false);
  });

  it("PORTAL-02 another family sees only their own client's visits and team", async () => {
    const home = await json<PortalHome>(await other.call("/portal/home", PORTAL));
    expect(home.recentVisits).toEqual([{ clientId: otherClientId, day: expect.any(String), staff: "Portal Test BCBA", minutes: 45 }]);
    // The BCBA is both supervisor and on the team: one line, in their team role.
    expect(home.team).toEqual([{ clientId: otherClientId, name: "Portal Test BCBA", role: "bcba", form: "neutral" }]);
    expect(JSON.stringify(home)).not.toMatch(/Daniela|Adrian/);
  });
});

describe("portal row-level security (PORTAL-01)", () => {
  it("PORTAL-01 a portal session reads only its own contact rows and none of the closed tables, and writes nothing else", async () => {
    const [user] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ user_id: string }>(sql`select user_id from app.client_contacts where id = ${rosaId}`));
    const portal = { userId: user!.user_id, clientIds: [clientId] };
    await withTenant(t.app.db, { tenantId, portal }, async (tx) => {
      const contacts = await tx.execute<{ id: string }>(sql`select id from app.client_contacts`);
      expect(contacts.map((r) => r.id)).toEqual([rosaId]);
      const clients = await tx.execute<{ id: string }>(sql`select id from app.clients`);
      expect(clients.map((r) => r.id)).toEqual([clientId]);
      // 0067: the team is readable, only their own client's and only who is on it now.
      const team = await tx.execute<{ client_id: string; ended_on: string | null }>(sql`select client_id, ended_on from app.client_team`);
      expect(team.every((r) => r.client_id === clientId && r.ended_on === null)).toBe(true);
      for (const table of ["authorizations", "visit_notes", "crisis_calls", "referrals"]) {
        const exists = await tx.execute<{ n: number }>(sql`select count(*)::int as n from information_schema.tables where table_schema = 'app' and table_name = ${table}`);
        if (exists[0]!.n === 0) continue;
        const rows = await tx.execute<{ n: number }>(sql.raw(`select count(*)::int as n from app.${table}`));
        expect(rows[0]!.n, table).toBe(0);
      }
      const audits = await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.audit_events`);
      expect(audits[0]!.n).toBe(0);
    });
    const write = withTenant(t.app.db, { tenantId, portal }, (tx) => tx.execute(sql`update app.clients set first_name = 'X' where id = ${clientId}`));
    // A blocked update changes no rows; check the name stayed.
    await write.catch(() => null);
    const [name] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ first_name: string }>(sql`select first_name from app.clients where id = ${clientId}`));
    expect(name!.first_name).toBe("Adrian");
    await expect(withTenant(t.app.db, { tenantId, portal }, (tx) => tx.execute(sql`update app.client_contacts set name = 'X' where id = ${rosaId}`))).rejects.toThrow();
    await expect(withTenant(t.app.db, { tenantId, portal }, (tx) => tx.execute(sql`update app.client_team set note = 'X' where client_id = ${clientId}`))).rejects.toThrow();
  });
});

describe("family read and confirm (CONTENT-04)", () => {
  const guide = (requireConfirm: boolean, title: string) => ({
    kind: "article",
    audience: ["family"],
    regions: [],
    pinned: false,
    requireConfirm,
    endsOn: null,
    title: { en: title, es: null },
    body: { en: [{ kind: "text", text: "Lock the outside doors and call the crisis line." }], es: null },
  });
  const publish = async (requireConfirm: boolean, title: string) => {
    const saved = await json<{ id: string }>(await staffCall("/content", "POST", guide(requireConfirm, title)));
    expect((await staffCall(`/content/${saved.id}/publish`, "POST", { at: null })).status).toBe(200);
    return saved.id;
  };

  it("CONTENT-04 a family member confirms a guide in the portal, staff see the count, and a new version asks again", async () => {
    const id = await publish(true, "When your child leaves the house");
    const plain = await publish(false, "Summer hours");
    // Staff here act without a sign-in, so the test names the publisher itself.
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.content_items set created_by = ${bcba.id} where id in (${id}, ${plain})`));
    const askedBy = { name: "Portal Test BCBA", title: "BCBA" };
    const shelf = await json<ContentShelf>(await rosa.call("/portal/content", PORTAL));
    expect(shelf.items.find((i) => i.id === id)).toMatchObject({ toConfirm: true, askedBy });
    expect(shelf.items.find((i) => i.id === plain)).toMatchObject({ toConfirm: false, askedBy: null });
    expect((await json<ContentPage>(await rosa.call(`/portal/content/${id}`, PORTAL))).confirm).toEqual({ confirmedOn: null, again: false, askedBy });
    expect((await json<ContentPage>(await rosa.call(`/portal/content/${plain}`, PORTAL))).confirm).toBeUndefined();

    expect((await rosa.call(`/portal/content/${plain}/confirm`, PORTAL, { method: "POST", body: {} })).status).toBe(409);
    const done = await rosa.call(`/portal/content/${id}/confirm`, PORTAL, { method: "POST", body: {} });
    expect(done.status).toBe(200);
    expect(await json<PortalContentConfirmed>(done)).toEqual({ confirmedOn: agencyToday() });
    expect((await json<ContentPage>(await rosa.call(`/portal/content/${id}`, PORTAL))).confirm).toEqual({ confirmedOn: agencyToday(), again: false, askedBy });
    expect((await json<ContentShelf>(await rosa.call("/portal/content", PORTAL))).items.find((i) => i.id === id)?.toConfirm).toBe(false);
    expect((await json<ContentConfirmations>(await staffCall(`/content/${id}/confirmations`))).families).toBe(1);
    const [row] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from app.audit_events where entity = 'content' and entity_id = ${id} and actor_type = 'portal' and action = 'sign'`),
    );
    expect(row!.n).toBe(1);

    // A new version asks again.
    expect((await staffCall(`/content/${id}`, "PUT", guide(true, "When your child leaves the house: updated"))).status).toBe(200);
    expect((await staffCall(`/content/${id}/publish`, "POST", { at: null })).status).toBe(200);
    expect((await json<ContentPage>(await rosa.call(`/portal/content/${id}`, PORTAL))).confirm).toEqual({ confirmedOn: null, again: true, askedBy });
    expect((await json<ContentConfirmations>(await staffCall(`/content/${id}/confirmations`))).families).toBe(0);
    expect((await json<ContentConfirmations>(await staffCall(`/content/${plain}/confirmations`))).families).toBeNull();
  });

  it("CONTENT-04 staff can't write a family's confirmation, and a portal session sees only its own", async () => {
    const id = await publish(true, "Calm-down corner");
    const staffWrite = withTenant(t.app.db, { tenantId, userId: bcba.id, roles: ["bcba"] }, (tx) =>
      tx.execute(sql`insert into app.content_contact_reads (item_id, contact_id, client_id, confirmed_version) values (${id}, ${rosaId}, ${clientId}, 1)`),
    );
    await expect(staffWrite).rejects.toThrow();
    const seen = await withTenant(t.app.db, { tenantId, portal: { userId: crypto.randomUUID(), clientIds: [otherClientId] } }, (tx) =>
      tx.execute<{ id: string }>(sql`select id from app.content_contact_reads`),
    );
    expect(seen).toEqual([]);
  });
});

describe("house manager: facility staff training (PORTAL-04)", () => {
  const keon = browser();
  const lia = browser();
  let coraId: string;
  const facilityContact = (name: string, email: string | null, houseManager = false) => ({
    name,
    relationship: "facility",
    ...(email ? { email, contactBy: ["email"] } : { phone: "(559) 555-0177", contactBy: ["call"] }),
    houseManager,
  });

  beforeAll(async () => {
    const centers = (await json<{ items: RegionalCenterSummary[] }>(await staffCall("/settings/regional-centers"))).items;
    coraId = (await json<ClientDetail>(await staffCall("/clients", "POST", { firstName: "Cora", lastName: "House", dob: "1990-05-01", regionalCenterId: centers[0]!.id, services: ["crisis"], bcbaId: bcba.id }))).id;
    for (const k of [facilityContact("Keon Walker", "keon.walker@facility.example.test"), facilityContact("Lia Moss", "lia.moss@facility.example.test"), facilityContact("Max Rowe", null)]) {
      expect((await staffCall(`/clients/${coraId}/contacts`, "POST", k)).status).toBe(201);
    }
  });

  it("PORTAL-04 only a facility contact can be a house manager, and staff see the mark", async () => {
    const list = await json<ClientContacts>(await staffCall(`/clients/${coraId}/contacts`));
    const keonRow = list.items.find((k) => k.name === "Keon Walker")!;
    const asParent = await staffCall(`/clients/${coraId}/contacts/${keonRow.id}`, "PUT", { ...facilityContact("Keon Walker", "keon.walker@facility.example.test", true), relationship: "parent" });
    expect(asParent.status).toBe(400);
    expect(await message(asParent)).toMatch(/Only a facility contact/);
    const saved = await json<ClientContacts>(await staffCall(`/clients/${coraId}/contacts/${keonRow.id}`, "PUT", facilityContact("Keon Walker", "keon.walker@facility.example.test", true)));
    expect(saved.items.find((k) => k.id === keonRow.id)!.houseManager).toBe(true);
    expect(saved.items.find((k) => k.name === "Lia Moss")!.houseManager).toBe(false);
  });

  it("PORTAL-04 the house manager sees each staff member's training and last sign-in; other staff and families see none of it", async () => {
    const list = await json<ClientContacts>(await staffCall(`/clients/${coraId}/contacts`));
    const id = (name: string) => list.items.find((k) => k.name === name)!.id;
    for (const name of ["Keon Walker", "Lia Moss"]) expect((await staffCall(`/clients/${coraId}/contacts/${id(name)}/portal`, "POST")).status).toBe(200);
    expect((await signIn(keon, "keon.walker@facility.example.test")).status).toBe(200);
    expect((await signIn(lia, "lia.moss@facility.example.test")).status).toBe(200);
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [c] = await tx.execute<{ id: string }>(sql`insert into app.courses (key, title) values ('house-test', '{"en":"Using the crisis plan","es":"Cómo usar el plan de crisis"}'::jsonb) returning id`);
      await tx.execute(sql`insert into app.course_enrollments (course_id, client_id, contact_id, completed_at) values (${c!.id}, ${coraId}, ${id("Keon Walker")}, now())`);
      await tx.execute(sql`insert into app.course_enrollments (course_id, client_id, contact_id) values (${c!.id}, ${coraId}, ${id("Lia Moss")})`);
    });

    const home = await json<PortalHome>(await keon.call("/portal/home", PORTAL));
    expect(home.me.houseManager).toBe(true);
    expect(home.houseTraining!.courses).toEqual([expect.objectContaining({ title: { en: "Using the crisis plan", es: "Cómo usar el plan de crisis" }, done: 1, total: 2 })]);
    const courseId = home.houseTraining!.courses[0]!.id;
    expect(home.houseTraining!.people).toEqual([
      { name: "Keon Walker", lastIn: agencyToday(), courses: [{ courseId, state: "done" }] },
      { name: "Lia Moss", lastIn: agencyToday(), courses: [{ courseId, state: "not_started" }] },
      { name: "Max Rowe", lastIn: null, courses: [] },
    ]);

    // D-67: a facility contact sees a resident as initials, never the name.
    expect(home.me.clients).toEqual([{ id: coraId, name: "C.H.", relationship: "facility" }]);
    expect(JSON.stringify(home)).not.toContain("Cora");

    // Her Training page has the same staff training under her own courses.
    expect((await json<PortalTraining>(await keon.call("/portal/training", PORTAL))).staff).toEqual(home.houseTraining);

    const liaHome = await json<PortalHome>(await lia.call("/portal/home", PORTAL));
    expect(liaHome.me.houseManager).toBe(false);
    expect(liaHome.houseTraining).toBeNull();
    expect((await json<PortalTraining>(await lia.call("/portal/training", PORTAL))).staff).toBeNull();
    expect((await json<PortalHome>(await rosa.call("/portal/home", PORTAL))).houseTraining).toBeNull();
    expect((await json<PortalTraining>(await rosa.call("/portal/training", PORTAL))).staff).toBeNull();
  });

  it("PORTAL-02 a facility's home lists a resident's plans in use, the crisis plan first, never a report; Documents shows a signed report as shared, not in use; every screen names the resident by initials", async () => {
    // The demo agency has templates for two kinds only; any template does, as the plan keeps its own type.
    const final = (type: string, title: string, daysAgo: number) =>
      sql`insert into app.plans (client_id, template_id, type, title, version, status, sections, content, sent_at, final_at)
        select ${coraId}, id, ${type}, ${title}, 1, 'final', '[]'::jsonb, '{}'::jsonb, now() - make_interval(days => ${daysAgo}), now() - make_interval(days => ${daysAgo})
        from app.plan_templates order by type limit 1`;
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      await tx.execute(final("crisis", "Crisis plan", 40));
      await tx.execute(final("fbs", "FBS plan", 20));
      await tx.execute(final("progress_report", "Progress report", 2));
      await tx.execute(final("assessment", "Assessment", 1));
    });
    const home = await json<PortalHome>(await keon.call("/portal/home", PORTAL));
    expect(home.plans.map((p) => p.title)).toEqual(["Crisis plan", "FBS plan"]);

    // The reports are still in Documents, and Documents names Cora the way the home does.
    const docs = await json<PortalDocuments>(await keon.call("/portal/documents", PORTAL));
    expect(docs.items.map((d) => d.title).sort()).toEqual(["Assessment", "Crisis plan", "FBS plan", "Progress report"]);
    expect(new Set(docs.items.map((d) => d.client.name))).toEqual(new Set(["C.H."]));
    // A signed report is shared to read, like a shared report file, never "in use".
    const row = (title: string) => docs.items.find((d) => d.title === title)!;
    expect([row("Crisis plan"), row("FBS plan")].map((d) => [d.state, d.fileKind, d.contentType])).toEqual([
      ["final", null, null],
      ["final", null, null],
    ]);
    expect([row("Progress report"), row("Assessment")].map((d) => [d.state, d.fileKind, d.contentType])).toEqual([
      ["report", "report", "application/pdf"],
      ["report", "assessment", "application/pdf"],
    ]);
    const report = await json<PortalPlan>(await keon.call(`/portal/plans/${row("Progress report").id}`, PORTAL));
    expect(report.type).toBe("progress_report");
    const plan = await keon.call(`/portal/plans/${home.plans[0]!.planId}`, PORTAL);
    expect((await json<PortalPlan>(plan)).client.name).toBe("C.H.");
    expect(JSON.stringify(docs)).not.toContain("Cora");
  });

  it("PORTAL-04 the house manager keeps a shift roster and the home says who is on now; nobody else sees or changes it", async () => {
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [f] = await tx.execute<{ id: string }>(sql`insert into app.facilities (name, type, address_line, city, zip) values ('Oak House', 'group_home', '1 Oak St', 'Visalia', '93277') returning id`);
      await tx.execute(sql`update app.clients set facility_id = ${f!.id} where id = ${coraId}`);
    });
    const roster = await json<PortalRoster>(await keon.call("/portal/shifts", PORTAL));
    expect(roster.facilities).toEqual([{ id: expect.any(String), name: "Oak House" }]);
    // PORTAL-02: the home names the house and how many residents live there; a family has no house.
    expect((await json<PortalHome>(await keon.call("/portal/home", PORTAL))).homes).toEqual([{ id: roster.facilities[0]!.id, name: "Oak House", residents: 1 }]);
    expect((await json<PortalHome>(await lia.call("/portal/home", PORTAL))).homes).toEqual([{ id: roster.facilities[0]!.id, name: "Oak House", residents: 1 }]);
    expect((await json<PortalHome>(await rosa.call("/portal/home", PORTAL))).homes).toEqual([]);
    expect(roster.people.map((p) => p.name)).toEqual(["Keon Walker", "Lia Moss", "Max Rowe"]);
    expect(roster.days).toHaveLength(7);
    // The week runs Monday to Sunday and holds today.
    expect(new Date(`${roster.days[0]}T00:00:00Z`).getUTCDay()).toBe(1);
    expect(roster.days).toContain(roster.today);
    expect(roster.onNow).toEqual([]);
    const facilityId = roster.facilities[0]!.id;
    const liaId = roster.people.find((p) => p.name === "Lia Moss")!.id;
    const today = roster.today;
    const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    const add = (body: object) => keon.call("/portal/shifts", PORTAL, { body });

    // A whole day, so it is on now whatever the clock says.
    const added = await json<PortalRoster>(await add({ personId: liaId, facilityId, start: { day: today, time: "00:00" }, end: { day: tomorrow, time: "00:00" } }));
    expect(added.shifts).toEqual([
      { id: expect.any(String), personId: liaId, name: "Lia Moss", facilityId, start: { day: today, time: "00:00" }, end: { day: tomorrow, time: "00:00" } },
    ]);
    expect(added.onNow).toEqual([{ name: "Lia Moss", until: { day: tomorrow, time: "00:00" } }]);
    expect(await message(await add({ personId: liaId, facilityId, start: { day: today, time: "08:00" }, end: { day: today, time: "09:00" } }))).toMatch(/already has a shift/);
    expect(await message(await add({ personId: liaId, facilityId, start: { day: today, time: "09:00" }, end: { day: today, time: "08:00" } }))).toMatch(/ends after it starts/);
    expect(await message(await add({ personId: liaId, facilityId, start: { day: today, time: "08:00" }, end: { day: tomorrow, time: "09:00" } }))).toMatch(/at most 24 hours/);
    expect(await message(await add({ personId: rosaId, facilityId, start: { day: tomorrow, time: "08:00" }, end: { day: tomorrow, time: "09:00" } }))).toMatch(/Pick someone/);
    expect((await json<PortalHome>(await keon.call("/portal/home", PORTAL))).onShift).toEqual([{ name: "Lia Moss", until: { day: tomorrow, time: "00:00" } }]);

    // Lia works there but does not manage it; Rosa is a family member.
    const shiftId = added.shifts[0]!.id;
    expect((await lia.call("/portal/shifts", PORTAL)).status).toBe(403);
    expect((await lia.call("/portal/shifts", PORTAL, { body: { personId: liaId, facilityId, start: { day: tomorrow, time: "08:00" }, end: { day: tomorrow, time: "09:00" } } })).status).toBe(403);
    expect((await lia.call(`/portal/shifts/${shiftId}`, PORTAL, { method: "DELETE" })).status).toBe(403);
    expect((await json<PortalHome>(await lia.call("/portal/home", PORTAL))).onShift).toBeNull();
    expect((await json<PortalHome>(await rosa.call("/portal/home", PORTAL))).onShift).toBeNull();

    const removed = await json<PortalRoster>(await keon.call(`/portal/shifts/${shiftId}`, PORTAL, { method: "DELETE" }));
    expect(removed.shifts).toEqual([]);
    expect((await keon.call(`/portal/shifts/${shiftId}`, PORTAL, { method: "DELETE" })).status).toBe(404);

    // The audit rows name the shift, never the worker.
    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ actor_type: string; detail: { shift: string } }>(sql`select actor_type, detail from app.audit_events where entity = 'facility' and entity_id = ${facilityId} order by at`),
    );
    expect(rows.map((r) => [r.actor_type, r.detail.shift])).toEqual([["portal", "added"], ["portal", "removed"]]);
    expect(JSON.stringify(rows)).not.toContain("Lia");
  });

  it("PORTAL-04 the house manager changes a shift and puts a removed one back; a roster week runs Monday to Sunday; nobody else changes it", async () => {
    // Thursday Jan 7, 2027 is in the week of Monday Jan 4.
    const roster = await json<PortalRoster>(await keon.call("/portal/shifts?from=2027-01-07", PORTAL));
    expect(roster.from).toBe("2027-01-04");
    expect(roster.days).toEqual(["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"]);
    const facilityId = roster.facilities[0]!.id;
    const [liaId, maxId] = ["Lia Moss", "Max Rowe"].map((name) => roster.people.find((p) => p.name === name)!.id);
    const shift = (personId: string, day: string, start: string, end: string) => ({ personId, facilityId, start: { day, time: start }, end: { day, time: end } });

    // Added on Sunday Jan 10: the answer is that Monday-to-Sunday week.
    const added = await json<PortalRoster>(await keon.call("/portal/shifts", PORTAL, { body: shift(liaId!, "2027-01-10", "07:00", "15:00") }));
    expect(added.from).toBe("2027-01-04");
    const id = added.shifts[0]!.id;
    await keon.call("/portal/shifts", PORTAL, { body: shift(maxId!, "2027-01-11", "07:00", "15:00") });
    const put = (body: object, who = keon, shiftId = id) => who.call(`/portal/shifts/${shiftId}`, PORTAL, { method: "PUT", body });

    // New times for the same person do not clash with the shift itself.
    const moved = await json<PortalRoster>(await put(shift(liaId!, "2027-01-10", "15:00", "23:00")));
    expect(moved.shifts).toEqual([{ id, personId: liaId, name: "Lia Moss", facilityId, start: { day: "2027-01-10", time: "15:00" }, end: { day: "2027-01-10", time: "23:00" } }]);
    // Someone else on another day: the answer is the week it moved to.
    const next = await json<PortalRoster>(await put(shift(maxId!, "2027-01-12", "07:00", "15:00")));
    expect(next.from).toBe("2027-01-11");
    expect(next.shifts.map((s) => [s.name, s.start.day, s.id === id])).toEqual([["Max Rowe", "2027-01-11", false], ["Max Rowe", "2027-01-12", true]]);
    expect(await message(await put(shift(maxId!, "2027-01-11", "08:00", "09:00")))).toMatch(/already has a shift/);
    expect(await message(await put(shift(maxId!, "2027-01-12", "15:00", "07:00")))).toMatch(/ends after it starts/);
    expect(await message(await put(shift(rosaId, "2027-01-12", "07:00", "15:00")))).toMatch(/Pick someone/);
    expect(await message(await put({ ...shift(maxId!, "2027-01-12", "07:00", "15:00"), facilityId: crypto.randomUUID() }))).toMatch(/your facilities/);
    expect((await put(shift(maxId!, "2027-01-13", "07:00", "15:00"), keon, crypto.randomUUID())).status).toBe(404);
    expect((await put(shift(maxId!, "2027-01-13", "07:00", "15:00"), keon, "not-a-shift")).status).toBe(404);
    // Lia works there but does not manage it.
    expect((await put(shift(liaId!, "2027-01-12", "07:00", "15:00"), lia)).status).toBe(403);

    // Removed, then put back as it was (the portal's Undo adds the same shift again).
    const gone = next.shifts.find((s) => s.id === id)!;
    expect((await json<PortalRoster>(await keon.call(`/portal/shifts/${id}`, PORTAL, { method: "DELETE" }))).shifts.map((s) => s.start.day)).toEqual(["2027-01-11"]);
    const back = await json<PortalRoster>(
      await keon.call("/portal/shifts", PORTAL, { body: { personId: gone.personId, facilityId: gone.facilityId, start: gone.start, end: gone.end } }),
    );
    const what = (r: PortalRoster) => r.shifts.map((s) => [s.personId, s.facilityId, s.start, s.end]);
    expect(what(back)).toEqual(what(next));

    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: { shift: string; id: string } }>(sql`select detail from app.audit_events where entity = 'facility' and entity_id = ${facilityId} and detail->>'id' = ${id} order by at`),
    );
    expect(rows.map((r) => r.detail.shift)).toEqual(["added", "changed", "changed", "removed"]);
  });

  it("PORTAL-04 the roster reads a month or one day for the Month, Day and List views, at most six weeks; nobody else reads it", async () => {
    const roster = await json<PortalRoster>(await keon.call("/portal/shifts?from=2027-02-01", PORTAL));
    const facilityId = roster.facilities[0]!.id;
    const liaId = roster.people.find((p) => p.name === "Lia Moss")!.id;
    const add = (day: string, start: string, endDay: string, end: string) =>
      keon.call("/portal/shifts", PORTAL, { body: { personId: liaId, facilityId, start: { day, time: start }, end: { day: endDay, time: end } } });
    await add("2027-02-01", "07:00", "2027-02-01", "15:00");
    await add("2027-02-28", "23:00", "2027-03-01", "07:00");
    await add("2027-03-02", "07:00", "2027-03-02", "15:00");

    // February 2027: from the 1st (a Monday, kept as asked) to the 28th; the night shift into March is in it, March 2 is not.
    const month = await json<PortalRoster>(await keon.call("/portal/shifts?from=2027-02-01&to=2027-02-28", PORTAL));
    expect(month.from).toBe("2027-02-01");
    expect(month.days).toHaveLength(28);
    expect(month.days.at(-1)).toBe("2027-02-28");
    expect(month.shifts.map((s) => s.start.day)).toEqual(["2027-02-01", "2027-02-28"]);
    // One day, not snapped to its Monday: a shift from the night before that runs into it is there too.
    const day = await json<PortalRoster>(await keon.call("/portal/shifts?from=2027-03-01&to=2027-03-01", PORTAL));
    expect(day.days).toEqual(["2027-03-01"]);
    expect(day.shifts.map((s) => [s.start.day, s.end.day])).toEqual([["2027-02-28", "2027-03-01"]]);
    // Without to it is still the Monday-to-Sunday week.
    expect((await json<PortalRoster>(await keon.call("/portal/shifts?from=2027-03-03", PORTAL))).days).toHaveLength(7);

    expect((await keon.call("/portal/shifts?from=2027-02-01&to=2027-03-14", PORTAL)).status).toBe(200);
    expect(await message(await keon.call("/portal/shifts?from=2027-02-01&to=2027-03-15", PORTAL))).toMatch(/at most 42 days/);
    expect(await message(await keon.call("/portal/shifts?from=2027-02-10&to=2027-02-09", PORTAL))).toMatch(/on or after/);
    expect(await message(await keon.call("/portal/shifts?to=2027-02-09", PORTAL))).toMatch(/needs from/);
    expect((await lia.call("/portal/shifts?from=2027-02-01&to=2027-02-28", PORTAL)).status).toBe(403);
    expect((await rosa.call("/portal/shifts?from=2027-02-01&to=2027-02-28", PORTAL)).status).toBe(403);
  });
});

describe("facility portal switch (TEN-08, PORTAL-01)", () => {
  const setFacilityPortal = (on: boolean) =>
    t.owner.db.execute(sql`update platform.tenants set feature_flags = feature_flags || jsonb_build_object('facility_portal', ${on}::boolean) where id = ${tenantId}`);
  afterAll(() => setFacilityPortal(true));

  it("TEN-08 with the facility portal off, a facility contact can't use the portal or be invited; a family still can", async () => {
    const keon = browser();
    expect((await signIn(keon, "keon.walker@facility.example.test")).status).toBe(200);
    expect((await keon.call("/portal/me", PORTAL)).status).toBe(200);

    await setFacilityPortal(false);
    const shut = await keon.call("/portal/home", PORTAL);
    expect(shut.status).toBe(403);
    expect(((await shut.json()) as { error: { code: string } }).error.code).toBe("NO_ACCESS");
    expect((await rosa.call("/portal/me", PORTAL)).status).toBe(200);
    const [cora] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ id: string }>(sql`select id from app.clients where first_name = 'Cora' and last_name = 'House'`));
    const coraId = cora!.id;
    const added = await json<ClientContacts>(
      await staffCall(`/clients/${coraId}/contacts`, "POST", { name: "Nia Park", relationship: "facility", email: "nia.park@facility.example.test", contactBy: ["email"] }),
    );
    const nia = added.items.find((k) => k.name === "Nia Park")!;
    const refused = await staffCall(`/clients/${coraId}/contacts/${nia.id}/portal`, "POST");
    expect(refused.status).toBe(400);
    expect(await message(refused)).toMatch(/not open to facilities/);

    await setFacilityPortal(true);
    expect((await keon.call("/portal/me", PORTAL)).status).toBe(200);
    expect((await staffCall(`/clients/${coraId}/contacts/${nia.id}/portal`, "POST")).status).toBe(200);
  });
});

describe("ending portal access (PORTAL-01)", () => {
  it("PORTAL-01 turning the portal off ends the person's session at once", async () => {
    expect((await rosa.call("/portal/me", PORTAL)).status).toBe(200);
    const res = await staffCall(`/clients/${clientId}/contacts/${rosaId}/portal`, "DELETE");
    expect(res.status).toBe(200);
    expect((await json<ClientContacts>(res)).items.find((k) => k.id === rosaId)!.portalInvitedOn).toBeNull();
    expect((await rosa.call("/portal/me", PORTAL)).status).toBe(401);
    // With no membership left, no code is sent, and an old one no longer signs them in.
    expect(await askCode("rosa.sample@example.test", PORTAL)).toEqual({ status: 200, body: { success: true }, sent: 0 });
    const old = mail.sent.findLast((m) => /\d{6}/.test(m.subject))!.subject.match(/(\d{6})/)![1]!;
    expect((await browser().call("/auth/sign-in/email-otp", PORTAL, { body: { email: "rosa.sample@example.test", otp: old } })).status).not.toBe(200);
  });
});

describe("portal sign-in by text (PORTAL-01, PLAT-10)", () => {
  const tia = browser();
  const contact = (name: string, email: string, phone: string, contactBy: string[]) => ({ name, relationship: "guardian", email, phone, contactBy });

  beforeAll(async () => {
    for (const k of [
      contact("Tia Phone", "tia.phone@example.test", "(559) 555-0188", ["text", "email"]),
      contact("Cal Only", "cal.only@example.test", "(559) 555-0199", ["call", "email"]),
    ]) {
      const list = await json<ClientContacts>(await staffCall(`/clients/${clientId}/contacts`, "POST", k));
      const id = list.items.find((x) => x.name === k.name)!.id;
      expect((await staffCall(`/clients/${clientId}/contacts/${id}/portal`, "POST")).status).toBe(200);
    }
  });

  it("PORTAL-01 PLAT-10 texts a code to a portal contact who takes texts, and signs in with it", async () => {
    expect(await json(await tia.call("/auth/text/available", PORTAL))).toEqual({ available: true });
    expect(await json(await tia.call("/auth/text/available", APP))).toEqual({ available: false });
    expect((await tia.call("/auth/text/send", APP, { body: { phone: "(559) 555-0188" } })).status).toBe(404);
    expect((await tia.call("/auth/text/send", PORTAL, { body: { phone: "555-0188" } })).status).toBe(400);

    // An unknown number and a contact who takes calls only: the same answer, and no text.
    const before = texts.sent.length;
    expect(await json(await tia.call("/auth/text/send", PORTAL, { body: { phone: "(559) 555-0111" } }))).toEqual({ sent: true });
    expect(await json(await tia.call("/auth/text/send", PORTAL, { body: { phone: "559.555.0199" } }))).toEqual({ sent: true });
    expect(texts.sent.length).toBe(before);

    expect(await json(await tia.call("/auth/text/send", PORTAL, { body: { phone: "1 559 555 0188" } }))).toEqual({ sent: true });
    expect(texts.sent.length).toBe(before + 1);
    const text = texts.sent.at(-1)!;
    expect(text.to).toBe("+15595550188");
    expect(text.body).not.toMatch(/Adrian|crisis|plan/i);
    const code = text.body.match(/(\d{6})/)![1]!;
    // TEN-11: counted for the console, with no number kept.
    const [count] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ n: number }>(sql`select count(*)::int as n from app.texts_sent`));
    expect(count!.n).toBe(1);
    // Asked again within a minute: no second text.
    await tia.call("/auth/text/send", PORTAL, { body: { phone: "(559) 555-0188" } });
    expect(texts.sent.length).toBe(before + 1);

    const wrong = await tia.call("/auth/text/sign-in", PORTAL, { body: { phone: "(559) 555-0188", code: code === "000000" ? "111111" : "000000" } });
    expect(wrong.status).toBeGreaterThanOrEqual(400);
    expect((await tia.call("/auth/text/sign-in", PORTAL, { body: { phone: "(559) 555-0111", code } })).status).toBe(400);
    const signed = await tia.call("/auth/text/sign-in", PORTAL, { body: { phone: "(559) 555-0188", code } });
    expect(signed.status).toBe(200);
    const me = await json<PortalMe>(await tia.call("/portal/me", PORTAL));
    expect(me.name).toBe("Tia Phone");
  });
});
