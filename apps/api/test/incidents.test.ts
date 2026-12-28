// Incidents and corrective actions (QA-01 to QA-04). Synthetic people and clients only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { importTenants } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, ClientTeam, Incident, IncidentCounts, IncidentKind, IncidentList, IncidentOptions, IncidentsReport, NotificationList, RegionalCenterSummary, StaffDetail, Task } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
/** As a staff member, or as the office (no person: every role) when `who` is left out. */
const send = (path: string, method: string, body?: object, who?: string) =>
  call(path, { method, headers: who ? { "x-tendline-dev-staff": who } : {}, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, who?: string) => (await call(path, { headers: who ? { "x-tendline-dev-staff": who } : {} })).json() as Promise<T>;
const status = async (path: string, who: string) => (await call(path, { headers: { "x-tendline-dev-staff": who } })).status;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

const yesterday = () => {
  const d = new Date(Date.now() - 86_400_000);
  return d.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
};

let clientId: string;
let otherClient: string;
let owner: string;
let boss: string;
let ana: string;
let ben: string;
let cara: string;
let biller: string;
let kinds: IncidentKind[];

const person = async (name: string, roles: string[], supervisorId?: string) =>
  ((await (
    await send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: "Staff", region: "North", ...(supervisorId ? { supervisorId } : {}) })
  ).json()) as StaffDetail).id;

const report = async (body: object, who: string) => {
  const res = await send("/incidents", "POST", body, who);
  expect(res.status).toBe(201);
  return (await res.json()) as Incident;
};
const kind = (code: string) => kinds.find((k) => k.code === code)!.id;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  const center = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items[0]!;
  const client = async (firstName: string, uci: string) =>
    ((await (await send("/clients", "POST", { firstName, lastName: "Fixture", dob: "2014-02-02", regionalCenterId: center.id, services: ["fbs"], uci })).json()) as ClientDetail).id;
  clientId = await client("Ivy", "7300001");
  otherClient = await client("Otto", "7300002");
  owner = await person("Olga Owner", ["owner"]);
  boss = await person("Bea Supervisor", ["bcba"]);
  ana = await person("Ana Field", ["consultant"], boss);
  ben = await person("Ben Field", ["consultant"]);
  cara = await person("Cara Team", ["consultant"]);
  biller = await person("Bill Biller", ["billing"]);
  // Ana and Cara are on Ivy's team; nobody here is on Otto's.
  for (const staffId of [ana, cara]) expect((await send(`/clients/${clientId}/team`, "POST", { staffId, role: "consultant" })).status).toBe(201);
  kinds = (await get<IncidentOptions>("/incidents/options", ana)).kinds;
});
afterAll(async () => {
  await t?.drop();
});

describe("incidents (QA-01 to QA-04)", () => {
  it("QA-01 starts each agency with the eight kinds, in order", () => {
    expect(kinds.map((k) => k.code)).toEqual(["injury", "restraint", "police", "hospital", "property_damage", "medication", "complaint", "other"]);
  });

  it("QA-01 any staff member reports one; the office and the reporter's supervisor are told, naming no client and quoting nothing", async () => {
    const i = await report(
      { occurredOn: yesterday(), occurredTime: "15:30", place: "Ivy's home", kindId: kind("injury"), clientId, staffIds: [ana, ben], whatHappened: "Ivy slipped on the wet porch step", injuries: "Scraped knee", actionTaken: "First aid; told her mother" },
      ana,
    );
    expect(i).toMatchObject({ place: "Ivy's home", kind: { code: "injury" }, reportedBy: { id: ana }, review: null, can: { edit: true, review: false, act: false } });
    expect(i.staff.map((s) => s.name)).toEqual(["Ana Field", "Ben Field"]);
    expect(i.occurredAt).toEqual({ day: yesterday(), time: "15:30" });

    for (const who of [owner, boss]) {
      const n = (await get<NotificationList>("/me/notifications", who)).items.find((x) => x.kind === "incident_reported" && x.href === `/incidents/${i.id}`)!;
      expect(n.subject).toBe("Ana Field");
      expect(JSON.stringify(n)).not.toMatch(/Ivy|porch|knee/);
    }
    for (const who of [ana, ben, cara, biller]) {
      expect((await get<NotificationList>("/me/notifications", who)).items.filter((x) => x.kind === "incident_reported")).toEqual([]);
    }
  });

  it("QA-02 the reporter, the office, the reporter's supervisor and the client's team see it; others do not", async () => {
    const i = await report({ occurredOn: yesterday(), occurredTime: "09:00", place: "Park", kindId: kind("police"), clientId, whatHappened: "A neighbour called the police" }, ana);
    for (const who of [ana, owner, boss, cara]) expect(await status(`/incidents/${i.id}`, who)).toBe(200);
    for (const who of [ben, biller]) expect(await status(`/incidents/${i.id}`, who)).toBe(404);
    expect((await get<IncidentList>(`/incidents?view=all&client=${clientId}`, cara)).items.map((x) => x.id)).toContain(i.id);
    expect((await get<IncidentList>("/incidents?view=all", ben)).items).toEqual([]);
    // Cara sees Ivy on her record in full; the list counts are over what she sees.
    expect((await get<Incident>(`/incidents/${i.id}`, cara)).client).toMatchObject({ id: clientId, named: true });
  });

  it("QA-02 an incident about a client the reviewer does not see shows that it names one, without the name", async () => {
    // Ana was on Otto's team that day and is off it now, so neither she nor her supervisor sees Otto.
    const team = (await (await send(`/clients/${otherClient}/team`, "POST", { staffId: ana, role: "consultant", note: "" })).json()) as ClientTeam;
    const i = await report({ occurredOn: yesterday(), occurredTime: "10:00", place: "School", kindId: kind("other"), clientId: otherClient, whatHappened: "Left the classroom" }, ana);
    const member = team.members.find((m) => m.staff.id === ana)!;
    expect((await send(`/clients/${otherClient}/team/${member.id}/end`, "POST", {})).status).toBe(200);
    const seen = await get<Incident>(`/incidents/${i.id}`, boss);
    expect(seen.client).toBeNull();
    expect(seen.clientHidden).toBe(true);
    expect(JSON.stringify(seen)).not.toContain("Otto");
  });

  it("QA-02 the reporter changes it until it is reviewed; only the office or the supervisor reviews, never the reporter", async () => {
    const i = await report({ occurredOn: yesterday(), occurredTime: "11:00", place: "Car", kindId: kind("property_damage"), whatHappened: "A window was cracked" }, ana);
    const changed = await send(`/incidents/${i.id}`, "PATCH", { place: "Ana's car", staffIds: [cara] }, ana);
    expect(changed.status).toBe(200);
    expect((await changed.json()) as Incident).toMatchObject({ place: "Ana's car", staff: [{ id: cara }] });

    expect((await send(`/incidents/${i.id}/review`, "POST", {}, ana)).status).toBe(403);
    expect((await send(`/incidents/${i.id}/review`, "POST", {}, ben)).status).toBe(404);
    expect((await get<IncidentCounts>("/incidents/counts", boss)).waiting).toBeGreaterThanOrEqual(1);

    const res = await send(`/incidents/${i.id}/review`, "POST", { note: "Insurance told; window fixed" }, boss);
    expect(res.status).toBe(200);
    const reviewed = (await res.json()) as Incident;
    expect(reviewed.review).toMatchObject({ by: "Bea Supervisor", note: "Insurance told; window fixed" });
    expect(reviewed.can.edit).toBe(false);
    expect(await message(await send(`/incidents/${i.id}/review`, "POST", {}, owner))).toBe("This incident is reviewed already");
    expect(await message(await send(`/incidents/${i.id}`, "PATCH", { place: "Elsewhere" }, ana))).toBe("A reviewed incident stays as it was reported");

    const told = (await get<NotificationList>("/me/notifications", ana)).items.find((x) => x.kind === "incident_reviewed" && x.href === `/incidents/${i.id}`)!;
    expect(told.subject).toBe("Bea Supervisor");
    expect(JSON.stringify(told)).not.toMatch(/window|Insurance/);
  });

  it("QA-03 a corrective action is a task for one person; it shows on the incident and on their tasks, and done is done on both", async () => {
    const i = await report({ occurredOn: yesterday(), occurredTime: "12:00", place: "Office", kindId: kind("medication"), clientId, whatHappened: "A dose was given late" }, ana);
    expect((await send(`/incidents/${i.id}/actions`, "POST", { what: "Retrain", assigneeId: ana, dueOn: yesterday() }, ana)).status).toBe(403);
    const res = await send(`/incidents/${i.id}/actions`, "POST", { what: "Go over the medication log with Ana", assigneeId: ben, dueOn: yesterday() }, owner);
    expect(res.status).toBe(201);
    const action = ((await res.json()) as Incident).actions[0]!;
    expect(action).toMatchObject({ what: "Go over the medication log with Ana", assignee: { id: ben }, state: "overdue", done: null });

    // Ben gets the task and its notice, though the incident is not his to see.
    const task = await get<Task>(`/tasks/${action.id}`, ben);
    expect(task).toMatchObject({ title: "Go over the medication log with Ana", fromIncident: true, incident: null });
    expect(await status(`/incidents/${i.id}`, ben)).toBe(404);
    expect((await get<NotificationList>("/me/notifications", ben)).items.some((x) => x.kind === "task_assigned" && x.href === `/tasks/${action.id}`)).toBe(true);
    // Those who see the incident see its task, and the task links back.
    expect((await get<Task>(`/tasks/${action.id}`, cara)).incident).toMatchObject({ id: i.id });
    expect((await get<IncidentCounts>("/incidents/counts", owner)).overdueActions).toBeGreaterThanOrEqual(1);

    expect((await send(`/tasks/${action.id}/done`, "POST", { note: "Went over it on Monday" }, ben)).status).toBe(200);
    const after = await get<Incident>(`/incidents/${i.id}`, owner);
    expect(after.actions[0]).toMatchObject({ state: "done", done: { by: "Ben Field", note: "Went over it on Monday" } });
  });

  it("QA-02 QA-03 a list row says who reported it and the reader's own action on it; the incident names who reviews it", async () => {
    const i = await report({ occurredOn: yesterday(), occurredTime: "09:30", place: "Home visit", kindId: kind("injury"), clientId, whatHappened: "Ivy fell on the steps" }, ana);
    expect(i.supervisor).toMatchObject({ id: boss, name: "Bea Supervisor" });
    expect((await get<Incident>(`/incidents/${i.id}`, ben)).supervisor ?? null).toBeNull();
    const due = new Date(Date.now() + 5 * 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
    expect((await send(`/incidents/${i.id}/actions`, "POST", { what: "Fix the loose step with the family", assigneeId: cara, dueOn: due }, owner)).status).toBe(201);

    const rowFor = (l: IncidentList) => l.items.find((x) => x.id === i.id)!;
    const asAna = await get<IncidentList>(`/incidents?view=all&client=${clientId}`, ana);
    expect(rowFor(asAna)).toMatchObject({ mine: true, myAction: null });
    const asCara = await get<IncidentList>(`/incidents?view=all&client=${clientId}`, cara);
    expect(rowFor(asCara)).toMatchObject({ mine: false, myAction: { dueOn: due, state: "open" } });
    expect(asCara.myActions).toBeGreaterThanOrEqual(1);
    // Nobody is checked in here, so the form starts empty.
    const opts = await get<IncidentOptions>("/incidents/options", ana);
    expect(opts.underWay).toBeNull();
    expect(opts.supervisor).toMatchObject({ id: boss, name: "Bea Supervisor" });
  });

  it("QA-01 the office hides a kind and adds its own; a hidden kind is not offered, and a default keeps its name", async () => {
    const restraint = kind("restraint");
    expect((await send(`/settings/incident-kinds/${restraint}`, "PATCH", { active: false }, boss)).status).toBe(403);
    expect((await send(`/settings/incident-kinds/${restraint}`, "PATCH", { active: false }, owner)).status).toBe(200);
    expect(await message(await send(`/settings/incident-kinds/${restraint}`, "PATCH", { nameEn: "Hold" }, owner))).toBe("A kind the list starts with keeps its name. Hide it, and add your own");
    const made = await send("/settings/incident-kinds", "POST", { nameEn: "Elopement", nameEs: "Fuga" }, owner);
    expect(made.status).toBe(201);
    const offered = (await get<IncidentOptions>("/incidents/options", ana)).kinds;
    expect(offered.some((k) => k.id === restraint)).toBe(false);
    expect((await get<{ items: { id: string }[] }>("/incident-kinds", owner)).items.some((k) => k.id === restraint)).toBe(true);
    expect(offered.at(-1)).toMatchObject({ code: null, name: { en: "Elopement", es: "Fuga" } });
    expect(await message(await send("/incidents", "POST", { occurredOn: yesterday(), occurredTime: "08:00", place: "Home", kindId: restraint, whatHappened: "x" }, ana))).toBe("Choose the kind of incident");
    expect((await send(`/settings/incident-kinds/${restraint}`, "PATCH", { active: true }, owner)).status).toBe(200);
  });

  it("QA-01 refuses a report from the future and one with no words", async () => {
    const tomorrow = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    expect(await message(await send("/incidents", "POST", { occurredOn: tomorrow, occurredTime: "08:00", place: "Home", kindId: kind("other"), whatHappened: "x" }, ana))).toBe("An incident is reported after it happens. Check the day and time");
    expect(await message(await send("/incidents", "POST", { occurredOn: yesterday(), occurredTime: "08:00", place: "Home", kindId: kind("other"), whatHappened: " " }, ana))).toBe("Say what happened");
  });

  it("QA-02 D-159 sorts the incidents by any column, and pages them", async () => {
    const list = (q: string) => get<IncidentList>(`/incidents?view=all${q}`, owner);
    const when = (l: IncidentList) => l.items.map((x) => `${x.occurredAt.day}T${x.occurredAt.time}`);
    const start = await list("");
    expect(when(start)).toEqual([...when(start)].sort().reverse());
    expect(when(await list("&sort=when"))).toEqual([...when(start)].sort());
    const people = (await list("&sort=reporter")).items.map((x) => x.reportedBy.name);
    expect(people).toEqual([...people].sort((a, b) => a.localeCompare(b)));
    expect((await list("&sort=-state")).items.map((x) => x.reviewed)).toEqual((await list("&sort=state")).items.map((x) => x.reviewed).reverse());
    for (const key of ["kind", "client"]) expect((await list(`&sort=${key}`)).items).toHaveLength(start.items.length);
    // Another page of 10 has the rest, or is the last page there is.
    expect((await list("&size=10&page=99")).items.length).toBeLessThanOrEqual(10);
  });

  it("QA-04 the report counts by kind and month and lists open actions, with initials for the export", async () => {
    const i = await report({ occurredOn: yesterday(), occurredTime: "13:00", place: "Home", kindId: kind("complaint"), clientId, whatHappened: "Parent complained about a late visit" }, ana);
    await send(`/incidents/${i.id}/actions`, "POST", { what: "Call the parent back", assigneeId: owner, dueOn: "2099-01-01" }, owner);
    const r = await get<IncidentsReport>("/reports/incidents", owner);
    expect(r.months).toHaveLength(6);
    const month = yesterday().slice(0, 7);
    const col = r.months.indexOf(month);
    expect(r.rows.find((x) => x.kind.code === "complaint")!.counts[col]).toBeGreaterThanOrEqual(1);
    expect(r.totals[col]).toBe(r.rows.reduce((s, x) => s + x.counts[col]!, 0));
    const open = r.actions.find((a) => a.what === "Call the parent back")!;
    expect(open).toMatchObject({ incidentId: i.id, initials: "I.F.", client: "Fixture, Ivy", overdue: false });
    expect(await status("/reports/incidents", ana)).toBe(403);
    expect(await status("/reports/incidents", biller)).toBe(403);
  });
});
