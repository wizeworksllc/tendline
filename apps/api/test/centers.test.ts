// PLAT-07 (D-114): Regional Centers for the office: what each still needs, one
// center on its own page, and fixing a service. Synthetic data only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { enterInvoice, importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { CenterAuthorizations, CenterInvoices, CenterPage, CenterWork, CenterWorkList, ClientDetail, RegionalCenter, RegionalCenterDetail, StaffDetail, VendorService } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
let tenantId: string;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init: { method?: string; body?: object; staff?: string | undefined; as?: string } = {}) =>
  app().request(`http://x/api/v1${path}`, {
    method: init.method ?? "GET",
    headers: { host: init.as ?? host, "content-type": "application/json", ...(init.staff ? { "x-tendline-dev-staff": init.staff } : {}) },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
const json = async <T>(res: Response | Promise<Response>) => (await (await res).json()) as T;
const refusal = async (res: Response) => ({ status: res.status, message: (await json<{ error: { message: string } }>(res)).error.message });
const inDays = (n: number, from = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" })) => {
  const d = new Date(`${from}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** A day of last month: it has ended, so it can be invoiced. */
const lastMonth = () => inDays(-1, `${inDays(0).slice(0, 7)}-01`).slice(0, 7);

const SERVICE = { name: "Focus Based Services", kind: "fbs", vendorNumber: "LK4410", serviceCode: "615", subCode: "01", unit: "hour", rateCents: 9740 } as const;
let center: string;
let client: string;
let consultant: string;
let billing: string;

const row = async (id: string, staff?: string): Promise<CenterWork> => (await json<CenterWorkList>(call("/centers", { staff }))).items.find((c) => c.id === id)!;
const page = (id: string, staff?: string) => json<CenterPage>(call(`/centers/${id}`, { staff }));
const patch = (id: string, body: object) => call(`/settings/vendor-services/${id}`, { method: "PATCH", body });
const serviceOf = async (id: string): Promise<VendorService> => (await page(center)).services.find((s) => s.id === id)!;
const addService = async (body: object) => {
  const before = new Set((await page(center)).services.map((s) => s.id));
  const res = await json<RegionalCenterDetail>(call(`/settings/regional-centers/${center}/services`, { method: "POST", body }));
  return res.services.find((s) => !before.has(s.id))!;
};
const authorize = async (vendorServiceId: string, number: string, startDate: string, endDate: string) =>
  (await json<ClientDetail>(call(`/clients/${client}/authorizations`, { method: "POST", body: { vendorServiceId, number, startDate, endDate, unitsAuthorized: 40 } }))).authorizations.find((a) => a.number === number)!;
const visit = (authorizationId: string, day: string, status: string, who = client) =>
  withTenant(t.app.db, { tenantId }, (tx) =>
    tx.execute(sql`insert into app.visits (client_id, staff_id, authorization_id, scheduled_start, scheduled_end, check_in_at, check_out_at, check_in_method, verification, units, status)
      values (${who}, ${consultant}, ${authorizationId}, (${day}::date + time '10:00')::timestamp::timestamptz, (${day}::date + time '12:00')::timestamp::timestamptz,
        (${day}::date + time '10:00')::timestamp::timestamptz, (${day}::date + time '12:00')::timestamp::timestamptz, 'qr', 'verified', 2, ${status})`),
  );

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  const staff = async (name: string, role: string) =>
    (await json<StaffDetail>(call("/staff", { method: "POST", body: { name, email: `${name.split(" ")[0]!.toLowerCase()}@demo.example.test`, roles: [role], title: name } }))).id;
  consultant = await staff("Cora Fixture", "consultant");
  billing = await staff("Bill Fixture", "billing");
});
afterAll(async () => {
  await t?.drop();
});

describe("Regional Centers for the office (PLAT-07, D-114)", () => {
  it("PLAT-07 adds a center with the first service it pays for, all or nothing", async () => {
    const body = { name: "Lakeside Regional Center (fictional)", shortName: "LRC", counties: ["Merced", "Stanislaus"], invoiceMethod: "ebilling" };
    const names = async () => (await json<CenterWorkList>(call("/centers"))).items.map((c) => c.name);
    const bad = await call("/settings/regional-centers", { method: "POST", body: { ...body, service: { ...SERVICE, vendorNumber: "", effectiveFrom: inDays(-400) } } });
    expect(bad.status).toBe(400);
    expect(await names()).not.toContain(body.name);

    const made = await json<RegionalCenter>(call("/settings/regional-centers", { method: "POST", body: { ...body, service: { ...SERVICE, effectiveFrom: inDays(-400) } } }));
    center = made.id;
    const one = await page(center);
    expect(one).toMatchObject({ shortName: "LRC", counties: ["Merced", "Stanislaus"], serviceCount: 1, gaps: [], ending: [], coordinators: [] });
    expect(one.services[0]).toMatchObject({ vendorNumber: "LK4410", subCode: "01", currentRate: { rateCents: 9740 }, invoiced: false, authorized: false, openFor: 0 });
    // This month so far, then the two before it, newest first.
    expect(one.months.map((m) => m.month)).toEqual([inDays(0).slice(0, 7), lastMonth(), inDays(-1, `${lastMonth()}-01`).slice(0, 7)]);

    // Without a service, the center alone.
    const alone = await json<RegionalCenter>(call("/settings/regional-centers", { method: "POST", body: { name: "Bare Regional Center (fictional)" } }));
    expect((await row(alone.id)).serviceCount).toBe(0);
    client = (
      await json<ClientDetail>(
        call("/clients", { method: "POST", body: { firstName: "Lia", lastName: "Fixture", dob: "2014-02-03", regionalCenterId: center, services: ["fbs"], coordinatorName: "Rosa Fixture", coordinatorEmail: "rosa@lake.example.org" } }),
      )
    ).id;
  });

  it("PLAT-07 fixes a service's codes, and adds a new rate in the same save", async () => {
    const svc = await addService({ ...SERVICE, name: "Parent trainng", kind: "training", vendorNumber: "LK4411", serviceCode: "084", subCode: null, effectiveFrom: inDays(-300) });
    const saved = await json<RegionalCenterDetail>(patch(svc.id, { name: "Parent training", serviceCode: "048", unit: "15min", rateCents: 9900, effectiveFrom: inDays(30) }));
    expect(saved.services.find((s) => s.id === svc.id)).toMatchObject({
      name: "Parent training",
      serviceCode: "048",
      vendorNumber: "LK4411",
      unit: "15min",
      currentRate: { rateCents: 9740 },
      nextRate: { rateCents: 9900, effectiveFrom: inDays(30) },
    });
    // One bad part, and nothing of it is saved.
    const sameDay = await refusal(await patch(svc.id, { name: "Changed", rateCents: 100, effectiveFrom: inDays(30) }));
    expect(sameDay).toMatchObject({ status: 400, message: expect.stringMatching(/already has a rate that starts on that date/) });
    expect((await serviceOf(svc.id)).name).toBe("Parent training");
    expect((await patch(svc.id, { rateCents: 100 })).status).toBe(400);
    expect((await patch(svc.id, { unit: "week" })).status).toBe(400);
    // The codes of another service of this center.
    const taken = await refusal(await patch(svc.id, { vendorNumber: "LK4410", serviceCode: "615", subCode: "01" }));
    expect(taken.message).toMatch(/already has a service with that vendor number/);
  });

  it("PLAT-07 ends a service nobody has an open authorization for, keeps it out of new ones, and brings it back", async () => {
    const svc = (await page(center)).services.find((s) => s.name === "Parent training")!;
    expect((await patch(svc.id, { active: false })).status).toBe(200);
    expect(await serviceOf(svc.id)).toMatchObject({ active: false });
    const body = { vendorServiceId: svc.id, number: "44100001", startDate: inDays(-5), endDate: inDays(10), unitsAuthorized: 8 };
    expect((await refusal(await call(`/clients/${client}/authorizations`, { method: "POST", body }))).message).toMatch(/service was ended/);
    expect((await patch(svc.id, { active: true })).status).toBe(200);
    expect((await call(`/clients/${client}/authorizations`, { method: "POST", body })).status).toBe(201);
    const open = await refusal(await patch(svc.id, { active: false }));
    expect(open).toMatchObject({ status: 400, message: expect.stringMatching(/1 individual still has an open authorization for this service/) });
    // Its units are counted in 15 minutes from now on.
    expect(await serviceOf(svc.id)).toMatchObject({ authorized: true, openFor: 1, invoiced: false });
    expect((await refusal(await patch(svc.id, { unit: "hour" }))).message).toMatch(/counts its units this way/);
  });

  it("AUTH-04 PLAT-07 lists whose authorizations end soon, until the next one is on file", async () => {
    const one = await page(center);
    expect(one.ending).toMatchObject([
      { client: { firstName: "Lia" }, service: { name: "Parent training", unit: "15min" }, endDate: inDays(10), unitsLeft: 8, asked: false, coordinator: "Rosa Fixture" },
    ]);
    expect((await row(center)).ending).toBe(1);
    expect(one.coordinators).toEqual([{ name: "Rosa Fixture", email: "rosa@lake.example.org", phone: null, clients: 1 }]);
    expect(one.clientsWithOpenAuthorizations).toBe(1);
    const svc = one.services.find((s) => s.name === "Parent training")!;
    await authorize(svc.id, "44100002", inDays(11), inDays(200));
    expect((await page(center)).ending).toEqual([]);
    expect((await row(center)).ending).toBe(0);
  });

  it("BILL-03 PLAT-07 says which service has no rate for finished visits, and since when", async () => {
    const day = `${lastMonth()}-10`;
    // Its first rate starts after the visits took place.
    const svc = await addService({ ...SERVICE, name: "Crisis support", kind: "crisis", vendorNumber: "LK4412", serviceCode: "620", subCode: null, effectiveFrom: inDays(40) });
    const auth = await authorize(svc.id, "44100003", `${lastMonth()}-01`, inDays(100));
    await visit(auth.id, day, "approved");
    await visit(auth.id, inDays(2, day), "approved");
    // Not approved yet: it waits for the review, not for a rate.
    await visit(auth.id, inDays(4, day), "submitted");
    const gap = { service: { id: svc.id, name: "Crisis support" }, needs: "rate", rated: true, visits: 2, since: day };
    expect((await page(center)).gaps).toEqual([gap]);
    expect((await row(center)).gaps).toEqual([gap]);

    expect((await patch(svc.id, { rateCents: 2875, effectiveFrom: `${lastMonth()}-01` })).status).toBe(200);
    const after = await row(center);
    expect(after.gaps).toEqual([]);
    expect(after.last).toMatchObject({ state: "ready", amountCents: 4 * 2875 });
    // A service with no rate at all is a gap before any visit.
    const next = await addService({ ...SERVICE, name: "Consulting", kind: "consulting", vendorNumber: "LK4413", effectiveFrom: inDays(50) });
    const removed = await call(`/settings/vendor-services/${next.id}/rates/${next.nextRate!.id}`, { method: "DELETE" });
    expect(removed.status).toBe(200);
    expect((await row(center)).gaps).toMatchObject([{ needs: "rate", rated: false, visits: 0, since: null }]);
    await patch(next.id, { active: false });
    expect((await row(center)).gaps).toEqual([]);
  });

  it("BILL-01 lists the worksheet in the center's own order, and won't call a layout checked that it can't make", async () => {
    const set = (body: object) => call(`/settings/regional-centers/${center}`, { method: "PATCH", body });
    const other = (await json<ClientDetail>(call("/clients", { method: "POST", body: { firstName: "Abe", lastName: "Aardfixture", dob: "2013-02-03", regionalCenterId: center, services: ["fbs"] } }))).id;
    const svc = await addService({ ...SERVICE, name: "Late alphabet", vendorNumber: "LK4419", serviceCode: "999", subCode: null, effectiveFrom: inDays(-400) });
    const auth = (await json<ClientDetail>(call(`/clients/${other}/authorizations`, { method: "POST", body: { vendorServiceId: svc.id, number: "44100009", startDate: `${lastMonth()}-01`, endDate: inDays(100), unitsAuthorized: 40 } }))).authorizations[0]!;
    await visit(auth.id, `${lastMonth()}-12`, "approved", other);
    const order = async () => (await json<{ lines: { service: { serviceCode: string } }[] }>(call(`/billing/${center}?month=${lastMonth()}`))).lines.map((l) => l.service.serviceCode);
    expect((await order())[0]).toBe("999");
    expect((await set({ worksheetGrouping: "service", layoutCheckedOn: inDays(0) })).status).toBe(200);
    expect((await order()).at(-1)).toBe("999");
    for (const body of [{ worksheetGrouping: "client" }, { worksheetGrouping: "service", unitRounding: "per_month" }]) {
      expect((await refusal(await set({ ...body, layoutCheckedOn: inDays(0) }))).message).toMatch(/can't be laid out that way yet/);
    }
    // The refused change left nothing behind.
    expect(await page(center)).toMatchObject({ worksheetGrouping: "service", unitRounding: "per_visit", layoutCheckedOn: inDays(0) });
  });

  it("BILL-02 PLAT-07 keeps the codes a month was invoiced with, in the database too", async () => {
    const svc = (await page(center)).services.find((s) => s.name === "Crisis support")!;
    await withTenant(t.app.db, { tenantId }, (tx) => enterInvoice(tx, center, lastMonth(), inDays(0), null));
    expect(await serviceOf(svc.id)).toMatchObject({ invoiced: true });
    expect((await refusal(await patch(svc.id, { serviceCode: "621" }))).message).toMatch(/A month was invoiced with/);
    // The name is not on the invoice's codes, and the same codes sent again change nothing.
    expect((await patch(svc.id, { name: "Crisis visits", serviceCode: "620", vendorNumber: "LK4412", subCode: null, unit: "hour" })).status).toBe(200);
    const direct = (set: ReturnType<typeof sql>) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.vendor_services set ${set} where id = ${svc.id}`));
    await expect(direct(sql`service_code = '621'`)).rejects.toThrow();
    await expect(direct(sql`unit = 'day'`)).rejects.toThrow();
    const [, last] = (await page(center)).months;
    expect(last).toMatchObject({ month: lastMonth(), state: "entered", invoice: { amountCents: 4 * 2875 + 2 * 9740 } });
  });

  it("AUTH-04 BILL-05 D-161 lists every authorization of the center's individuals, and its months since the first visit", async () => {
    const one = await page(center);
    const list = await json<CenterAuthorizations>(call(`/centers/${center}/authorizations`, { staff: billing }));
    expect(list.items.map((a) => a.number).sort()).toEqual(["44100001", "44100002", "44100003", "44100009"]);
    expect(one.counts.authorizations).toBe(4);
    // What ends first is on top. It is not "ending": the next one is on file.
    expect(list.items[0]).toMatchObject({ number: "44100001", client: { id: client, firstName: "Lia" }, service: { name: "Parent training", unit: "15min" }, open: true, ending: false });
    const months = (await json<CenterInvoices>(call(`/centers/${center}/invoices`, { staff: billing }))).months;
    expect(months).toHaveLength(one.counts.invoices);
    expect(months.slice(0, 3)).toEqual(one.months);
    expect(months[1]).toMatchObject({ month: lastMonth(), state: "entered" });

    for (const tab of ["authorizations", "invoices"]) {
      expect((await call(`/centers/${center}/${tab}`, { staff: consultant })).status).toBe(403);
      expect((await call(`/centers/${center}/${tab}`, { as: "app.tk.localhost" })).status).toBe(404);
      expect((await call(`/centers/not-an-id/${tab}`)).status).toBe(404);
    }
  });

  it("PLAT-01 leaves assigned staff and visits out for Billing, and is closed to consultants", async () => {
    await call("/place-assignments", { method: "POST", body: { kind: "center", placeId: center, staffId: consultant } });
    expect((await row(center)).assigned).toEqual(["Cora Fixture"]);
    expect((await page(center)).seen).toEqual(expect.any(Number));
    expect((await row(center, billing)).assigned).toBeNull();
    expect((await page(center, billing)).seen).toBeNull();
    for (const path of ["/centers", `/centers/${center}`]) expect((await call(path, { staff: consultant })).status).toBe(403);
    expect((await call(`/settings/vendor-services/${(await page(center)).services[0]!.id}`, { method: "PATCH", staff: billing, body: { name: "Not allowed" } })).status).toBe(403);
  });

  it("TEN-02 PLAT-07 shows and changes nothing of another agency's", async () => {
    const other = "app.tk.localhost";
    const svc = (await page(center)).services[0]!;
    expect((await call(`/centers/${center}`, { as: other })).status).toBe(404);
    expect((await call("/centers/not-an-id")).status).toBe(404);
    expect((await call(`/settings/vendor-services/${svc.id}`, { method: "PATCH", as: other, body: { name: "Taken over" } })).status).toBe(404);
    expect((await json<CenterWorkList>(call("/centers", { as: other }))).items.map((c) => c.id)).not.toContain(center);
  });
});
