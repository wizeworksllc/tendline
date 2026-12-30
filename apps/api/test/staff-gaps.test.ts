// The data behind the staff app's open gaps: last active and portal users on
// Settings: Users, plans waiting for my signature, the Region filter on
// Visits and the renewal request. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type {
  ReportSchedules,
  AuditLog,
  ClientContacts,
  VisitDetail,
  CrisisCallList,
  ClientDetail,
  PlansToSign,
  PortalUserList,
  RegionalCenterDetail,
  RegionalCenterSummary,
  RenewalDraft,
  StaffDetail,
  StaffList,
  VisitList,
  VisitRange,
  VisitWeek,
} from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit, as = host) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host: as, "content-type": "application/json", ...init?.headers } });
const send = (path: string, method: string, body?: object, headers: Record<string, string> = {}) =>
  call(path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, headers: Record<string, string> = {}) => (await call(path, { headers })).json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const asStaff = (id: string) => ({ "x-tendline-dev-staff": id });

const agencyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const inDays = (n: number, from = agencyToday()) => {
  const d = new Date(`${from}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

let tenantId: string;
let clientId: string;
let authorizationId: string;
let north: string;
let south: string;

const person = async (name: string, region: string) =>
  ((await (await send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles: ["consultant"], title: "Consultant", region })).json()) as StaffDetail).id;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  // PLAT-07: these tests book visits days ahead, and a coming holiday from tenants/ would ask first on some days of the year.
  for (const { id } of await t.owner.db.execute<{ id: string }>(sql`select id from platform.tenants`)) {
    await withTenant(t.app.db, { tenantId: id }, (tx) => tx.execute(sql`delete from app.holidays where day > current_date`));
  }
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  const center = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items[0]!;
  const service = (await get<RegionalCenterDetail>(`/settings/regional-centers/${center.id}`)).services[0]!;
  const client = (await (
    await send("/clients", "POST", { firstName: "Gaps", lastName: "Fixture", dob: "2013-04-04", regionalCenterId: center.id, services: ["fbs"], uci: "7100001" })
  ).json()) as ClientDetail;
  clientId = client.id;
  const withAuth = (await (
    await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId: service.id, number: "GAP-1", startDate: inDays(-27), endDate: inDays(28), unitsAuthorized: 40 })
  ).json()) as ClientDetail;
  authorizationId = withAuth.authorizations[0]!.id;
  north = await person("North Fixture", "North");
  south = await person("South Fixture", "South");
});
afterAll(async () => {
  await t?.drop();
});

describe("Settings: Users (PLAT-01, PORTAL-01)", () => {
  it("PLAT-01 shows when each person last used Tendline, and never for someone who has not", async () => {
    const before = (await get<StaffList>("/staff")).items;
    expect(before.find((s) => s.id === south)?.lastActive).toBeNull();
    const start = Date.now();
    expect((await call("/plans/to-sign", { headers: asStaff(north) })).status).toBe(200);
    const after = (await get<StaffList>("/staff")).items;
    const seen = after.find((s) => s.id === north)?.lastActive;
    expect(seen).not.toBeNull();
    expect(Date.parse(seen!)).toBeGreaterThanOrEqual(start - 1000);
    expect(after.find((s) => s.id === south)?.lastActive).toBeNull();
  });

  it("PORTAL-01 lists each portal person once, with every client they are a contact for", async () => {
    const second = (await (
      await send("/clients", "POST", { firstName: "Second", lastName: "Fixture", dob: "2014-04-04", regionalCenterId: (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items[0]!.id, services: ["fbs"] })
    ).json()) as ClientDetail;
    const [user] = await t.app.db.execute<{ id: string }>(sql`insert into auth."user" (name, email) values ('Pat Fixture', 'pat.fixture@example.test') returning id`);
    const userId = user!.id;
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.client_contacts (client_id, name, relationship, email, user_id, portal_invited_at)
        values (${clientId}, 'Pat Fixture', 'parent', 'pat.fixture@example.test', ${userId}, now() - interval '2 days'),
               (${second.id}, 'Pat Fixture', 'guardian', 'pat.fixture@example.test', ${userId}, now() - interval '1 day'),
               (${clientId}, 'No Portal Fixture', 'parent', 'none@example.test', null, null)`),
    );
    const list = await get<PortalUserList>("/settings/portal-users");
    expect(list.items).toHaveLength(1);
    const pat = list.items[0]!;
    expect(pat.name).toBe("Pat Fixture");
    expect(pat.clients.map((c) => [c.firstName, c.relationship]).sort()).toEqual([
      ["Gaps", "parent"],
      ["Second", "guardian"],
    ]);
    expect(pat.lastActive).toBeNull();
    expect(Date.parse(pat.invitedAt!)).toBeLessThan(Date.now() - 36 * 3_600_000);
    // Only people who manage users may see the list.
    expect((await call("/settings/portal-users", { headers: asStaff(north) })).status).toBe(403);
  });
});

describe("plans waiting for my signature (CLIENT-02)", () => {
  it("CLIENT-02 lists plans out for signature where I have not signed yet, and only those", async () => {
    // Signers are on the client's team: a consultant sees only clients they work with.
    for (const staffId of [north, south]) expect((await send(`/clients/${clientId}/team`, "POST", { staffId, role: "consultant" })).status).toBe(201);
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [plan] = await tx.execute<{ id: string }>(sql`insert into app.plans (client_id, template_id, type, title, version, status, sections, content, sent_at)
        select ${clientId}, id, 'crisis', 'Crisis plan', 1, 'draft', '[]'::jsonb, '{}'::jsonb, null
        from app.plan_templates where type = 'crisis' returning id`);
      // Signers change only on a draft; then it goes out, and one of them signs.
      await tx.execute(sql`insert into app.plan_signers (plan_id, position, role, name, staff_id)
        values (${plan!.id}, 1, 'bcba', 'North Fixture', ${north}), (${plan!.id}, 2, 'bcba', 'South Fixture', ${south})`);
      await tx.execute(sql`update app.plans set status = 'signing', sent_at = now() where id = ${plan!.id}`);
      await tx.execute(sql`update app.plan_signers set signed_on = current_date, method = 'in_app' where plan_id = ${plan!.id} and staff_id = ${south}`);
    });
    const mine = await get<PlansToSign>("/plans/to-sign", asStaff(north));
    expect(mine.items.map((p) => p.client.id)).toEqual([clientId]);
    expect(mine.items[0]!.status).toBe("signing");
    expect((await get<PlansToSign>("/plans/to-sign", asStaff(south))).items).toEqual([]);
  });
});

describe("Region filter on Visits (VISIT-01)", () => {
  it("VISIT-01 keeps the day, week and range to one region's staff, and lists the regions", async () => {
    const day = inDays(2);
    const book = (staffId: string, start: string) =>
      send("/visits", "POST", { clientId, authorizationId, staffId, day, start, end: `${String(Number(start.slice(0, 2)) + 1).padStart(2, "0")}:00`, location: "home" });
    expect((await book(north, "09:00")).status).toBe(201);
    expect((await book(south, "13:00")).status).toBe(201);

    const all = await get<VisitList>(`/visits?day=${day}`);
    expect(all.items).toHaveLength(2);
    expect(all.regions).toEqual(["North", "South"]);
    const northDay = await get<VisitList>(`/visits?day=${day}&region=North`);
    expect(northDay.items.map((v) => v.staff.id)).toEqual([north]);
    expect(northDay.counts.all).toBe(1);

    const week = await get<VisitWeek>(`/visits/week?week=${day}&region=South`);
    expect(week.items.map((v) => v.staff.id)).toEqual([south]);
    expect(week.regions).toEqual(["North", "South"]);

    const range = await get<VisitRange>(`/visits/range?from=${day}&to=${day}&region=North`);
    expect(range.items.map((v) => v.staff.id)).toEqual([north]);
    expect((await get<VisitRange>(`/visits/range?from=${day}&to=${day}&region=Nowhere`)).items).toEqual([]);
  });

  it("VISIT-01 exports one client's visits with ?client", async () => {
    const day = inDays(2);
    const res = await call(`/visits/export?from=${day}&to=${day}&client=${clientId}`);
    expect(res.status).toBe(200);
    const rows = (await res.text()).trim().split("\n");
    expect(rows).toHaveLength(3);
    const none = await call(`/visits/export?from=${day}&to=${day}&client=00000000-0000-4000-8000-000000000000`);
    expect((await none.text()).trim().split("\n")).toHaveLength(1);
  });
});

describe("renewal request (AUTH-06)", () => {
  it("AUTH-06 D-177 drafts the next period at the rate used so far, with the coordinator and words to send", async () => {
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`update app.clients set coordinator_name = 'Casey Coordinator', coordinator_email = 'casey@rc.example.test' where id = ${clientId}`),
    );
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.authorizations set units_used = 20 where id = ${authorizationId}`));
    const draft = await get<RenewalDraft>(`/clients/${clientId}/authorizations/${authorizationId}/renewal-draft`);
    // Units for each month: 20 units in 28 days is 5 a week, and 21.75 for an average month.
    expect(draft.weeklyRate).toBe(5);
    expect(draft.units).toBe(21.75);
    expect(draft.text).toContain(", 21.75 units a month");
    // Units for all the dates: 40 for a 56-day period.
    const center = (period: string) =>
      withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute(sql`update app.regional_centers r set units_period = ${period} from app.vendor_services s join app.authorizations a on a.vendor_service_id = s.id where a.id = ${authorizationId} and r.id = s.regional_center_id`),
      );
    await center("total");
    const total = await get<RenewalDraft>(`/clients/${clientId}/authorizations/${authorizationId}/renewal-draft`);
    expect(total.units).toBe(40);
    expect(total.text).toContain(", 40 units\n");
    await center("month");
    expect(draft.startDate).toBe(inDays(29));
    expect(draft.endDate).toBe(inDays(84));
    expect(draft.coordinator).toEqual({ name: "Casey Coordinator", email: "casey@rc.example.test", phone: null });
    expect(draft.text).toContain("Dear Casey Coordinator,");
    expect(draft.text).toContain("authorization GAP-1 for Gaps Fixture (UCI 7100001)");
    expect(draft.text).toContain("[Why the client still needs this service]");
  });
});

describe("batch 2: visits, clients and staff (VISIT-01, APPR-02, CLIENT-01, STAFF-01)", () => {
  it("VISIT-01 APPR-02 shows the consultant's region and phone, and who approved the visit", async () => {
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.staff set phone = '(555) 010-0101' where id = ${north}`));
    const day = inDays(2);
    const listed = await get<VisitList>(`/visits?day=${day}&region=North`);
    const visit = listed.items[0]!;
    expect(visit.staff).toMatchObject({ id: north, region: "North", phone: "(555) 010-0101" });
    expect(visit.approvedBy).toBeNull();
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.approvals (visit_id, decision, decided_by) values (${visit.id}, 'approved', ${south})`),
    );
    const again = (await get<VisitList>(`/visits?day=${day}&region=North`)).items[0]!;
    expect(again.approvedBy).toEqual({ id: south, name: "South Fixture" });
  });

  it("CLIENT-01 filters clients by BCBA, with me for the reader's own caseload", async () => {
    const bcba = ((await (await send("/staff", "POST", { name: "Bcba Fixture", email: "bcba.fixture@demo.example.test", roles: ["bcba"], title: "BCBA" })).json()) as StaffDetail).id;
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.clients set bcba_id = ${bcba} where id = ${clientId}`));
    const ids = async (query: string, headers: Record<string, string> = {}) => (await get<{ items: { id: string }[] }>(`/clients?${query}`, headers)).items.map((x) => x.id);
    expect(await ids(`bcba=${bcba}`)).toEqual([clientId]);
    expect(await ids("bcba=me", asStaff(bcba))).toEqual([clientId]);
    expect(await ids("bcba=me", asStaff(north))).toEqual([]);
    expect(await ids("bcba=not-an-id")).toEqual([]);
  });

  it("STAFF-01 exports the staff list with the same filters, and audits it", async () => {
    const res = await call("/staff/export?role=consultant");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="staff-active.csv"');
    const [head, ...rows] = (await res.text()).replace(/^\uFEFF/, "").trim().split("\r\n");
    expect(head!.split(",").slice(0, 5)).toEqual(["Name", "Title", "Roles", "Region", "Languages"]);
    expect(rows.map((r) => r.split(",")[0])).toEqual(["North Fixture", "South Fixture"]);
    const [logged] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from app.audit_events where entity = 'staff' and action = 'export'`),
    );
    expect(logged!.n).toBe(1);
  });

  it("STAFF-01 counts the clients a consultant works on through the client's team, and drops one when they leave it", async () => {
    const member = await person("Team Fixture", "North");
    const count = async () => (await get<StaffList>("/staff")).items.find((s) => s.id === member)!.caseload;
    const clientsOf = async () => (await get<StaffDetail>(`/staff/${member}`)).clients.map((c) => c.id);
    expect(await count()).toBe(0);
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`insert into app.client_team (client_id, staff_id, role) values (${clientId}, ${member}, 'consultant')`));
    expect(await count()).toBe(1);
    expect(await clientsOf()).toEqual([clientId]);
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`update app.client_team set ended_on = current_date where client_id = ${clientId} and staff_id = ${member} and ended_on is null`),
    );
    expect(await count()).toBe(0);
    expect(await clientsOf()).toEqual([]);
  });
});

describe("batch 3: audit log search and a custom range (PLAT-03)", () => {
  const search = (body: object) => send("/settings/audit/search", "POST", body);

  it("PLAT-03 finds entries by a client's name or UCI, shows initials only, and keeps the words out of the log", async () => {
    // Opening the client is an audited view of that client.
    await get(`/clients/${clientId}`);
    const byName = (await (await search({ q: "gaps fix", days: "7" })).json()) as AuditLog;
    expect(byName.searched).toBe(true);
    expect(byName.items.length).toBeGreaterThan(0);
    expect(byName.items.every((e) => e.client?.id === clientId)).toBe(true);
    expect(JSON.stringify(byName)).not.toContain("Gaps");
    expect(byName.total).toBe(byName.counts.all);
    const byUci = (await (await search({ q: "7100001" })).json()) as AuditLog;
    expect(byUci.items.map((e) => e.id)).toEqual(byName.items.map((e) => e.id));
    const [read] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: Record<string, unknown> }>(sql`select detail from app.audit_events where entity = 'audit_log' order by at desc limit 1`),
    );
    expect(read!.detail.search).toBe(true);
    expect(JSON.stringify(read!.detail)).not.toMatch(/gaps|7100001/i);
  });

  it("PLAT-03 finds entries by the person and the action, and takes LIKE's wildcards literally", async () => {
    const byPerson = (await (await search({ q: "north fixture" })).json()) as AuditLog;
    expect(byPerson.items.length).toBeGreaterThan(0);
    const byAction = (await (await search({ q: "export", view: "export" })).json()) as AuditLog;
    expect(byAction.items.every((e) => e.action === "export" || e.action === "share")).toBe(true);
    const wild = (await (await search({ q: "%" })).json()) as AuditLog;
    expect(wild.items).toEqual([]);
  });

  it("PLAT-03 refuses search words in the URL", async () => {
    const res = await call("/settings/audit?q=Gaps");
    expect(res.status).toBe(400);
    expect(await message(res)).toBe("Send search words to POST /settings/audit/search, not in the URL");
  });

  it("PLAT-03 shows a custom range of agency days, and refuses a bad one", async () => {
    const today = agencyToday();
    const log = await get<AuditLog>(`/settings/audit?from=${inDays(-1)}&to=${today}`);
    expect(log.range).toEqual({ from: inDays(-1), to: today });
    expect(log.items.length).toBeGreaterThan(0);
    const past = await get<AuditLog>(`/settings/audit?from=2020-01-01&to=2020-01-31`);
    expect(past.items).toEqual([]);
    expect(await message(await call(`/settings/audit?from=${today}`))).toBe("Pick both dates of the range, written YYYY-MM-DD");
    expect(await message(await call(`/settings/audit?from=${today}&to=${inDays(-1)}`))).toBe("The last day is before the first day");
    expect(await message(await call(`/settings/audit?from=2024-01-01&to=2025-01-02`))).toBe("Pick at most 366 days");
    expect(await message(await call(`/settings/audit?from=2025-02-30&to=2025-03-01`))).toBe("Pick both dates of the range, written YYYY-MM-DD");
  });
});

describe("batch 3: contacts (PORTAL-01)", () => {
  it("PORTAL-01 shows when each portal contact last used the portal", async () => {
    const [user] = await t.app.db.execute<{ id: string }>(sql`select id from auth."user" where email = 'pat.fixture@example.test'`);
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.audit_events (actor_type, actor_id, action, entity, entity_id, client_id, detail)
        values ('portal', ${user!.id}, 'view', 'visit', null, ${clientId}, '{}'::jsonb)`),
    );
    const list = await get<ClientContacts>(`/clients/${clientId}/contacts`);
    const pat = list.items.find((k) => k.name === "Pat Fixture")!;
    expect(Date.parse(pat.portalLastActive!)).toBeGreaterThan(Date.now() - 60_000);
    expect(list.items.find((k) => k.name === "No Portal Fixture")!.portalLastActive).toBeNull();
  });
});

describe("batch 4: crisis calls and record tabs (CRISIS-02, CLIENT-01)", () => {
  const call911 = (extra: object) =>
    send("/crisis-calls", "POST", {
      clientId,
      takenBy: north,
      receivedAt: { day: agencyToday(), time: "00:05" },
      caller: "Mother",
      concerns: ["elopement"],
      situation: "Left the house",
      outcome: "calmed",
      ...extra,
    });

  it("CRISIS-02 keeps the language the caller spoke, and leaves it empty when nobody wrote it down", async () => {
    expect((await call911({ callerLanguage: "es" })).status).toBe(201);
    expect((await call911({})).status).toBe(201);
    const bad = await call911({ callerLanguage: "Spanish" });
    expect(bad.status).toBe(400);
    expect(await message(bad)).toMatch(/^Caller's language/);
    const list = await get<CrisisCallList>(`/crisis-calls?client=${clientId}&view=all`);
    expect(list.items.map((k) => k.callerLanguage).sort()).toEqual(["es", null]);
  });

  it("CRISIS-02 keeps the plan steps tried on a call, each once", async () => {
    expect((await call911({ stepsUsed: ["Lower your voice", "Offer the calm corner", "Lower your voice"] })).status).toBe(201);
    const tooMany = await call911({ stepsUsed: Array.from({ length: 31 }, (_, i) => `Step ${i}`) });
    expect(tooMany.status).toBe(400);
    const list = await get<CrisisCallList>(`/crisis-calls?client=${clientId}&view=all`);
    expect(list.items.find((k) => k.stepsUsed.length)?.stepsUsed).toEqual(["Lower your voice", "Offer the calm corner"]);
  });

  it("CLIENT-01 counts the record's documents for its tab", async () => {
    const before = (await get<ClientDetail>(`/clients/${clientId}`)).counts;
    expect(before.documents).toBe(0);
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.documents (id, tenant_id, client_id, kind, title, file_name, content_type, size_bytes, sha256, blob_key)
        select g.id, ${tenantId}, ${clientId}, 'other', g.title, 'fixture.pdf', 'application/pdf', 10, repeat('a', 64),
          'tenants/' || ${tenantId} || '/clients/' || ${clientId} || '/documents/' || g.id
        from (select gen_random_uuid() as id, t as title from unnest(array['Fixture', 'Archived fixture']) as t) g`),
    );
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.documents set archived_at = now() where title = 'Archived fixture'`));
    expect((await get<ClientDetail>(`/clients/${clientId}`)).counts.documents).toBe(1);
  });

  it("CLIENT-07 counts signed plans on the Documents tab, as the tab lists them", async () => {
    const before = (await get<ClientDetail>(`/clients/${clientId}`)).counts.documents;
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.plans (client_id, template_id, type, title, version, status, sections, content, sent_at, final_at)
        select ${clientId}, id, 'crisis', 'Signed fixture', 9, 'superseded', '[]'::jsonb, '{}'::jsonb, now(), now()
        from app.plan_templates where type = 'crisis' limit 1`),
    );
    expect((await get<ClientDetail>(`/clients/${clientId}`)).counts.documents).toBe(before + 1);
  });
});

describe("missed visits (VISIT-01)", () => {
  /** A visit for North, booked ahead, then moved by SQL to start `startsAgo` minutes ago. */
  const visitNow = async (hour: string, startsAgo: number) => {
    const res = await send("/visits", "POST", { clientId, authorizationId, staffId: north, day: inDays(6), start: `${hour}:00`, end: `${hour}:30`, location: "home" });
    expect(res.status).toBe(201);
    const id = ((await res.json()) as VisitDetail).id;
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`update app.visits set scheduled_start = now() - make_interval(mins => ${startsAgo}), scheduled_end = now() + interval '30 minutes' where id = ${id}`),
    );
    return id;
  };

  it("VISIT-01 marks a visit missed with the reason, once its start has passed, and lists it among the client's visits", async () => {
    const due = await visitNow("05", 30);
    expect(await message(await send(`/visits/${due}/missed`, "POST", { reason: "other" }))).toBe("Say what happened");
    expect((await send(`/visits/${due}/missed`, "POST", { reason: "lost" })).status).toBe(400);
    const res = await send(`/visits/${due}/missed`, "POST", { reason: "not_home" });
    expect(res.status).toBe(200);
    const v = (await res.json()) as VisitDetail;
    expect(v.status).toBe("missed");
    expect(v.missed).toEqual({ reason: "not_home", note: null });
    expect(await message(await send(`/visits/${due}/missed`, "POST", { reason: "not_home" }))).toBe("Only a visit that has not started can be marked missed");

    const later = ((await (await send("/visits", "POST", { clientId, authorizationId, staffId: north, day: inDays(7), start: "05:00", end: "05:30", location: "home" })).json()) as VisitDetail).id;
    expect(await message(await send(`/visits/${later}/missed`, "POST", { reason: "client_ill" }))).toBe(
      "A visit can be marked missed once its start time has passed. Cancel it instead",
    );
    const tab = await get<VisitRange>(`/visits/range?client=${clientId}&size=100`);
    expect(tab.items.filter((x) => x.status === "missed").map((x) => x.id)).toEqual([due]);
  });
});

describe("report emails (DASH-05)", () => {
  it("DASH-05 keeps each person's own report schedules, changes and stops them, and refuses those who don't read reports", async () => {
    const ops = ((await (await send("/staff", "POST", { name: "Reports Reader", email: "reports.reader@demo.example.test", roles: ["operations"], title: "Operations", region: "North" })).json()) as StaffDetail).id;
    const put = (report: string, every: string | null, who = ops) => send(`/me/report-schedules/${report}`, "PUT", { every }, asStaff(who));
    expect((await put("hours", "week")).status).toBe(200);
    expect((await put("billing", "month")).status).toBe(200);
    expect((await put("hours", "month")).status).toBe(200);
    expect(await get<ReportSchedules>("/me/report-schedules", asStaff(ops))).toEqual({ items: [{ report: "billing", every: "month" }, { report: "hours", every: "month" }] });
    expect((await put("billing", null)).status).toBe(200);
    expect((await get<ReportSchedules>("/me/report-schedules", asStaff(ops))).items).toEqual([{ report: "hours", every: "month" }]);
    // Someone else sees only their own.
    const owner = ((await (await send("/staff", "POST", { name: "Other Reader", email: "other.reader@demo.example.test", roles: ["owner"], title: "Owner", region: "North" })).json()) as StaffDetail).id;
    expect((await get<ReportSchedules>("/me/report-schedules", asStaff(owner))).items).toEqual([]);
    expect((await put("nothing", "week")).status).toBe(404);
    expect((await put("hours", "daily")).status).toBe(400);
    expect((await put("hours", "week", north)).status).toBe(403);
  });
});
