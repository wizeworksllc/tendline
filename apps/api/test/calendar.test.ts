// CONTENT-09: the company calendar. Holidays and the office's events, each
// event shown only to the roles it is for. Synthetic data only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { importTenants } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryStorage } from "@tendline/adapter-storage";
import type { ApiError, AuditLog, CompanyCalendar, CompanyEvent, StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, storage: memoryStorage() });
const call = (path: string, init?: RequestInit) => app().request(`http://x/api/v1${path}`, { ...init, headers: { host, ...init?.headers } });
const json = (path: string, method: string, body: object, headers: Record<string, string> = {}) =>
  call(path, { method, headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const asStaff = (id: string) => ({ "x-tendline-dev-staff": id });
const month = async (headers: Record<string, string>, m = "2031-03") => (await (await call(`/calendar?month=${m}`, { headers })).json()) as CompanyCalendar;

let ops: string;
let consultant: string;
let billing: string;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  const person = async (name: string, roles: string[]) =>
    ((await (await json("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: roles[0] })).json()) as StaffDetail).id;
  ops = await person("Opal Calfixture", ["operations"]);
  consultant = await person("Cody Calfixture", ["consultant"]);
  billing = await person("Bea Calfixture", ["billing"]);
});
afterAll(async () => {
  await t?.drop();
});

describe("company calendar (CONTENT-09)", () => {
  it("CONTENT-09 shows the month's holidays and the events meant for the reader's roles", async () => {
    expect((await json("/settings/holidays", "POST", { day: "2031-03-14", name: "Fixture Day", policy: "closed" }, asStaff(ops))).status).toBe(201);
    const all = await json("/calendar/events", "POST", { title: "All-staff meeting", titleEs: "Reunión de todo el personal", day: "2031-03-03", startsAt: "09:00", endsAt: "10:30", place: "Main office" }, asStaff(ops));
    expect(all.status).toBe(201);
    const forConsultants = (await (await json("/calendar/events", "POST", { title: "Consultant training", day: "2031-03-20", forRoles: ["consultant"] }, asStaff(ops))).json()) as CompanyEvent;
    expect(forConsultants.forRoles).toEqual(["consultant"]);

    const cody = await month(asStaff(consultant));
    expect(cody.holidays).toEqual([{ day: "2031-03-14", name: "Fixture Day" }]);
    expect(cody.events.map((e) => [e.day, e.title, e.startsAt, e.endsAt])).toEqual([
      ["2031-03-03", "All-staff meeting", "09:00", "10:30"],
      ["2031-03-20", "Consultant training", null, null],
    ]);
    expect(cody.canEdit).toBe(false);

    const bea = await month(asStaff(billing));
    expect(bea.events.map((e) => e.title)).toEqual(["All-staff meeting"]);
    const opal = await month(asStaff(ops));
    expect([opal.events.length, opal.canEdit]).toEqual([2, true]);
    // Another month holds none of them.
    expect((await month(asStaff(ops), "2031-04")).events).toEqual([]);
  });

  it("CONTENT-09 only Owner and Operations change events; changes and removals are audited", async () => {
    const made = (await (await json("/calendar/events", "POST", { title: "Picnic", day: "2031-05-02" }, asStaff(ops))).json()) as CompanyEvent;
    expect((await json("/calendar/events", "POST", { title: "Mine", day: "2031-05-02" }, asStaff(consultant))).status).toBe(403);
    expect((await json(`/calendar/events/${made.id}`, "PUT", { ...made, title: "Mine" }, asStaff(consultant))).status).toBe(403);

    const bad = await json("/calendar/events", "POST", { title: "Late", day: "2031-05-02", startsAt: "15:00", endsAt: "14:00" }, asStaff(ops));
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as ApiError).error.message).toBe("The end time must be after the start time");

    const moved = await json(`/calendar/events/${made.id}`, "PUT", { ...made, place: "Riverside park", placeEs: "Parque Riverside" }, asStaff(ops));
    expect(((await moved.json()) as CompanyEvent).place).toBe("Riverside park");
    expect((await call(`/calendar/events/${made.id}/archive`, { method: "POST", headers: asStaff(ops) })).status).toBe(204);
    expect((await month(asStaff(ops), "2031-05")).events).toEqual([]);

    const log = (await (await call(`/settings/audit?staff=${ops}&size=100`, { headers: asStaff(ops) })).json()) as AuditLog;
    const entries = log.items.filter((e) => e.entity === "company_event" && e.name === "Picnic");
    expect(entries.map((e) => e.action).sort()).toEqual(["create", "update", "update"]);
  });
});
