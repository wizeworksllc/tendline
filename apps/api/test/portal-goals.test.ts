// GOAL-06 (D-87): a family reads their client's goals in the portal, with the
// value from each visit; the BCBA can keep one goal from them. Row-level
// security (0165) holds the same line as the API. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryEmail } from "@tendline/adapter-email";
import { createAuth, type Auth } from "@tendline/auth";
import type { ClientContacts, ClientDetail, ClientGoals, PortalGoals, RegionalCenterDetail, RegionalCenterSummary, StaffDetail, VisitDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
let auth: Auth;
const mail = memoryEmail();
const APP = "app.demo.localhost";
const PORTAL = "portal.demo.localhost";

/** One browser: keeps the cookies each answer sets, and sends them back. */
function browser() {
  const jar = new Map<string, string>();
  return {
    async call(path: string, init: { method?: string; body?: unknown } = {}) {
      const headers: Record<string, string> = { host: PORTAL, origin: `http://${PORTAL}` };
      if (jar.size) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
      if (init.body !== undefined) headers["content-type"] = "application/json";
      const res = await app().request(`http://${PORTAL}/api/v1${path}`, {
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

// Staff act through devNoAuth (every role, or the one named); the portal's own routes always need a real session.
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, auth, email: mail, portalOrigin: "http://{host}:3003" });
const staffCall = (path: string, method = "GET", body?: object, as?: string) =>
  app().request(`http://${APP}/api/v1${path}`, {
    method,
    headers: { host: APP, "content-type": "application/json", ...(as ? { "x-tendline-dev-staff": as } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
const json = <T>(res: Response) => res.json() as Promise<T>;

let tenantId: string;
let today: string;
let bcba: StaffDetail;
let consultant: StaffDetail;
let adrian: string;
let bea: string;
let service: "crisis" | "fbs" | "consulting" | "training";
const goalIds: Record<"counted" | "met" | "paused" | "hidden" | "other", string> = { counted: "", met: "", paused: "", hidden: "", other: "" };
const rosa = browser();
const keon = browser();

async function signIn(who: ReturnType<typeof browser>, email: string) {
  expect((await who.call("/auth/email-otp/send-verification-otp", { body: { email, type: "sign-in" } })).status).toBe(200);
  const code = mail.sent.at(-1)!.subject.match(/(\d{6})/)![1]!;
  expect((await who.call("/auth/sign-in/email-otp", { body: { email, otp: code } })).status).toBe(200);
}

/** A contact on a client, invited to the portal. */
async function invite(clientId: string, contact: object, name: string) {
  const list = await json<ClientContacts>(await staffCall(`/clients/${clientId}/contacts`, "POST", contact));
  const id = list.items.find((k) => k.name === name)!.id;
  expect((await staffCall(`/clients/${clientId}/contacts/${id}/portal`, "POST")).status).toBe(200);
}

/** A goal for a client, as its BCBA adds it. */
async function addGoal(clientId: string, name: string, method: "count" | "trials" = "count") {
  const res = await staffCall(`/clients/${clientId}/goals`, "POST", { name, measure: "Made-up measure", method, service, target: method === "trials" ? 80 : 4, direction: "at_least", metAfter: 2 }, bcba.id);
  expect(res.status).toBe(201);
  return (await json<ClientGoals>(res)).items.find((g) => g.name === name)!.id;
}

/** A visit `days` from today that ran for 45 minutes, with this goal data. */
let hour = 6;
async function visitWith(clientId: string, authorizationId: string, days: number, data: { goalId: string; count?: number; correct?: number; incorrect?: number }[]) {
  hour += 1;
  const at = String(hour).padStart(2, "0");
  const booked = await json<VisitDetail>(await staffCall("/visits", "POST", { clientId, authorizationId, staffId: consultant.id, day: inDays(1), start: `${at}:00`, end: `${at}:45`, location: "home" }));
  await withTenant(t.app.db, { tenantId }, async (tx) => {
    await tx.execute(sql`update app.visits set scheduled_start = scheduled_start + make_interval(days => ${days - 1}), scheduled_end = scheduled_end + make_interval(days => ${days - 1}),
      check_in_at = scheduled_start + make_interval(days => ${days - 1}), check_out_at = scheduled_end + make_interval(days => ${days - 1}), check_in_method = 'qr', status = 'submitted'
      where id = ${booked.id}`);
    for (const d of data) {
      await tx.execute(sql`insert into app.visit_goal_data (visit_id, goal_id, count, correct, incorrect) values (${booked.id}, ${d.goalId}, ${d.count ?? 0}, ${d.correct ?? 0}, ${d.incorrect ?? 0})`);
    }
  });
}
const inDays = (n: number) => new Date(Date.parse(`${today}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** The portal user behind an email, for a portal session straight on the database. */
const portalUser = async (email: string) =>
  (await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ id: string }>(sql`select user_id as id from app.client_contacts where email = ${email} and user_id is not null limit 1`)))[0]!.id;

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
  today = (await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ d: string }>(sql`select current_date::text as d`)))[0]!.d;
  const bay = (await json<{ items: RegionalCenterSummary[] }>(await staffCall("/settings/regional-centers"))).items.find((c) => c.name === "Bayside Regional Center (fictional)")!;
  const svc = (await json<RegionalCenterDetail>(await staffCall(`/settings/regional-centers/${bay.id}`))).services.find((s) => s.kind !== null)!;
  service = svc.kind!;
  bcba = await json<StaffDetail>(await staffCall("/staff", "POST", { name: "Family Goals BCBA", email: "family.goals.bcba@demo.example.test", roles: ["bcba"], title: "BCBA" }));
  consultant = await json<StaffDetail>(await staffCall("/staff", "POST", { name: "Family Goals Consultant", email: "family.goals.consultant@demo.example.test", roles: ["consultant"], title: "Consultant" }));
  const client = async (firstName: string, lastName: string, uci: string) => {
    const c = await json<ClientDetail>(await staffCall("/clients", "POST", { firstName, lastName, dob: "2013-04-04", regionalCenterId: bay.id, services: [service], uci, bcbaId: bcba.id }));
    const withAuth = await json<ClientDetail>(await staffCall(`/clients/${c.id}/authorizations`, "POST", { vendorServiceId: svc.id, number: `7${uci}`, startDate: inDays(-400), endDate: inDays(30), unitsAuthorized: 800 }));
    return { id: c.id, authorizationId: withAuth.authorizations[0]!.id };
  };
  const a = await client("Adrian", "Sample", "7700101");
  const b = await client("Bea", "Other", "7700102");
  adrian = a.id;
  bea = b.id;

  goalIds.counted = await addGoal(adrian, "Asks for a break");
  goalIds.met = await addGoal(adrian, "Follows directions", "trials");
  goalIds.paused = await addGoal(adrian, "Waits for a turn");
  goalIds.hidden = await addGoal(adrian, "Kept from family");
  goalIds.other = await addGoal(bea, "Another child's goal");
  await visitWith(a.id, a.authorizationId, -20, [
    { goalId: goalIds.counted, count: 2 },
    { goalId: goalIds.met, correct: 6, incorrect: 4 },
    { goalId: goalIds.paused, count: 1 },
    { goalId: goalIds.hidden, count: 3 },
  ]);
  await visitWith(a.id, a.authorizationId, -6, [
    { goalId: goalIds.counted, count: 5 },
    { goalId: goalIds.met, correct: 9, incorrect: 1 },
  ]);
  // Older than the six months the portal shows.
  await visitWith(a.id, a.authorizationId, -300, [{ goalId: goalIds.counted, count: 1 }]);
  await visitWith(b.id, b.authorizationId, -5, [{ goalId: goalIds.other, count: 4 }]);
  expect((await staffCall(`/goals/${goalIds.met}/status`, "POST", { status: "met" }, bcba.id)).status).toBe(200);
  expect((await staffCall(`/goals/${goalIds.paused}/status`, "POST", { status: "paused" }, bcba.id)).status).toBe(200);

  await invite(adrian, { name: "Rosa Sample", relationship: "guardian", email: "rosa.goals@example.test", contactBy: ["email"], language: "en" }, "Rosa Sample");
  await invite(adrian, { name: "Keon Walker", relationship: "facility", email: "keon.goals@facility.example.test", contactBy: ["email"] }, "Keon Walker");
  await invite(bea, { name: "Omar Other", relationship: "parent", email: "omar.goals@example.test", contactBy: ["email"] }, "Omar Other");
  await signIn(rosa, "rosa.goals@example.test");
  await signIn(keon, "keon.goals@facility.example.test");
}, 120_000);

afterAll(async () => {
  await t?.drop();
});

describe("GOAL-06 goals for families (D-87)", () => {
  it("GOAL-06 the BCBA keeps a goal from the family with the switch; it is audited and a consultant cannot change it", async () => {
    const res = await staffCall(`/goals/${goalIds.hidden}/family`, "POST", { shown: false }, bcba.id);
    expect(res.status).toBe(200);
    const list = await json<ClientGoals>(res);
    expect(list.items.find((g) => g.id === goalIds.hidden)!.shownToFamily).toBe(false);
    expect(list.items.find((g) => g.id === goalIds.counted)!.shownToFamily).toBe(true);
    expect((await staffCall(`/goals/${goalIds.hidden}/family`, "POST", { shown: "no" }, bcba.id)).status).toBe(400);
    expect((await staffCall(`/goals/${goalIds.counted}/family`, "POST", { shown: false }, consultant.id)).status).toBe(403);
    const [entry] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: Record<string, unknown> }>(sql`select detail from app.audit_events where entity = 'goal' and entity_id = ${goalIds.hidden} and detail ? 'shownToFamily'`),
    );
    expect(entry!.detail).toEqual({ shownToFamily: false });
  });

  it("GOAL-06 a family member reads their client's active and met goals, values by visit day over six months, and nothing staff-only", async () => {
    const res = await rosa.call("/portal/goals");
    expect(res.status).toBe(200);
    const body = await json<PortalGoals>(res);
    expect(body.today).toBe(today);
    expect(body.items.map((g) => g.id)).toEqual([goalIds.counted, goalIds.met]);
    const [counted, met] = body.items;
    expect(counted).toMatchObject({ clientId: adrian, name: "Asks for a break", measure: "Made-up measure", method: "count", target: 4, direction: "at_least", status: "active", metOn: null, from: inDays(-20) });
    // The visit 300 days back is outside the six months.
    expect(counted!.points).toEqual([
      { day: inDays(-20), value: 2, of: null },
      { day: inDays(-6), value: 5, of: null },
    ]);
    expect(met).toMatchObject({ status: "met", metOn: today, points: [{ day: inDays(-20), value: 60, of: 10 }, { day: inDays(-6), value: 90, of: 10 }] });
    expect(met!.changes.map((c) => c.kind)).toEqual(["added", "met"]);
    // No staff name, no visit, no service.
    const text = JSON.stringify(body);
    expect(text).not.toMatch(/Family Goals (BCBA|Consultant)|visitId|"by"|"service"/);
    // Each read is audited as the portal user, per client.
    const [entry] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ actor_type: string; detail: Record<string, unknown> }>(sql`select actor_type, detail from app.audit_events where entity = 'goal' and action = 'view' and client_id = ${adrian} and actor_type = 'portal'`),
    );
    expect(entry).toEqual({ actor_type: "portal", detail: { goals: 2 } });
  });

  it("GOAL-06 a family member never reads another client's goals, a hidden goal or a paused goal, even straight from the database", async () => {
    const ids = (await json<PortalGoals>(await rosa.call("/portal/goals"))).items.map((g) => g.id);
    expect(ids).not.toContain(goalIds.other);
    expect(ids).not.toContain(goalIds.hidden);
    expect(ids).not.toContain(goalIds.paused);
    // A portal session that claims both clients still reads only the goals shown to Rosa as Adrian's family (0165).
    const userId = await portalUser("rosa.goals@example.test");
    const seen = await withTenant(t.app.db, { tenantId, portal: { userId, clientIds: [adrian, bea] } }, async (tx) => ({
      goals: (await tx.execute<{ id: string }>(sql`select id from app.goals order by created_at`)).map((r) => r.id),
      data: (await tx.execute<{ goal_id: string }>(sql`select distinct goal_id from app.visit_goal_data`)).map((r) => r.goal_id).sort(),
      changes: (await tx.execute<{ goal_id: string }>(sql`select distinct goal_id from app.goal_changes`)).map((r) => r.goal_id).sort(),
    }));
    expect(seen.goals).toEqual([goalIds.counted, goalIds.met]);
    expect(seen.data).toEqual([goalIds.counted, goalIds.met].sort());
    expect(seen.changes).toEqual([goalIds.counted, goalIds.met].sort());
    // And it writes none of it.
    await withTenant(t.app.db, { tenantId, portal: { userId, clientIds: [adrian] } }, async (tx) => {
      expect(await tx.execute(sql`update app.goals set name = 'Changed' where id = ${goalIds.counted} returning id`)).toHaveLength(0);
      expect(await tx.execute(sql`delete from app.visit_goal_data where goal_id = ${goalIds.counted} returning id`)).toHaveLength(0);
    });

    // Turned back on, the goal shows again.
    expect((await staffCall(`/goals/${goalIds.hidden}/family`, "POST", { shown: true }, bcba.id)).status).toBe(200);
    expect((await json<PortalGoals>(await rosa.call("/portal/goals"))).items.map((g) => g.id)).toContain(goalIds.hidden);
    expect((await staffCall(`/goals/${goalIds.hidden}/family`, "POST", { shown: false }, bcba.id)).status).toBe(200);
  });

  it("GOAL-06 a facility portal user gets no goals, from the API or the database", async () => {
    const res = await keon.call("/portal/goals");
    expect(res.status).toBe(403);
    const userId = await portalUser("keon.goals@facility.example.test");
    const seen = await withTenant(t.app.db, { tenantId, portal: { userId, clientIds: [adrian] } }, (tx) =>
      tx.execute<{ n: number }>(sql`select (select count(*)::int from app.goals) + (select count(*)::int from app.visit_goal_data) + (select count(*)::int from app.goal_changes) as n`),
    );
    expect(seen[0]!.n).toBe(0);
  });
});
