// PLAT-13 (D-73): importing clients, contacts, staff and authorizations from a
// CSV: every row checked and shown first, all rows saved or none, nothing kept.
// Synthetic, made-up rows only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { importTenants } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryStorage } from "@tendline/adapter-storage";
import type { AuditLog, ClientContacts, ImportPreview, ImportResult, RegionalCenterDetail, RegionalCenterSummary, StaffDetail, StaffList } from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { parseCsv } from "../src/imports.ts";

let t: TestDatabase;
const storage = memoryStorage();
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, storage });
const call = (path: string, init?: RequestInit) => app().request(`http://x/api/v1${path}`, { ...init, headers: { host, ...init?.headers } });
const json = (path: string, method: string, body: object) => call(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const asStaff = (id: string) => ({ "x-tendline-dev-staff": id });
const send = (path: string, csv: string, headers: Record<string, string> = {}) => {
  const form = new FormData();
  form.set("file", new File([csv], "import.csv", { type: "text/csv" }));
  return call(path, { method: "POST", body: form, headers });
};

let owner: string;
let consultant: string;
let center: RegionalCenterDetail;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  const person = async (name: string, roles: string[]) =>
    ((await (await json("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: roles[0] })).json()) as StaffDetail).id;
  owner = await person("Owner Importfixture", ["owner"]);
  consultant = await person("Cass Importfixture", ["consultant"]);
  const first = ((await (await call("/settings/regional-centers")).json()) as { items: RegionalCenterSummary[] }).items[0]!;
  center = (await (await call(`/settings/regional-centers/${first.id}`)).json()) as RegionalCenterDetail;
});
afterAll(async () => {
  await t?.drop();
});

describe("CSV import (PLAT-13)", () => {
  it("PLAT-13 reads quoted cells, commas and line breaks in a CSV", () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, y","say ""hi""\nthere"\n\n')).toEqual([["a", "b"], ["x, y", 'say "hi"\nthere']]);
  });

  it("PLAT-13 shows every client row with its problems, saves none while one is wrong, then saves them all", async () => {
    const rc = center.shortName ?? center.name;
    const bad = [
      "First Name,last_name,date_of_birth,uci,regional_center,services,language",
      `Ima,Fixture,2014-02-03,9100001,${rc},fbs,es`,
      `Otto,Fixture,2030-01-01,9100002,${rc},fbs;crisis,en`,
      `Ana,Fixture,2012-07-07,9100001,Nowhere RC,fbs,en`,
    ].join("\n");
    const preview = (await (await send("/settings/import/clients/preview", bad, asStaff(owner))).json()) as ImportPreview;
    expect(preview.fileProblems).toEqual([]);
    expect(preview.rows.map((r) => [r.line, r.problems.length > 0])).toEqual([[2, false], [3, true], [4, true]]);
    expect(preview.rows[1]!.problems).toContain("Date of birth can't be in the future");
    expect(preview.rows[2]!.problems.join(" ")).toMatch(/UCI 9100001 is on line 2 too.*No Regional Center named "Nowhere RC"/);
    expect(preview.withProblems).toBe(2);

    const refused = await send("/settings/import/clients", bad, asStaff(owner));
    expect(refused.status).toBe(400);
    const good = [bad.split("\n")[0], bad.split("\n")[1], `Otto,Fixture,2013-01-01,9100002,${rc},fbs;crisis,en`].join("\n");
    // Nothing of the refused file was saved, not even its good row.
    const before = (await (await send("/settings/import/clients/preview", good, asStaff(owner))).json()) as ImportPreview;
    expect(before.withProblems).toBe(0);
    const saved = await send("/settings/import/clients", good, asStaff(owner));
    expect(saved.status).toBe(201);
    expect((await saved.json()) as ImportResult).toEqual({ kind: "clients", added: 2, updated: 0 });
    // Importing the same file again finds them already there.
    const again = (await (await send("/settings/import/clients/preview", good, asStaff(owner))).json()) as ImportPreview;
    expect(again.rows[0]!.problems).toContain("A client with UCI 9100001 is already in Tendline");

    const log = (await (await call(`/settings/audit?staff=${owner}`, { headers: asStaff(owner) })).json()) as AuditLog;
    expect(log.items.find((e) => e.entity === "import")?.detail).toMatchObject({ kind: "clients", count: 2 });
  });

  it("PLAT-13 refuses a file with a column it does not know, or without a required one", async () => {
    const preview = (await (await send("/settings/import/contacts/preview", "client_uci,name,shoe_size\n9100001,Pat,9\n", asStaff(owner))).json()) as ImportPreview;
    expect(preview.fileProblems).toEqual([
      'Column "shoe_size" is not one Tendline takes for contacts. Use the template\'s column names',
      'The file has no "relationship" column, which every row needs',
      'The file has no "contact_by" column, which every row needs',
    ]);
    expect((await send("/settings/import/contacts/preview", "%PDF-1.4\u0000", asStaff(owner))).status).toBe(400);
  });

  it("PLAT-13 adds contacts to clients found by UCI", async () => {
    const csv = ["client_uci,name,relationship,phone,email,contact_by", "9100001,Rosa Fixture,parent,(559) 555-0171,,call;text", "9999999,Nobody Fixture,parent,(559) 555-0172,,call"].join("\n");
    const preview = (await (await send("/settings/import/contacts/preview", csv, asStaff(owner))).json()) as ImportPreview;
    expect(preview.rows[1]!.problems).toEqual(["No client with UCI 9999999. Import the clients first"]);
    const ok = await send("/settings/import/contacts", csv.split("\n").slice(0, 2).join("\n"), asStaff(owner));
    expect(ok.status).toBe(201);
    // The contact went on the client the import added, found through its audit entry.
    const log = (await (await call(`/settings/audit?staff=${owner}`, { headers: asStaff(owner) })).json()) as AuditLog;
    const clientId = log.items.find((e) => e.entity === "contact")!.client!.id;
    const contacts = (await (await call(`/clients/${clientId}/contacts`)).json()) as ClientContacts;
    expect(contacts.items.map((c) => c.name)).toContain("Rosa Fixture");
  });

  it("PLAT-13 matches staff by email and never changes their roles (D-73); only Owner and Operations import", async () => {
    const csv = [
      "name,email,job_title,roles,region",
      "Cass Importfixture,CASS.IMPORTFIXTURE@demo.example.test,Senior consultant,owner,South",
      "Neve Importfixture,neve.importfixture@demo.example.test,Consultant,consultant,North",
    ].join("\n");
    const preview = (await (await send("/settings/import/staff/preview", csv, asStaff(owner))).json()) as ImportPreview;
    expect(preview.rows.map((r) => [r.action, r.problems])).toEqual([["update", []], ["add", []]]);
    expect((await send("/settings/import/staff", csv, asStaff(owner))).status).toBe(201);
    const cass = (await (await call(`/staff/${consultant}`)).json()) as StaffDetail;
    expect([cass.title, cass.region, cass.roles]).toEqual(["Senior consultant", "South", ["consultant"]]);
    const list = (await (await call("/staff?q=Neve")).json()) as StaffList;
    expect(list.items.map((p) => p.roles)).toEqual([["consultant"]]);

    expect((await send("/settings/import/staff/preview", csv, asStaff(consultant))).status).toBe(403);
  });

  it("PLAT-13 adds authorizations for a service vendored with the client's Regional Center", async () => {
    const service = center.services.find((s) => s.active)!;
    const code = service.subCode ? `${service.serviceCode}-${service.subCode}` : service.serviceCode;
    const csv = ["client_uci,service_code,authorization_number,start_date,end_date,units", `9100001,${code},FX-2026-1,2026-01-01,2026-12-31,120`, `9100002,000,FX-2026-2,2026-01-01,2026-12-31,40`].join("\n");
    const preview = (await (await send("/settings/import/authorizations/preview", csv, asStaff(owner))).json()) as ImportPreview;
    expect(preview.rows[0]!.problems).toEqual([]);
    expect(preview.rows[1]!.problems[0]).toMatch(/No service with code 000/);
    expect((await send("/settings/import/authorizations", csv.split("\n").slice(0, 2).join("\n"), asStaff(owner))).status).toBe(201);
    const again = (await (await send("/settings/import/authorizations/preview", csv.split("\n").slice(0, 2).join("\n"), asStaff(owner))).json()) as ImportPreview;
    expect(again.rows[0]!.problems).toEqual(["Authorization FX-2026-1 is already on this client"]);
  });
});
