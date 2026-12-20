// Special incident reports to a Regional Center (QA-05, QA-06, D-102). Synthetic people and clients only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, specialReports, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, Incident, IncidentKind, IncidentList, IncidentOptions, RegionalCenterDetail, RegionalCenterSummary, SirWrittenView, SpecialReport, SpecialReportList, StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", "x-time-zone": "America/Los_Angeles", ...init?.headers } });
const send = (path: string, method: string, body?: object, who?: string) =>
  call(path, { method, headers: who ? { "x-tendline-dev-staff": who } : {}, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, who?: string) => (await call(path, { headers: who ? { "x-tendline-dev-staff": who } : {} })).json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

const yesterday = () => new Date(Date.now() - 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const tomorrow = () => new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

let tenantId: string;
let clientId: string;
let owner: string;
let ana: string;
let kinds: IncidentKind[];
let caseCenter: RegionalCenterSummary;
let vendorCenter: RegionalCenterSummary;

const person = async (name: string, roles: string[]) =>
  ((await (await send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: "Staff", region: "North" })).json()) as StaffDetail).id;
const kind = (code: string) => kinds.find((k) => k.code === code)!.id;
const report = async (body: object, who: string) => {
  const res = await send("/incidents", "POST", { occurredOn: yesterday(), occurredTime: "15:30", place: "Ivy's home", kindId: kind("injury"), whatHappened: "Ivy fell from the porch step", ...body }, who);
  expect(res.status).toBe(201);
  return (await res.json()) as Incident;
};
const step = (id: string, name: string, body: object, who = owner) => send(`/special-reports/${id}/${name}`, "POST", body, who);
const ok = async (res: Response) => {
  expect(res.status, res.status === 200 ? "" : await res.clone().text()).toBe(200);
  return (await res.json()) as SpecialReport;
};
const at = { on: yesterday(), time: "16:10" };

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  const centers = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items;
  [caseCenter, vendorCenter] = [centers[0]!, centers[1]!];
  expect((await send(`/settings/regional-centers/${caseCenter.id}`, "PATCH", { sirPhone: "(555) 010-2000", sirFax: "(555) 010-2001", sirFormUrl: "https://sir.example.test/report" })).status).toBe(200);
  clientId = ((await (await send("/clients", "POST", { firstName: "Ivy", lastName: "Fixture", dob: "2014-02-02", regionalCenterId: caseCenter.id, services: ["fbs"], uci: "7400001" })).json()) as ClientDetail).id;
  // A service vendored by a second center, in effect the day it happened.
  const fbs = (await get<RegionalCenterDetail>(`/settings/regional-centers/${vendorCenter.id}`)).services.find((s) => s.kind === "fbs")!;
  // The app books a service with the individual's own center; an imported record may name another, as here.
  await withTenant(t.app.db, { tenantId }, (tx) =>
    tx.execute(sql`insert into app.authorizations (client_id, vendor_service_id, number, start_date, end_date, units_authorized) values (${clientId}, ${fbs.id}, 'SIR-1', '2026-01-01', '2027-12-31', 100)`),
  );
  owner = await person("Olga Owner", ["owner"]);
  ana = await person("Ana Field", ["consultant"]);
  expect((await send(`/clients/${clientId}/team`, "POST", { staffId: ana, role: "consultant" })).status).toBe(201);
  kinds = (await get<IncidentOptions>("/incidents/options", ana)).kinds;
});
afterAll(async () => {
  await t?.drop();
});

describe("special incident reports (QA-05, QA-06, D-102)", () => {
  let incident: Incident;
  let sr: SpecialReport;

  it("QA-05 a report with any answer ticked starts one, To confirm; the reporter never reads it", async () => {
    const res = await send("/incidents", "POST", { occurredOn: yesterday(), occurredTime: "15:30", place: "Home", kindId: kind("injury"), clientId, whatHappened: "Fell", sirAnswers: ["hospital", "nonsense"] }, ana);
    expect(res.status).toBe(400);
    expect(await message(res)).toBe("Choose from the list, or None of these");
    incident = await report({ clientId, sirAnswers: ["treated", "hospital"] }, ana);
    // Kept in the list's order, whatever order they came in.
    expect(incident.sirAnswers).toEqual(["hospital", "treated"]);
    expect(incident.special).toBeNull();
    const seen = await get<Incident>(`/incidents/${incident.id}`, owner);
    sr = seen.special!;
    expect(sr).toMatchObject({ state: "to_confirm", next: "confirm", first: null, sent: null, entries: [] });
    expect(seen.can.special).toBe(false);
    // The 24- and 48-hour clocks start when the office learned of it: the report.
    const hours = (a: { day: string; time: string }, b: { day: string; time: string }) => (Date.parse(`${b.day}T${b.time}:00Z`) - Date.parse(`${a.day}T${a.time}:00Z`)) / 3_600_000;
    expect(hours(sr.learnedAt, sr.firstDue)).toBe(24);
    expect(hours(sr.learnedAt, sr.writtenDue)).toBe(48);
    // Both centers: the one that manages the case, and the one that vendored the service.
    expect(sr.centers.map((c) => [c.id, c.roles])).toEqual([
      [caseCenter.id, ["case"]],
      [vendorCenter.id, ["vendor"]],
    ]);
    expect(sr.centers[0]).toMatchObject({ phone: "(555) 010-2000", fax: "(555) 010-2001", formUrl: "https://sir.example.test/report" });
    // Not for the reporter: not by the API, not by the table.
    expect((await call("/special-reports", { headers: { "x-tendline-dev-staff": ana } })).status).toBe(403);
    expect((await step(sr.id, "confirm", {}, ana)).status).toBe(403);
    const rows = await withTenant(t.app.db, { tenantId, userId: ana, roles: ["consultant"] }, (tx) => tx.select().from(specialReports));
    expect(rows).toEqual([]);
    expect((await get<IncidentList>("/incidents", ana)).specialDue).toBeNull();
    expect((await get<IncidentList>("/incidents", owner)).specialDue).toBe(1);
  });

  it("QA-05 None of these, no individual, or a report from before the question starts none", async () => {
    const none = await report({ clientId, sirAnswers: [] }, ana);
    expect(none.sirAnswers).toEqual([]);
    const noClient = await report({ sirAnswers: ["police"] }, ana);
    const before = await report({ clientId }, ana);
    expect(before.sirAnswers).toBeNull();
    for (const i of [none, noClient, before]) expect((await get<Incident>(`/incidents/${i.id}`, owner)).special).toBeNull();
    // The office may start one for an incident that names an individual.
    expect((await get<Incident>(`/incidents/${none.id}`, owner)).can.special).toBe(true);
    expect((await get<Incident>(`/incidents/${noClient.id}`, owner)).can.special).toBe(false);
    expect(await message(await send(`/incidents/${noClient.id}/special-report`, "POST", {}, owner))).toBe("A special incident report is about one individual. Name the individual on the incident first");
    const started = await send(`/incidents/${before.id}/special-report`, "POST", {}, owner);
    expect(started.status).toBe(201);
    expect(await message(await send(`/incidents/${before.id}/special-report`, "POST", {}, owner))).toBe("This incident already has a special report");
  });

  it("QA-05 the office says it is not needed, with a reason, and may undo that", async () => {
    expect(await message(await step(sr.id, "not-needed", { reason: " " }))).toBe("Say why it is not needed");
    const no = await ok(await step(sr.id, "not-needed", { reason: "A scraped knee. No doctor saw it" }));
    expect(no).toMatchObject({ state: "not_needed", next: "none", decided: { by: "Olga Owner", note: "A scraped knee. No doctor saw it" } });
    expect(await message(await step(sr.id, "first", { how: "phone", ...at, byId: owner }))).toBe("Confirm it is a special incident first");
    expect(await ok(await step(sr.id, "undo", {}))).toMatchObject({ state: "to_confirm", decided: null });
  });

  it("QA-06 once confirmed: the first report, the written report to both centers, other agencies and updates", async () => {
    expect(await ok(await step(sr.id, "confirm", {}))).toMatchObject({ state: "confirmed", next: "first" });
    expect(await message(await step(sr.id, "first", { how: "phone", on: tomorrow(), time: "09:00", byId: owner }))).toBe("A step is recorded after it is taken. Check the day and time");
    expect(await message(await step(sr.id, "first", { how: "pigeon", ...at, byId: owner }))).toMatch(/How/);
    const first = await ok(await step(sr.id, "first", { how: "phone", ...at, byId: owner, ref: "Took it: Dana at intake" }));
    expect(first).toMatchObject({ next: "written", first: { how: "phone", at: { day: at.on, time: at.time }, by: { id: owner, name: "Olga Owner" }, ref: "Took it: Dana at intake" } });
    expect(await message(await step(sr.id, "first", { how: "fax", ...at, byId: owner }))).toBe("The first report is already recorded");
    // An update waits for the written report; another agency does not.
    expect(await message(await step(sr.id, "entries", { kind: "update", how: "phone", ...at, byId: owner, note: "Home from the ER" }))).toBe("An update follows the written report. Record that it was sent first");
    expect(await message(await step(sr.id, "entries", { kind: "agency", agency: "other", ...at, byId: owner }))).toBe("Name the agency");
    const told = await ok(await step(sr.id, "entries", { kind: "agency", agency: "aps", office: "County APS", ...at, byId: owner, number: "APS-2291" }));
    expect(told.entries).toMatchObject([{ kind: "agency", agency: "aps", office: "County APS", number: "APS-2291", by: { id: owner } }]);
    expect(await message(await step(sr.id, "sent", { how: "fax", ...at, byId: owner, sentTo: [clientId] }))).toBe("Choose the centers it went to");
    const sent = await ok(await step(sr.id, "sent", { how: "fax", ...at, byId: owner }));
    expect(sent).toMatchObject({ next: "updates", sent: { how: "fax", to: [caseCenter.id, vendorCenter.id] } });
    const update = await ok(await step(sr.id, "entries", { kind: "update", how: "phone", ...at, byId: owner, note: "Home from the ER, resting" }));
    expect(update.entries.map((e) => e.kind)).toEqual(["agency", "update"]);
    // Nothing reported to a center is undone.
    expect(await message(await step(sr.id, "undo", {}))).toBe("A report already made to the center stays as it is");
  });

  it("QA-05 the Special reports tab lists what is due, the soonest first, and what was sent in the last 30 days", async () => {
    const list = await get<SpecialReportList>("/special-reports", owner);
    expect(list.sent.map((r) => r.id)).toEqual([sr.id]);
    expect(list.sent[0]).toMatchObject({ incidentId: incident.id, next: "updates", due: null, centers: [caseCenter.shortName ?? caseCenter.name, vendorCenter.shortName ?? vendorCenter.name] });
    expect(list.due).toHaveLength(1);
    expect(list.due[0]).toMatchObject({ next: "confirm", state: "to_confirm" });
    expect(list.due[0]!.dueInMinutes).toBeGreaterThan(0);
  });

  it("QA-06 a report made may be withdrawn, with the reason and how the center was told; then it stays as it is", async () => {
    expect(await message(await step(sr.id, "withdraw", { reason: "", how: "phone", ...at, byId: owner }))).toBe("Say why it is withdrawn");
    const gone = await ok(await step(sr.id, "withdraw", { reason: "The ER visit was for something else", how: "phone", ...at, byId: owner }));
    expect(gone).toMatchObject({ state: "withdrawn", next: "none", withdrawn: { by: "Olga Owner", how: "phone", reason: "The ER visit was for something else" } });
    expect(await message(await step(sr.id, "entries", { kind: "agency", agency: "police", ...at, byId: owner }))).toBe("Confirm it is a special incident first");
    // The table keeps a withdrawn report as it was, whoever asks.
    await expect(withTenant(t.app.db, { tenantId }, (tx) => tx.update(specialReports).set({ state: "confirmed" }))).rejects.toThrow();
  });

  it("QA-06 the written report starts from the incident, saves half done, and stays as it went once sent", async () => {
    const i = await report({ clientId, sirAnswers: ["missing", "police"], actionTaken: "Called 911 and the family" }, ana);
    const id = (await get<Incident>(`/incidents/${i.id}`, owner)).special!.id;
    const written = (who = owner) => call(`/special-reports/${id}/written`, { headers: { "x-tendline-dev-staff": who } });
    const save = (body: object) => send(`/special-reports/${id}/written`, "PUT", body, owner);
    // Only the office, and only once confirmed.
    expect((await written(ana)).status).toBe(403);
    expect(await message(await save({ kinds: ["missing"] }))).toBe("Confirm it is a special incident first");
    await ok(await step(id, "confirm", {}));
    let v = (await (await written()).json()) as SirWrittenView;
    // From the incident: where, what happened, what was done, and the kind its answers point to.
    expect(v.answers).toMatchObject({ kinds: ["missing"], place: "Ivy's home", whatHappened: "Ivy fell from the porch step", actions: "Called 911 and the family", treatment: "" });
    expect(v.missing).toEqual(["treatment", "witnesses", "family"]);
    expect(v.records.client).toMatchObject({ name: "Ivy Fixture", dob: "2014-02-02", uci: "7400001" });
    expect(v.canEdit).toBe(true);
    expect((await get<Incident>(`/incidents/${i.id}`, owner)).special!.written).toEqual({ answered: 5, total: 8 });
    // A serious injury names which one.
    expect(await message(await save({ ...v.answers, kinds: ["injury", "bogus"] }))).toMatch(/Kinds must be from/);
    v = (await (await save({ ...v.answers, kinds: ["missing", "injury"] })).json()) as SirWrittenView;
    expect(v.missing).toEqual(["kind", "treatment", "witnesses", "family"]);
    expect(await message(await save({ ...v.answers, family: { contactId: clientId, on: at.on, time: at.time, byId: owner } }))).toBe("Choose who in the family was told");
    expect(await message(await save({ ...v.answers, witnesses: [{ name: "", contact: "555-0100" }] }))).toBe("Give each witness a name");
    const full = { ...v.answers, injury: "fracture", treatment: "Urgent care set the wrist", witnesses: [{ name: "Sam Neighbor", contact: "(555) 010-3300" }], noFamily: true, whatHappened: "Ivy left the yard.\nA neighbor found her." };
    const res = await save(full);
    expect(res.status, await res.clone().text()).toBe(200);
    v = (await res.json()) as SirWrittenView;
    expect(v.missing).toEqual([]);
    // The incident keeps its own words: changes stay on the report.
    expect((await get<Incident>(`/incidents/${i.id}`, owner)).whatHappened).toBe("Ivy fell from the porch step");
    // The answers to copy, in English, in Title 17's order.
    expect(v.copy.map((x) => x.name).slice(0, 4)).toEqual(["Vendor name", "Vendor address", "Vendor phone", "Vendor number"]);
    expect(v.copy).toContainEqual({ name: "Date of birth", value: "Feb 2, 2014" });
    expect(v.copy).toContainEqual({ name: "Kind of special incident", value: "Missing, police contacted; Serious injury: Broken bone" });
    expect(v.copy).toContainEqual({ name: "Witnesses", value: "Sam Neighbor, (555) 010-3300" });
    // The PDF: private, never cached, and its name never names the individual.
    const pdf = await call(`/special-reports/${id}/written/file`, { headers: { "x-tendline-dev-staff": owner } });
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get("content-type")).toBe("application/pdf");
    expect(pdf.headers.get("cache-control")).toBe("private, no-store");
    expect(pdf.headers.get("content-disposition")).toMatch(/^inline; filename="special-incident-report-\d{4}-\d{2}-\d{2}\.pdf"$/);
    expect(new TextDecoder().decode((await pdf.arrayBuffer()).slice(0, 5))).toBe("%PDF-");
    expect((await call(`/special-reports/${id}/written/file`, { headers: { "x-tendline-dev-staff": ana } })).status).toBe(403);
    // Sent: the answers go with it and stay as they went.
    await ok(await step(id, "first", { how: "phone", ...at, byId: owner }));
    await ok(await step(id, "sent", { how: "fax", ...at, byId: owner }));
    expect(await message(await save(full))).toBe("A written report already sent stays as it went");
    v = (await (await written()).json()) as SirWrittenView;
    expect(v).toMatchObject({ canEdit: false, missing: [], answers: { injury: "fracture", noFamily: true } });
  });

  it("QA-05 a Regional Center's online form must be an https address", async () => {
    const res = await send(`/settings/regional-centers/${caseCenter.id}`, "PATCH", { sirFormUrl: "http://sir.example.test" });
    expect(res.status).toBe(400);
    expect(await message(res)).toBe("Enter the online form's address, starting https://");
  });
});
