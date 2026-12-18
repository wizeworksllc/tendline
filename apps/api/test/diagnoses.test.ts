// CLIENT-09 (D-89): what a client is diagnosed with, who may read and change it,
// and that the audit log never holds it. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, ClientDiagnoses, ReferralDetail, RegionalCenterSummary, StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const send = (path: string, method = "GET", body?: object, staff?: string, host = "app.demo.localhost") =>
  app().request(`http://x/api/v1${path}`, {
    method,
    headers: { host, "content-type": "application/json", ...(staff ? { "x-tendline-dev-staff": staff } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const json = async <T>(res: Response | Promise<Response>) => (await (await res).json()) as T;
const message = async (res: Response) => (await json<{ error: { message: string } }>(res)).error.message;

let tenantId: string;
let centerId: string;
let bcba: string;
let clientId: string;
let otherClient: string;
let path: string;

const person = async (name: string, role: string) =>
  (await json<StaffDetail>(send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles: [role], title: role }))).id;
const client = async (firstName: string, extra: object = {}) =>
  (await json<ClientDetail>(send("/clients", "POST", { firstName, lastName: "Fixture", dob: "2012-03-03", regionalCenterId: centerId, services: ["crisis"], ...extra }))).id;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  centerId = (await json<{ items: RegionalCenterSummary[] }>(send("/settings/regional-centers"))).items[0]!.id;
  bcba = await person("Dee Bcba", "bcba");
  clientId = await client("Dia", { bcbaId: bcba });
  otherClient = await client("Otra");
  path = `/clients/${clientId}/diagnoses`;
}, 120_000);

afterAll(async () => {
  await t?.drop();
});

describe("CLIENT-09 diagnoses (D-89)", () => {
  it("CLIENT-09 lets the client's BCBA add, change and remove a diagnosis", async () => {
    const res = await send(path, "POST", { name: " Autism spectrum disorder ", code: "f84.0", diagnosedOn: "2015-06-01" }, bcba);
    expect(res.status).toBe(201);
    const [added] = (await json<ClientDiagnoses>(res)).items;
    expect(added).toMatchObject({ name: "Autism spectrum disorder", code: "F84.0", diagnosedOn: "2015-06-01" });

    const changed = await json<ClientDiagnoses>(send(`${path}/${added!.id}`, "PUT", { name: "Autism", code: null, diagnosedOn: null }, bcba));
    expect(changed.items).toEqual([{ id: added!.id, name: "Autism", code: null, diagnosedOn: null }]);

    expect((await json<ClientDiagnoses>(send(`${path}/${added!.id}/archive`, "POST", {}, bcba))).items).toEqual([]);
    expect((await send(`${path}/${added!.id}`, "PUT", { name: "Autism" }, bcba)).status).toBe(404);
    // Removed is not on the record, so it can be added again.
    expect((await send(path, "POST", { name: "Autism" }, bcba)).status).toBe(201);
  });

  it("CLIENT-09 checks what is typed, and keeps each diagnosis on the record once", async () => {
    for (const bad of [{ name: "" }, { name: "x".repeat(301) }, { name: "Epilepsy", code: "epilepsy" }, { name: "Epilepsy", diagnosedOn: "2999-01-01" }, { name: "Epilepsy", diagnosedOn: "2015-02-30" }])
      expect((await send(path, "POST", bad)).status, JSON.stringify(bad).slice(0, 60)).toBe(400);
    expect((await send(path, "POST", { name: "Epilepsy" })).status).toBe(201);
    expect(await message(await send(path, "POST", { name: "EPILEPSY" }))).toBe("This diagnosis is already on the record");
    const { items } = await json<ClientDiagnoses>(send(path));
    const autism = items.find((d) => d.name === "Autism")!;
    expect(await message(await send(`${path}/${autism.id}`, "PUT", { name: "epilepsy" }))).toBe("This diagnosis is already on the record");
  });

  it("CLIENT-09 shows a consultant their own clients' diagnoses to read, and nothing to Billing or the crisis line", async () => {
    const consultant = await person("Dee Consultant", "consultant");
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.client_team (client_id, staff_id, role, started_on) values (${clientId}, ${consultant}, 'consultant', current_date)`),
    );
    expect((await json<ClientDiagnoses>(send(path, "GET", undefined, consultant))).items.length).toBeGreaterThan(0);
    expect((await send(path, "POST", { name: "Asthma" }, consultant)).status).toBe(403);
    expect((await send(`/clients/${otherClient}/diagnoses`, "GET", undefined, consultant)).status).toBe(404);
    expect((await send(`/clients/${otherClient}/diagnoses`, "POST", { name: "Asthma" }, bcba)).status).toBe(404);
    for (const role of ["billing", "crisis"]) expect((await send(path, "GET", undefined, await person(`Dee ${role}`, role))).status, role).toBe(403);
  });

  it("TEN-02 CLIENT-09 keeps another agency out", async () => {
    expect((await send(path, "GET", undefined, undefined, "app.tk.localhost")).status).toBe(404);
  });

  it("REF-06 CLIENT-09 carries an accepted referral's diagnosis to the record, once", async () => {
    const refer = async (service: string) => {
      const [now] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ day: string; time: string }>(sql`select current_date::text as day, to_char(now(), 'HH24:MI') as time`));
      return json<ReferralDetail>(
        send("/referrals", "POST", {
          source: "email", receivedAt: now, regionalCenterId: centerId, coordinatorName: "Fixture Coordinator", coordinatorEmail: "coordinator@rc.example.test",
          coordinatorPhone: "(559) 555-0100", firstName: "Rena", lastName: "Referral", dob: "2012-01-01", uci: "7700909", language: "en", service, reason: "Fixture reason", diagnosis: "Cerebral palsy",
        }),
      );
    };
    const first = await json<ReferralDetail>(send(`/referrals/${(await refer("crisis")).id}/accept`, "POST", { services: ["crisis"], bcbaId: null, note: "" }));
    const second = await json<ReferralDetail>(send(`/referrals/${(await refer("fbs")).id}/accept`, "POST", { services: ["fbs"], bcbaId: null, note: "" }));
    expect(second.clientId).toBe(first.clientId);
    expect((await json<ClientDiagnoses>(send(`/clients/${first.clientId}/diagnoses`))).items.map((d) => d.name)).toEqual(["Cerebral palsy"]);
  });

  it("PLAT-03 CLIENT-09 records every read and change without the diagnosis", async () => {
    const rows = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ action: string; row: string }>(sql`select action, e::text as row from app.audit_events e where entity = 'diagnosis'`));
    expect(new Set(rows.map((r) => r.action))).toEqual(new Set(["view", "create", "update"]));
    expect(rows.filter((r) => /autism|epilepsy|palsy|F84\.0/i.test(r.row))).toEqual([]);
  });
});
