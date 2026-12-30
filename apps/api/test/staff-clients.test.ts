// The staff app's client screens: the renewal request to the Regional Center
// (AUTH-06, D-54), the BCBA filter on Clients (CLIENT-01), and who approved
// each visit on a client's Visits tab with its export (VISIT-01, APPR-01).
// Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { PDFDocument } from "pdf-lib";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, ClientList, RegionalCenterDetail, RegionalCenterSummary, RenewalDraft, RenewalRequest, StaffDetail, VisitRange } from "@tendline/contracts";
import { CLIENT_ATTENTION } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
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
let centerId: string;
let serviceId: string;
let clientId: string;
let otherClientId: string;
let authId: string;
let bcba: string;
let otherBcba: string;
let consultant: string;
let ops: string;

const person = async (name: string, roles: string[], extra: object = {}) =>
  ((await (
    await send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: roles.includes("bcba") ? "BCBA" : "Consultant", ...extra })
  ).json()) as StaffDetail).id;

const newClient = async (firstName: string, bcbaId: string, uci: string) =>
  ((await (
    await send("/clients", "POST", { firstName, lastName: "Fixture", dob: "2013-04-04", regionalCenterId: centerId, services: ["fbs"], uci, bcbaId })
  ).json()) as ClientDetail).id;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  centerId = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items[0]!.id;
  serviceId = (await get<RegionalCenterDetail>(`/settings/regional-centers/${centerId}`)).services[0]!.id;
  bcba = await person("Renewal Bcba", ["bcba"]);
  otherBcba = await person("Other Bcba", ["bcba"]);
  consultant = await person("Renewal Consultant", ["consultant"], { supervisorId: bcba });
  ops = await person("Renewal Ops", ["operations"]);
  clientId = await newClient("Renewal", bcba, "7200001");
  otherClientId = await newClient("Elsewhere", otherBcba, "7200002");
  const withAuth = (await (
    await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId: serviceId, number: "REN-1", startDate: inDays(-27), endDate: inDays(28), unitsAuthorized: 40 })
  ).json()) as ClientDetail;
  authId = withAuth.authorizations[0]!.id;
  await withTenant(t.app.db, { tenantId }, (tx) =>
    tx.execute(sql`update app.clients set coordinator_name = 'Casey Coordinator', coordinator_email = 'casey@rc.example.test' where id = ${clientId}`),
  );
});
afterAll(async () => {
  await t?.drop();
});

describe("renewal request (AUTH-06, D-54)", () => {
  const base = () => `/clients/${clientId}/authorizations/${authId}/renewal-requests`;
  const ask = () => ({ units: 42, startDate: inDays(29), endDate: inDays(84), reason: "Behaviors at school are still daily." });
  const requestsOf = async (id = clientId) => (await get<ClientDetail>(`/clients/${id}`)).authorizations.find((a) => a.id === authId)?.renewalRequests;

  it("AUTH-06 refuses a request without units, dates or why, and a request from a consultant", async () => {
    expect(await message(await send(base(), "POST", { ...ask(), units: 0 }))).toBe("Units must be a number above 0");
    expect(await message(await send(base(), "POST", { ...ask(), endDate: inDays(1) }))).toBe("The end date is before the start date");
    expect(await message(await send(base(), "POST", { ...ask(), reason: " " }))).toBe("Enter the reason");
    expect((await send(base(), "POST", ask(), asStaff(consultant))).status).toBe(403);
    expect((await call(`/clients/${clientId}/authorizations/${authId}/renewal-draft`, { headers: asStaff(consultant) })).status).toBe(403);
  });

  it("AUTH-06 writes a draft that does not mark the authorization, and writing again changes the same draft", async () => {
    const first = await send(base(), "POST", ask());
    expect(first.status).toBe(201);
    const draft = (await first.json()) as RenewalRequest;
    expect(draft).toMatchObject({ status: "draft", units: 42, sentOn: null, sentBy: null, answeredOn: null });
    const auth = (await get<ClientDetail>(`/clients/${clientId}`)).authorizations.find((a) => a.id === authId)!;
    expect(auth.status).toBe("active");
    expect(auth.renewalRequestedOn).toBeNull();

    const again = await send(base(), "POST", { ...ask(), units: 44 });
    expect(again.status).toBe(200);
    expect(((await again.json()) as RenewalRequest).id).toBe(draft.id);
    expect((await requestsOf())!.map((r) => [r.status, r.units])).toEqual([["draft", 44]]);
    const words = await get<RenewalDraft>(`/clients/${clientId}/authorizations/${authId}/renewal-draft`);
    expect(words.text).toContain("44 units");
    expect(words.text).toContain("Why: Behaviors at school are still daily.");
  });

  it("AUTH-06 gives the request as a PDF to download, named by the day only, and audits it as an export", async () => {
    const [draft] = (await requestsOf())!;
    const res = await call(`${base()}/${draft!.id}/file`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("content-disposition")).toBe(`attachment; filename="renewal-request-${agencyToday()}.pdf"`);
    const doc = await PDFDocument.load(new Uint8Array(await res.arrayBuffer()));
    expect(doc.getTitle()).toContain("authorization REN-1");
    const [row] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from app.audit_events where action = 'export' and entity_id = ${authId} and detail->>'format' = 'pdf'`),
    );
    expect(row!.n).toBe(1);
    expect((await call(`${base()}/${draft!.id}/file`, { headers: asStaff(consultant) })).status).toBe(403);
  });

  it("AUTH-06 marks the request sent on a day, which marks the authorization, and keeps what it asked for", async () => {
    const [draft] = (await requestsOf())!;
    const path = `${base()}/${draft!.id}`;
    expect(await message(await send(`${path}/answered`, "POST", { on: agencyToday() }))).toBe("Mark the request sent before you record the answer");
    expect(await message(await send(`${path}/sent`, "POST", { on: inDays(1) }))).toBe("The day sent can't be in the future");
    expect(await message(await send(`${path}/sent`, "POST", { on: inDays(-3) }))).toBe("The day sent can't be before the request was written");
    const sent = (await (await send(`${path}/sent`, "POST", { on: agencyToday() }, asStaff(ops))).json()) as RenewalRequest;
    expect(sent).toMatchObject({ status: "sent", sentOn: agencyToday(), units: 44, sentBy: { id: ops, name: "Renewal Ops" } });
    expect(await message(await send(`${path}/sent`, "POST", { on: agencyToday() }))).toBe("This request was already sent");

    const auth = (await get<ClientDetail>(`/clients/${clientId}`)).authorizations.find((a) => a.id === authId)!;
    expect(auth.status).toBe("renewal_requested");
    expect(auth.renewalRequestedOn).toBe(agencyToday());
    // The database keeps what a sent request asked for.
    await expect(
      withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.renewal_requests set units = 1 where id = ${draft!.id}`)),
    ).rejects.toThrow();
  });

  it("AUTH-06 starts a new draft beside the sent one, records the answer, and keeps every request as history", async () => {
    const second = (await (await send(base(), "POST", { ...ask(), units: 30, reason: "Fewer units asked for after the school meeting." })).json()) as RenewalRequest;
    expect(second.status).toBe("draft");
    const [newest, sent] = (await requestsOf())!;
    expect(newest!.id).toBe(second.id);
    expect(sent!.status).toBe("sent");

    const path = `${base()}/${sent!.id}/answered`;
    expect(await message(await send(path, "POST", { on: inDays(-1) }))).toBe("The day answered can't be before the day it was sent");
    const answered = (await (await send(path, "POST", { on: agencyToday() })).json()) as RenewalRequest;
    expect(answered).toMatchObject({ status: "answered", answeredOn: agencyToday() });
    expect(await message(await send(path, "POST", { on: agencyToday() }))).toBe("The answer to this request is already recorded");
  });

  it("AUTH-07 moves renewal requests to the authorization's new version", async () => {
    const res = await send(`/clients/${clientId}/authorizations/${authId}/versions`, "POST", { number: "REN-1", startDate: inDays(-27), endDate: inDays(30), unitsAuthorized: 40 });
    expect(res.status).toBe(201);
    const detail = (await res.json()) as ClientDetail;
    const next = detail.authorizations.find((a) => a.supersedesId === authId)!;
    expect(next.renewalRequests.map((r) => r.status)).toEqual(["draft", "answered"]);
    expect(detail.authorizations.find((a) => a.id === authId)!.renewalRequests).toEqual([]);
    authId = next.id;
  });

  it("PLAT-01 shows a client's renewal requests only to those who see the client's authorizations, never the family portal", async () => {
    // A BCBA reads authorizations but does not write renewal requests.
    expect((await send(base(), "POST", ask(), asStaff(bcba))).status).toBe(403);
    // Their own client's requests show on the record; a BCBA who does not own the client sees none of them.
    const own = await get<ClientDetail>(`/clients/${clientId}`, asStaff(bcba));
    expect(own.authorizations.find((a) => a.id === authId)!.renewalRequests).toHaveLength(2);
    expect((await call(`/clients/${clientId}`, { headers: asStaff(otherBcba) })).status).toBe(404);
    const seen = await withTenant(t.app.db, { tenantId, userId: otherBcba, roles: ["bcba"] }, (tx) => tx.execute(sql`select id from app.renewal_requests`));
    expect(seen).toHaveLength(0);
    const owner = await withTenant(t.app.db, { tenantId, userId: bcba, roles: ["bcba"] }, (tx) => tx.execute(sql`select id from app.renewal_requests`));
    expect(owner).toHaveLength(2);
    // A family who may see this client still never sees its renewal requests.
    const portal = await withTenant(t.app.db, { tenantId, portal: { userId: crypto.randomUUID(), clientIds: [clientId] } }, (tx) => tx.execute(sql`select id from app.renewal_requests`));
    expect(portal).toHaveLength(0);
  });
});

describe("BCBA filter on Clients (CLIENT-01)", () => {
  it("CLIENT-01 keeps my caseload with ?bcba=me, one BCBA's with their ID, and everyone without", async () => {
    const names = (l: ClientList) => l.items.map((c) => c.firstName).sort();
    expect(names(await get<ClientList>("/clients"))).toEqual(["Elsewhere", "Renewal"]);
    expect(names(await get<ClientList>(`/clients?bcba=${otherBcba}`))).toEqual(["Elsewhere"]);
    expect(names(await get<ClientList>("/clients?bcba=me", asStaff(bcba)))).toEqual(["Renewal"]);
    const counted = await get<ClientList>(`/clients?bcba=${bcba}`);
    expect(counted.counts.active).toBe(1);
    // The search takes the same filter in its body.
    const found = (await (await send("/clients/search", "POST", { q: "Fixture", bcba: otherBcba })).json()) as ClientList;
    expect(names(found)).toEqual(["Elsewhere"]);
  });

  it("STAFF-01 D-161 ?staff= keeps those one person works on, as their BCBA or on their team, and never past the reader's own", async () => {
    const names = (l: ClientList) => l.items.map((c) => c.firstName).sort();
    expect(names(await get<ClientList>(`/clients?staff=${otherBcba}`))).toEqual(["Elsewhere"]);
    expect(names(await get<ClientList>(`/clients?staff=${ops}`))).toEqual([]);
    expect((await get<ClientList>(`/clients?staff=${otherBcba}`, asStaff(bcba))).total).toBe(0);
    expect((await get<ClientList>("/clients?staff=not-an-id")).total).toBe(0);
    const found = (await (await send("/clients/search", "POST", { q: "Fixture", staff: bcba })).json()) as ClientList;
    expect(names(found)).toEqual(["Renewal"]);
  });
});

describe("one client's visits (VISIT-01, APPR-01)", () => {
  it("APPR-01 says who approved each approved visit, or that it was approved on its own", async () => {
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [auth] = await tx.execute<{ id: string }>(sql`insert into app.authorizations (client_id, vendor_service_id, number, start_date, end_date, units_authorized)
        values (${otherClientId}, ${serviceId}, 'OTH-1', current_date - 200, current_date + 30, 400) returning id`);
      const otherAuth = auth!.id;
      const book = async (days: number, status: string) =>
        (
          await tx.execute<{ id: string }>(sql`insert into app.visits (client_id, staff_id, authorization_id, scheduled_start, scheduled_end, status)
            values (${otherClientId}, ${consultant}, ${otherAuth}, now() - make_interval(days => ${days}), now() - make_interval(days => ${days}) + interval '1 hour', ${status}) returning id`)
        )[0]!.id;
      const byHand = await book(2, "approved");
      const onItsOwn = await book(3, "billed");
      await book(150, "submitted");
      await tx.execute(sql`insert into app.approvals (visit_id, decision, comment, decided_by, decided_at) values
        (${byHand}, 'sent_back', 'Add the parent''s words.', ${bcba}, now() - interval '2 days'),
        (${byHand}, 'approved', null, ${otherBcba}, now() - interval '1 day'),
        (${onItsOwn}, 'auto_approved', null, null, now() - interval '3 days')`);
    });
    const list = await get<VisitRange>(`/visits/range?client=${otherClientId}&from=${inDays(-160)}&sort=-visit`);
    // The newest approval names its BCBA; one approved on its own names nobody.
    expect(list.items.map((v) => [v.status, v.approvedBy?.name ?? null])).toEqual([
      ["approved", "Other Bcba"],
      ["billed", null],
      ["submitted", null],
    ]);
  });

  it("VISIT-01 exports one client's whole history, past a quarter, from their first visit", async () => {
    expect(await message(await call(`/visits/export?from=${inDays(-160)}&to=${agencyToday()}`))).toBe("Choose 92 days or fewer");
    const res = await call(`/visits/export?client=${otherClientId}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toBe(`attachment; filename="visits-${inDays(-150)}-to-${agencyToday()}.csv"`);
    expect((await res.text()).trim().split("\n")).toHaveLength(4);
  });
});

describe("Intake and Export on Clients (CLIENT-01)", () => {
  it("CLIENT-01 a client with no final plan is in intake, and the Intake filter shows only them", async () => {
    let list = await get<ClientList>("/clients");
    const ours = () => list.items.filter((i) => i.id === clientId || i.id === otherClientId);
    expect(ours().every((i) => !i.planInUse)).toBe(true);
    const before = list.attention.intake;
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.plans (client_id, template_id, type, title, version, status, sections, content, sent_at, final_at)
        select ${clientId}, id, 'crisis', 'Behavior plan', 1, 'final', '[]'::jsonb, '{}'::jsonb, now(), now()
        from app.plan_templates where type = 'crisis'`),
    );
    list = await get<ClientList>("/clients");
    expect(list.items.find((i) => i.id === clientId)!.planInUse).toBe(true);
    expect(list.attention.intake).toBe(before - 1);
    const intake = await get<ClientList>("/clients?attention=intake");
    expect(intake.items.map((i) => i.id)).toContain(otherClientId);
    expect(intake.items.map((i) => i.id)).not.toContain(clientId);
  });

  it("CLIENT-01 CLIENT-02 each Show count matches its filtered list; No plan is exactly the clients with no plan in use", async () => {
    const list = await get<ClientList>("/clients");
    expect(list.total).toBeLessThanOrEqual(list.pageSize);
    for (const a of CLIENT_ATTENTION) {
      const filtered = await get<ClientList>(`/clients?attention=${a}`);
      expect(filtered.total).toBe(list.attention[a]);
    }
    const noPlan = await get<ClientList>("/clients?attention=intake");
    const expected = list.items.filter((i) => !i.planInUse && !i.crisisOnly).map((i) => i.id).sort();
    expect(expected.length).toBeGreaterThan(0);
    expect(noPlan.items.map((i) => i.id).sort()).toEqual(expected);
  });

  it("CLIENT-01 exports the filtered list as CSV, every page, and audits the export", async () => {
    const res = await call("/clients/export?attention=intake");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="clients-active.csv"');
    const csv = await res.text();
    const [head, ...rows] = csv.replace(/^\uFEFF/, "").trim().split("\r\n");
    expect(head).toBe("Last name,First name,Preferred name,UCI,Status,City,Regional Center,Services,BCBA,Authorization,Units used,Units authorized,Units approved,Authorization ends,Plan in use");
    expect(rows.some((r) => r.startsWith("Fixture,Elsewhere,,7200002,active,"))).toBe(true);
    expect(rows.some((r) => r.startsWith("Fixture,Renewal,"))).toBe(false);
    const [row] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ action: string; detail: { format: string; count: number } }>(sql`select action, detail from app.audit_events where entity = 'client' and action = 'export' order by at desc limit 1`),
    );
    expect(row!.detail.format).toBe("csv");
    expect(row!.detail.count).toBe(rows.length);
  });
});
