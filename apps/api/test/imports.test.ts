// PLAT-13 (D-73): importing clients, contacts, staff, authorizations and customers from a
// CSV: every row checked and shown first, all rows saved or none, nothing kept.
// D-176: the file's own columns, matched to Tendline's. Synthetic, made-up rows only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { auditEvents, importMatches, importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, failureOf, type TestDatabase } from "@tendline/db/testing";
import { memoryStorage } from "@tendline/adapter-storage";
import { IMPORT_ALIASES, IMPORT_COLUMNS, IMPORT_KINDS, importKey, suggestImportMatches } from "@tendline/contracts";
import type { AuditLog, ClientContacts, CustomerDetail, CustomerList, ImportColumns, ImportMap, ImportPreview, ImportResult, RegionalCenterDetail, RegionalCenterSummary, StaffDetail, StaffList } from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { parseCsv } from "../src/imports.ts";

let t: TestDatabase;
const storage = memoryStorage();
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, storage });
const call = (path: string, init?: RequestInit) => app().request(`http://x/api/v1${path}`, { ...init, headers: { host, ...init?.headers } });
const json = (path: string, method: string, body: object) => call(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const asStaff = (id: string) => ({ "x-tendline-dev-staff": id });
const send = (path: string, csv: string, headers: Record<string, string> = {}, map?: ImportMap | string) => {
  const form = new FormData();
  form.set("file", new File([csv], "import.csv", { type: "text/csv" }));
  if (map !== undefined) form.set("map", typeof map === "string" ? map : JSON.stringify(map));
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
    const again = (await (await send("/settings/import/clients/preview", good, asStaff(owner))).json()) as ImportPreview;
    expect(again.rows[0]!.problems).toContain("An individual with UCI 9100001 is already in Tendline");

    const log = (await (await call(`/settings/audit?staff=${owner}&size=100`, { headers: asStaff(owner) })).json()) as AuditLog;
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
    expect(preview.rows[1]!.problems).toEqual(["No individual with UCI 9999999. Import the individuals first"]);
    const ok = await send("/settings/import/contacts", csv.split("\n").slice(0, 2).join("\n"), asStaff(owner));
    expect(ok.status).toBe(201);
    // The contact went on the client the import added, found through its audit entry.
    const log = (await (await call(`/settings/audit?staff=${owner}&size=100`, { headers: asStaff(owner) })).json()) as AuditLog;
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
    expect(again.rows[0]!.problems).toEqual(["Authorization FX-2026-1 is already on this individual"]);
  });

  it("PLAT-13 BILL-07 adds customers with their first rates, and bills the place of the same name to its customer (D-110)", async () => {
    await json("/settings/facilities", "POST", { name: "Willow Day Program", type: "day_program", addressLine: "9 Fixture Way", city: "Selma", zip: "93662", phone: "(559) 555-0193" });
    const header = "customer_name,contact,invoice_email,days_to_pay,consulting_rate,consulting_billed_by,training_rate,training_billed_by";
    const good = [header, 'willow day program,Ana Prado,ap@willow.example.test,15,"$1,095.50",,,', "Fixture Training Agency,,,,,,120,hour"];
    const bad = [...good, "Fixture Training Agency,,not-an-email,,ninety,,,", "Third Fixture,,,soon,,,90,week"].join("\n");
    const preview = (await (await send("/settings/import/customers/preview", bad, asStaff(owner))).json()) as ImportPreview;
    expect(preview.rows.map((r) => r.problems)).toEqual([
      [],
      [],
      ["Customer fixture training agency is on line 3 too", '"consulting_rate" must be dollars, for example 95.00', "Invoice email is not an email address"],
      [expect.stringMatching(/^Billed by/)],
    ]);
    const saved = await send("/settings/import/customers", good.join("\n"), asStaff(owner));
    expect((await saved.json()) as ImportResult).toEqual({ kind: "customers", added: 2, updated: 0 });

    const { customers, places } = (await (await call("/private-pay/customers")).json()) as CustomerList;
    expect(places.map((p) => p.name)).not.toContain("Willow Day Program");
    const willow = (await (await call(`/private-pay/customers/${customers.find((c) => c.name === "willow day program")!.id}`)).json()) as CustomerDetail;
    expect(willow).toMatchObject({ contactName: "Ana Prado", termsDays: 15, phone: "(559) 555-0193", addressLine: "9 Fixture Way", city: "Selma", zip: "93662" });
    expect(willow.rates.map((r) => [r.service, r.unit, r.rateCents])).toEqual([["consulting", "hour", 109550]]);
    expect(willow.places.map((p) => p.name)).toEqual(["Willow Day Program"]);
    const agency = customers.find((c) => c.name === "Fixture Training Agency")!;
    expect([agency.termsDays, agency.rates.map((r) => [r.service, r.unit, r.rateCents])]).toEqual([30, [["training", "hour", 12000]]]);

    const again = (await (await send("/settings/import/customers/preview", good.join("\n"), asStaff(owner))).json()) as ImportPreview;
    expect(again.rows[0]!.problems).toEqual(["willow day program is already a customer in Tendline"]);
    expect((await send("/settings/import/customers/preview", good.join("\n"), asStaff(consultant))).status).toBe(403);
  });
});

describe("Tendline's match for a file's own columns (PLAT-13, D-176)", () => {
  it("PLAT-13 D-176 matches the template's name, then the same letters, then another name, one file column to each Tendline column", () => {
    expect(suggestImportMatches("clients", ["first_name", "Last Name", "DOB", "UCI #", "Shoe size", "FIRST"])).toEqual([
      { column: "first_name", how: "template" },
      { column: "last_name", how: "similar" },
      { column: "date_of_birth", how: "alias" },
      { column: "uci", how: "similar" },
      { column: null, how: null },
      // first_name went to the stronger match.
      { column: null, how: null },
    ]);
    // A UCI on a contact is the individual's.
    expect(suggestImportMatches("contacts", ["UCI #"])).toEqual([{ column: "client_uci", how: "alias" }]);
  });

  it("PLAT-13 D-176 the last import's choice comes first, Do not import too, and a choice of a column the kind does not take is dropped", () => {
    const remembered: ImportMap = { Kid: "first_name", first_name: null, Extra: "payroll_id" as never };
    expect(suggestImportMatches("clients", ["first_name", "Kid", "Extra"], remembered)).toEqual([
      { column: null, how: "remembered" },
      { column: "first_name", how: "remembered" },
      { column: null, how: null },
    ]);
  });

  it("PLAT-13 D-176 within one kind, another name never stands for two columns, or for a column of its own", () => {
    for (const kind of IMPORT_KINDS) {
      const owner = new Map<string, string>();
      for (const col of IMPORT_COLUMNS[kind]) owner.set(importKey(col), col);
      for (const col of IMPORT_COLUMNS[kind]) {
        for (const alias of IMPORT_ALIASES[col as keyof typeof IMPORT_ALIASES] ?? []) {
          const key = importKey(alias);
          const had = owner.get(key);
          expect(had === undefined || had === col, `${kind}: "${alias}" for ${col} and ${had}`).toBe(true);
          owner.set(key, col);
        }
      }
    }
  });
});

describe("CSV import with the file's own columns (PLAT-13, D-176)", () => {
  const file = () => {
    const rc = center.shortName ?? center.name;
    return ["First,Last,DOB,UCI #,RC,Service,Shoe size", `Lupe,Matchfixture,2015-03-04,9100101,${rc},fbs,7`, `Teo,Matchfixture,2016-05-06,9100102,${rc},fbs,9`].join("\n");
  };
  const map: ImportMap = { First: "first_name", Last: "last_name", DOB: "date_of_birth", "UCI #": "uci", RC: "regional_center", Service: "services", "Shoe size": null };

  it("PLAT-13 D-176 reads the file's columns with their first values and Tendline's match, and saves nothing", async () => {
    const got = (await (await send("/settings/import/clients/columns", file(), asStaff(owner))).json()) as ImportColumns;
    expect(got.fileProblems).toEqual([]);
    expect(got.rows).toBe(2);
    expect(got.headers.map((h) => [h.header, h.column, h.how])).toEqual([
      ["First", "first_name", "alias"],
      ["Last", "last_name", "alias"],
      ["DOB", "date_of_birth", "alias"],
      ["UCI #", "uci", "similar"],
      ["RC", "regional_center", "alias"],
      ["Service", "services", "alias"],
      ["Shoe size", null, null],
    ]);
    expect(got.headers[0]!.samples).toEqual(["Lupe", "Teo"]);
    const twice = (await (await send("/settings/import/clients/columns", "Name,name,Name\nA,B,C\n", asStaff(owner))).json()) as ImportColumns;
    expect(twice.fileProblems).toEqual(['Column "Name" is in the file twice. Give each column its own name']);
    expect((await send("/settings/import/clients/columns", file(), asStaff(consultant))).status).toBe(403);
  });

  it("PLAT-13 D-176 refuses a required column with nothing in it, two columns into one, and a column with no match", async () => {
    const preview = async (m: ImportMap) => ((await (await send("/settings/import/clients/preview", file(), asStaff(owner), m)).json()) as ImportPreview).fileProblems;
    expect(await preview({ ...map, DOB: null })).toEqual(['Nothing goes into "date_of_birth", which every row needs']);
    expect(await preview({ ...map, Last: "first_name" })).toEqual(['Two columns go into "first_name". Choose one', 'Nothing goes into "last_name", which every row needs']);
    expect(await preview(Object.fromEntries(Object.entries(map).filter(([h]) => h !== "Shoe size")))).toEqual(['Column "Shoe size" has no match. Choose where it goes, or Do not import']);
    expect((await send("/settings/import/clients/preview", file(), asStaff(owner), "{not json")).status).toBe(400);
    expect((await send("/settings/import/clients/preview", file(), asStaff(owner), '["first_name"]')).status).toBe(400);
    // Without matches the file must use the template's names, as before.
    expect(((await (await send("/settings/import/clients/preview", file(), asStaff(owner))).json()) as ImportPreview).fileProblems[0]).toBe(
      'Column "first" is not one Tendline takes for clients. Use the template\'s column names',
    );
  });

  it("PLAT-13 D-176 imports by the matches, checks them again on save, keeps them for the next file, and never puts a value in the audit log", async () => {
    const preview = (await (await send("/settings/import/clients/preview", file(), asStaff(owner), map)).json()) as ImportPreview;
    expect([preview.fileProblems, preview.withProblems, preview.rows.length]).toEqual([[], 0, 2]);
    expect(preview.rows[0]!.cells.slice(0, 5)).toEqual(["Lupe", "Matchfixture", "", "2015-03-04", "9100101"]);
    // What was previewed is not trusted: a bad match sent on save saves nothing.
    expect((await send("/settings/import/clients", file(), asStaff(owner), { ...map, DOB: null })).status).toBe(400);
    const saved = await send("/settings/import/clients", file(), asStaff(owner), map);
    expect(saved.status).toBe(201);
    expect((await saved.json()) as ImportResult).toEqual({ kind: "clients", added: 2, updated: 0 });

    const next = (await (await send("/settings/import/clients/columns", file(), asStaff(owner))).json()) as ImportColumns;
    expect(next.headers.map((h) => [h.header, h.column, h.how])).toEqual(Object.entries(map).map(([h, col]) => [h, col, "remembered"]));

    // The rows as kept, not as the audit page shows them.
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const rows = await withTenant(t.app.db, { tenantId }, (tx) => tx.select({ entity: auditEvents.entity, detail: auditEvents.detail }).from(auditEvents));
    expect(rows.find((e) => e.entity === "import" && e.detail.matches)?.detail).toMatchObject({ kind: "clients", count: 2, added: 2, matches: map });
    const all = JSON.stringify(rows.map((e) => e.detail));
    for (const value of ["Lupe", "Teo", "Matchfixture", "9100101", "2015-03-04"]) expect(all).not.toContain(value);
  });

  it("TEN-01 PLAT-13 D-176 one agency's matches are never another's", async () => {
    const tkCall = await app().request("http://x/api/v1/settings/import/clients/columns", {
      method: "POST",
      body: (() => {
        const form = new FormData();
        form.set("file", new File([file()], "import.csv", { type: "text/csv" }));
        return form;
      })(),
      headers: { host: "app.tk.localhost" },
    });
    expect(tkCall.status).toBe(200);
    expect(((await tkCall.json()) as ImportColumns).headers.map((h) => h.how)).not.toContain("remembered");

    const demo = (await resolveTenant(t.app.db, host))!.tenantId;
    const tk = (await resolveTenant(t.app.db, "app.tk.localhost"))!.tenantId;
    expect((await withTenant(t.app.db, { tenantId: demo }, (tx) => tx.select().from(importMatches))).map((m) => m.kind)).toEqual(["clients"]);
    expect(await withTenant(t.app.db, { tenantId: tk }, (tx) => tx.select().from(importMatches))).toEqual([]);
    expect(await t.app.db.select().from(importMatches)).toEqual([]);
    expect(await failureOf(withTenant(t.app.db, { tenantId: tk }, (tx) => tx.insert(importMatches).values({ tenantId: demo, kind: "staff", matches: {} })))).toMatch(/row-level security/);
  });
});
