// The worker's calendar pass (CAL-02, CAL-03): connections brought up to date
// while the agency allows it, and Tendline's events taken back out of the
// calendar of someone made inactive. Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { testCalendar } from "@tendline/adapter-calendar";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { syncCalendars } from "../src/calendar.ts";

let t: TestDatabase;
let tenantId: string;
const ids: Record<string, string> = {};
const calendar = testCalendar();
const inAgency = <T>(fn: Parameters<typeof withTenant<T>>[2]) => withTenant(t.app.db, { tenantId }, fn);
const one = async (q: ReturnType<typeof sql>) => (await inAgency((tx) => tx.execute<{ id: string }>(q)))[0]!.id;
const pass = () => syncCalendars(t.app.db, { calendar, staffOrigin: "https://{host}", fieldOrigin: "https://{host}" });

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  await t.owner.db.execute(sql`update platform.tenants set feature_flags = feature_flags || '{"calendar_sync": true}'::jsonb where id = ${tenantId}`);
  ids.ana = await one(sql`insert into app.staff (name, email, roles, title) values ('Ana Calworker', 'ana.cal@demo.example.test', '{consultant}', 'Consultant') returning id`);
  ids.ben = await one(sql`insert into app.staff (name, email, roles, title) values ('Ben Calworker', 'ben.cal@demo.example.test', '{consultant}', 'Consultant') returning id`);
  for (const who of ["ana", "ben"]) {
    ids[`${who}Conn`] = await one(sql`insert into app.calendar_connections (staff_id, provider, account, token_ref, app) values (${ids[who]}, 'test', 'Test calendar', ${`test-${who}`}, 'field') returning id`);
  }
  // A company event for everyone, three days out, so each calendar has something.
  await one(sql`insert into app.company_events (title, day) values ('All-staff day', current_date + 3) returning id`);
});
afterAll(async () => {
  await t?.drop();
});

const state = async (id: string) => (await inAgency((tx) => tx.execute<{ state: string }>(sql`select state from app.calendar_connections where id = ${id}`)))[0]?.state ?? null;

describe("worker calendar pass (CAL-02, CAL-03)", () => {
  it("CAL-03 syncs nothing until the agency lets staff connect, then brings each calendar up to date once", async () => {
    expect(await pass()).toEqual([{ slug: "demo", synced: 0, removed: 0, refused: 0 }]);
    expect(calendar.events("test-ana").size).toBe(0);
    await inAgency((tx) => tx.execute(sql`insert into app.agency_settings (calendar_sync_on, calendar_providers) values (true, '{test}') on conflict (tenant_id) do update set calendar_sync_on = true, calendar_providers = '{test}'`));
    expect(await pass()).toEqual([{ slug: "demo", synced: 2, removed: 0, refused: 0 }]);
    expect([...calendar.events("test-ana").values()].map((e) => [e.title, e.link])).toEqual([["All-staff day", "https://field.demo.localhost/"]]);
    const calls = calendar.calls.length;
    await pass();
    expect(calendar.calls.length).toBe(calls);
  });

  it("CAL-02 takes the events out of the calendar of someone made inactive, and deletes the connection", async () => {
    await inAgency((tx) => tx.execute(sql`update app.staff set active = false where id = ${ids.ben}`));
    expect(await pass()).toEqual([{ slug: "demo", synced: 1, removed: 1, refused: 0 }]);
    expect(calendar.events("test-ben").size).toBe(0);
    expect(await state(ids.benConn!)).toBeNull();
    expect(await state(ids.anaConn!)).toBe("connected");
  });

  it("CAL-03 a refused calendar needs attention, and the pass goes on", async () => {
    calendar.fail("test-ana", "provider_failed");
    await one(sql`insert into app.company_events (title, day) values ('Training day', current_date + 4) returning id`);
    expect(await pass()).toEqual([{ slug: "demo", synced: 0, removed: 0, refused: 1 }]);
    expect(await state(ids.anaConn!)).toBe("needs_attention");
    calendar.fail("test-ana", null);
    expect(await pass()).toEqual([{ slug: "demo", synced: 1, removed: 0, refused: 0 }]);
    expect(await state(ids.anaConn!)).toBe("connected");
  });
});
