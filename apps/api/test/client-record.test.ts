// The client record's tabs: overview, coming visits, team, contacts and documents
// (CLIENT-01, CLIENT-05, CLIENT-07). Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryStorage } from "@tendline/adapter-storage";
import type { ClientContacts, ClientDetail, ClientDocuments, ClientOverview, ClientTeam, Impact, RegionalCenterSummary, StaffDetail, VisitRange, VisitSummary } from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { sniff } from "../src/documents.ts";
import { visitsCsv } from "../src/visits.ts";

let t: TestDatabase;
const storage = memoryStorage();
const host = "app.demo.localhost";
const tk = "app.tk.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, storage });
const call = (path: string, as: string, init?: RequestInit) => app().request(`http://x/api/v1${path}`, { ...init, headers: { host: as, ...init?.headers } });
const send = (path: string, method: string, body?: object, as = host) =>
  call(path, as, { method, headers: { "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
const get = async <T>(path: string, as = host) => (await call(path, as)).json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

const PDF = new TextEncoder().encode("%PDF-1.7\n1 0 obj << >> endobj\n%%EOF\n");
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const upload = (clientId: string, fields: Record<string, string>, file: { bytes: Uint8Array; name: string; type: string } | null, as = host) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  if (file) form.set("file", new File([file.bytes as Uint8Array<ArrayBuffer>], file.name, { type: file.type }));
  return call(`/clients/${clientId}/documents`, as, { method: "POST", body: form });
};

let clientId: string;
let consultant: string;
let tenantId: string;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  const centers = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items;
  const client = (await (await send("/clients", "POST", { firstName: "Rory", lastName: "Fixture", dob: "2012-05-01", regionalCenterId: centers[0]!.id, services: ["fbs"] })).json()) as ClientDetail;
  clientId = client.id;
  consultant = ((await (await send("/staff", "POST", { name: "Team Fixture", email: "team.fixture@demo.example.test", roles: ["consultant"], title: "Consultant" })).json()) as StaffDetail).id;
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
});
afterAll(async () => {
  await t?.drop();
});

const audits = (entity: string) =>
  withTenant(t.app.db, { tenantId }, (tx) =>
    tx.execute<{ action: string; detail: Record<string, unknown> }>(sql`select action, detail from app.audit_events where entity = ${entity} order by at, id`),
  );

describe("client overview and visits (CLIENT-01)", () => {
  it("CLIENT-01 answers the overview and the visits of a client with no visits yet", async () => {
    const overview = await get<ClientOverview>(`/clients/${clientId}/overview`);
    expect(overview.plans).toEqual([]);
    expect(overview.pace).toBeNull();
    // No final crisis plan yet, so the header has no "Open crisis plan".
    expect((await get<ClientDetail>(`/clients/${clientId}`)).crisisPlanId).toBeNull();
    const visits = await get<VisitRange>(`/visits/range?client=${clientId}`);
    expect(visits.total).toBe(0);
    expect(visits.counts).toEqual({ all: 0, attention: 0, upcoming: 0, done: 0, cancelled: 0 });
    // D-161: the client's old visits list is gone; the range answers for one client.
    expect((await call(`/clients/${clientId}/visits`, host)).status).toBe(404);
  });

  it("CLIENT-01 keeps another agency's client out of reach", async () => {
    expect((await call(`/clients/${clientId}/overview`, tk)).status).toBe(404);
    const theirs = await get<VisitRange>(`/visits/range?client=${clientId}`, tk);
    expect([theirs.total, theirs.items]).toEqual([0, []]);
  });

  it("VISIT-01 PLAT-01 one client's visits are audited on that client, and refused to a role that cannot read the schedule", async () => {
    expect((await call(`/visits/range?client=${clientId}&view=upcoming`, host)).status).toBe(200);
    const [seen] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from app.audit_events where entity = 'visit' and action = 'view' and client_id = ${clientId} and detail->>'view' = 'upcoming'`),
    );
    expect(seen!.n).toBe(1);
    const billing = ((await (await send("/staff", "POST", { name: "Billing Fixture", email: "billing.fixture@demo.example.test", roles: ["billing"], title: "Billing" })).json()) as StaffDetail).id;
    expect((await call(`/visits/range?client=${clientId}`, host, { headers: { "x-tendline-dev-staff": billing } })).status).toBe(403);
  });

  it("GOAL-01 the record counts the client's goals, for the Goals tab", async () => {
    const goals = async () => (await get<ClientDetail>(`/clients/${clientId}`)).counts.goals;
    expect(await goals()).toBe(0);
    const goal = { name: "Asks for a break", measure: "Asks with a card or a word", method: "trials", service: "fbs", target: 80, direction: "at_least", metAfter: 3 };
    expect((await send(`/clients/${clientId}/goals`, "POST", goal)).status).toBe(201);
    expect(await goals()).toBe(1);
  });
});

describe("client team (CLIENT-05)", () => {
  it("CLIENT-05 adds a consultant once per role, and taking them off keeps the row as history", async () => {
    const added = await send(`/clients/${clientId}/team`, "POST", { staffId: consultant, role: "consultant", note: "Weekday visits" });
    expect(added.status).toBe(201);
    const team = (await added.json()) as ClientTeam;
    const member = team.members.find((m) => m.staff.id === consultant)!;
    expect(member).toMatchObject({ role: "consultant", note: "Weekday visits", endedOn: null });

    const again = await send(`/clients/${clientId}/team`, "POST", { staffId: consultant, role: "consultant" });
    expect(again.status).toBe(400);
    expect(await message(again)).toMatch(/already on the team/);

    const noted = (await (await send(`/clients/${clientId}/team/${member.id}`, "PATCH", { note: "Mornings" })).json()) as ClientTeam;
    expect(noted.members.find((m) => m.id === member.id)!.note).toBe("Mornings");
    expect((await get<ClientTeam>(`/clients/${clientId}/team`)).members.map((m) => m.id)).toContain(member.id);
    const impact = await get<Impact>(`/clients/${clientId}/team/${member.id}/impact`);
    expect(impact.lines[0]!.result).toMatch(/leaves the team today/);

    const ended = (await (await send(`/clients/${clientId}/team/${member.id}/end`, "POST", {})).json()) as ClientTeam;
    expect(ended.members.find((m) => m.id === member.id)!.endedOn).not.toBeNull();
    // Back on the team in the same role is a new row.
    expect((await send(`/clients/${clientId}/team`, "POST", { staffId: consultant, role: "consultant" })).status).toBe(201);
  });

  it("CLIENT-05 audits team changes with roles, never names", async () => {
    const rows = await audits("team_member");
    expect(rows.map((r) => r.action)).toEqual(expect.arrayContaining(["create", "update"]));
    expect(JSON.stringify(rows)).not.toContain("Team Fixture");
  });

  it("CLIENT-05 does not show the team to another agency", async () => {
    expect((await call(`/clients/${clientId}/team`, tk)).status).toBe(404);
  });
});

describe("client contacts (CLIENT-01)", () => {
  it("CLIENT-01 lists those who speak for the client first, and a release is kept only for others", async () => {
    const school = { name: "Mesa School Office", relationship: "school", phone: "(559) 555-0101", contactBy: ["call"], releaseExpiresOn: "2027-06-30" };
    expect((await send(`/clients/${clientId}/contacts`, "POST", school)).status).toBe(201);
    const guardian = { name: "Pat Fixture", relationship: "guardian", phone: "(559) 555-0102", contactBy: ["text", "call"], releaseExpiresOn: "2027-06-30" };
    const list = (await (await send(`/clients/${clientId}/contacts`, "POST", guardian)).json()) as ClientContacts;
    expect(list.items.map((c) => c.relationship)).toEqual(["guardian", "school"]);
    expect(list.items[0]!.releaseExpiresOn).toBeNull();
    expect(list.items[1]!.releaseExpiresOn).toBe("2027-06-30");
  });

  it("CLIENT-01 shows a consultant only those who speak for the client or have a current release", async () => {
    const aunt = { name: "Lee Fixture", relationship: "family", detail: "Aunt", phone: "(559) 555-0103", contactBy: ["call"] };
    expect((await send(`/clients/${clientId}/contacts`, "POST", aunt)).status).toBe(201);
    const asConsultant = { headers: { "x-tendline-dev-staff": consultant } };
    const seen = (await (await call(`/clients/${clientId}/contacts`, host, asConsultant)).json()) as ClientContacts;
    expect(seen.items.map((c) => c.name).sort()).toEqual(["Mesa School Office", "Pat Fixture"]);
    const all = await get<ClientContacts>(`/clients/${clientId}/contacts`);
    const hidden = all.items.find((c) => c.name === "Lee Fixture")!;
    expect(hidden).toBeTruthy();
    // The removal preview names the contact, so it is for those who can remove them.
    expect((await call(`/clients/${clientId}/contacts/${hidden.id}/impact`, host, asConsultant)).status).toBe(403);
  });

  it("CLIENT-01 refuses a text with no phone number", async () => {
    const res = await send(`/clients/${clientId}/contacts`, "POST", { name: "No Phone", relationship: "family", email: "np@demo.example.test", contactBy: ["text"] });
    expect(res.status).toBe(400);
    expect(await message(res)).toBe("Texts and calls need a phone number");
  });

  it("CLIENT-01 warns before removing the last person who speaks for the client, then archives", async () => {
    const list = await get<ClientContacts>(`/clients/${clientId}/contacts`);
    const guardian = list.items.find((c) => c.relationship === "guardian")!;
    const impact = await get<Impact>(`/clients/${clientId}/contacts/${guardian.id}/impact`);
    expect(impact.lines.some((l) => l.tone === "resolve")).toBe(true);
    const after = (await (await send(`/clients/${clientId}/contacts/${guardian.id}/archive`, "POST", {})).json()) as ClientContacts;
    expect(after.items.map((c) => c.id)).not.toContain(guardian.id);
  });
});

describe("client documents (CLIENT-07)", () => {
  it("CLIENT-07 knows a file by its bytes, not by what the browser says", () => {
    expect(sniff(PDF)).toBe("application/pdf");
    expect(sniff(PNG)).toBe("image/png");
    expect(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniff(new TextEncoder().encode("<html><script>"))).toBeNull();
  });

  it("CLIENT-07 stores an upload under the agency's folder by ID, and sends it back only through the API", async () => {
    const res = await upload(clientId, { title: "Consent to treat", kind: "consent" }, { bytes: PDF, name: "C:\\scans\\consent 2026.pdf", type: "application/pdf" });
    expect(res.status).toBe(201);
    const list = (await res.json()) as ClientDocuments;
    const doc = list.items[0]!;
    expect(doc).toMatchObject({ kind: "consent", title: "Consent to treat", fileName: "consent 2026.pdf", contentType: "application/pdf", sizeBytes: PDF.byteLength, familyCanSee: false });
    const key = storage.keys().find((k) => k.endsWith(doc.id))!;
    expect(key).toBe(`tenants/${tenantId}/clients/${clientId}/documents/${doc.id}`);

    const file = await call(`/documents/${doc.id}/file`, host);
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toBe("application/pdf");
    expect(file.headers.get("cache-control")).toBe("private, no-store");
    expect(file.headers.get("content-disposition")).toBe("inline; filename*=UTF-8''consent%202026.pdf");
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(PDF);
    expect((await call(`/documents/${doc.id}/file?download=1`, host)).headers.get("content-disposition")).toMatch(/^attachment;/);
  });

  it("CLIENT-07 refuses a file that is not a PDF or a photo, whatever it is called", async () => {
    const fake = await upload(clientId, { title: "Report", kind: "report" }, { bytes: new TextEncoder().encode("<html>"), name: "report.pdf", type: "application/pdf" });
    expect(fake.status).toBe(400);
    expect(await message(fake)).toBe("This file is not a PDF or a photo. Upload a PDF, or a JPEG, PNG or HEIC photo.");
    expect((await upload(clientId, { title: "Report", kind: "report" }, null)).status).toBe(400);
    expect((await upload(clientId, { title: "", kind: "report" }, { bytes: PNG, name: "a.png", type: "image/png" })).status).toBe(400);
    expect((await upload(clientId, { title: "Scan", kind: "letter" }, { bytes: PNG, name: "a.png", type: "image/png" })).status).toBe(400);
  });

  it("CLIENT-07 shares with the family only when staff choose to, and audits each open and share", async () => {
    const shared = (await (await upload(clientId, { title: "Progress report", kind: "report", familyCanSee: "1" }, { bytes: PNG, name: "progress.png", type: "image/png" })).json()) as ClientDocuments;
    const report = shared.items.find((d) => d.title === "Progress report")!;
    expect(report.familyCanSee).toBe(true);
    const stopped = (await (await send(`/documents/${report.id}`, "PATCH", { familyCanSee: false, title: "Progress report, fall" })).json()) as ClientDocuments;
    expect(stopped.items.find((d) => d.id === report.id)).toMatchObject({ familyCanSee: false, title: "Progress report, fall" });
    expect((await send(`/documents/${report.id}`, "PATCH", {})).status).toBe(400);
    expect((await send(`/documents/${report.id}`, "PATCH", { kind: "letter" })).status).toBe(400);

    const rows = await audits("document");
    const actions = rows.map((r) => r.action);
    expect(actions.filter((a) => a === "share")).toHaveLength(2);
    expect(rows.some((r) => r.action === "view" && r.detail.file === true)).toBe(true);
    expect(rows.find((r) => r.action === "update")!.detail).toEqual({ fields: ["title"] });
    expect(JSON.stringify(rows)).not.toMatch(/Progress|Consent|consent 2026/);
  });

  it("CLIENT-07 archives a document: it leaves the list and cannot be opened, but the file stays", async () => {
    const before = await get<ClientDocuments>(`/clients/${clientId}/documents`);
    const doc = before.items[0]!;
    expect((await get<Impact>(`/documents/${doc.id}/impact`)).lines[0]!.result).toBe(`${doc.title} leaves the record`);
    const after = (await (await send(`/documents/${doc.id}/archive`, "POST")).json()) as ClientDocuments;
    expect(after.items.map((d) => d.id)).not.toContain(doc.id);
    expect((await call(`/documents/${doc.id}/file`, host)).status).toBe(404);
    expect((await send(`/documents/${doc.id}/archive`, "POST")).status).toBe(404);
    expect(storage.keys().some((k) => k.endsWith(doc.id))).toBe(true);
  });

  it("CLIENT-07 keeps another agency out of the list, the file and the upload", async () => {
    const mine = await get<ClientDocuments>(`/clients/${clientId}/documents`);
    expect((await call(`/clients/${clientId}/documents`, tk)).status).toBe(404);
    expect((await call(`/documents/${mine.items[0]!.id}/file`, tk)).status).toBe(404);
    expect((await upload(clientId, { title: "X", kind: "other" }, { bytes: PNG, name: "x.png", type: "image/png" }, tk)).status).toBe(404);
  });

  it("CLIENT-07 stores no file name or title in the storage key, and the key cannot leave the agency's folder", async () => {
    const other = (await resolveTenant(t.app.db, tk))!.tenantId;
    const keys = [`tenants/${other}/clients/${clientId}/documents/00000000-0000-4000-8000-000000000000`, `tenants/${tenantId}/clients/${clientId}/documents/my scan.pdf`];
    for (const key of keys) {
      const insert = withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute(sql`insert into app.documents (client_id, kind, title, file_name, content_type, size_bytes, sha256, blob_key)
          values (${clientId}, 'other', 'x', 'x.pdf', 'application/pdf', 1, ${"0".repeat(64)}, ${key})`),
      );
      await expect(insert).rejects.toThrow();
    }
  });
});

describe("visits list and export (VISIT-01, PAY)", () => {
  it("VISIT-01 lists a period up to a quarter, and refuses a backwards or longer one", async () => {
    const res = await call("/visits/range?from=2026-01-01&to=2026-01-31", host);
    expect(res.status).toBe(200);
    const body = (await res.json()) as VisitRange;
    expect(body).toMatchObject({ from: "2026-01-01", to: "2026-01-31", page: 1 });
    expect((await call("/visits/range?from=2026-02-01&to=2026-01-01", host)).status).toBe(400);
    expect((await call("/visits/range?from=2026-01-01&to=2026-06-01", host)).status).toBe(400);
  });

  it("PAY exports the period as a spreadsheet named by dates only, and audits it as an export", async () => {
    const res = await call("/visits/export?from=2026-01-01&to=2026-01-31", host);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="visits-2026-01-01-to-2026-01-31.csv"');
    const bytes = new Uint8Array(await res.arrayBuffer());
    // The byte order mark first, so Excel reads UTF-8.
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes).split("\r\n")[0]).toBe(
      "Date (America/Los_Angeles),Start (America/Los_Angeles),End (America/Los_Angeles),Consultant,Client last name,Client first name,UCI,Service,Status,Checked in (America/Los_Angeles),Checked out (America/Los_Angeles),Minutes,Units,Verification",
    );
    const rows = await audits("visit");
    expect(rows.some((r) => r.action === "export" && r.detail.format === "csv")).toBe(true);
  });

  it("PAY keeps a name a spreadsheet would run as a formula as plain text", () => {
    const v: VisitSummary = {
      id: "00000000-0000-4000-8000-000000000001",
      location: "home",
      serviceLogLocation: null,
      flags: [],
      late: false,
      scheduledStart: { day: "2026-01-05", time: "09:00" },
      scheduledEnd: { day: "2026-01-05", time: "10:00" },
      staff: { id: "s", name: "Lee, Pat", region: null, phone: null },
      approvedBy: null,
      missed: null,
      servicesPerformed: null,
      client: { id: "c", firstName: "=HYPERLINK(\"x\")", lastName: "O\"Neil", uci: null },
      service: { name: "Behavior", unit: "hour", kind: null },
      status: "approved",
      checkIn: { day: "2026-01-05", time: "09:02" },
      checkOut: { day: "2026-01-05", time: "10:01" },
      minutes: 59,
      scheduledMinutes: 60,
      units: 1,
      verification: "verified",
    };
    const line = visitsCsv([v], "America/Los_Angeles").split("\r\n")[1]!;
    expect(line).toBe('2026-01-05,09:00,10:00,"Lee, Pat","O""Neil","\'=HYPERLINK(""x"")",,Behavior,approved,09:02,10:01,59,1,verified');
  });
});
