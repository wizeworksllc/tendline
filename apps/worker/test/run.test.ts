import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, storedBytes, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryEmail } from "@tendline/adapter-email";
import { runOnce } from "../src/run.ts";

let t: TestDatabase;
let tenantId: string;
const ids: Record<string, string> = {};

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
  await withTenant(t.app.db, { tenantId }, async (tx) => {
    const one = async (q: ReturnType<typeof sql>) => (await tx.execute<{ id: string }>(q))[0]!.id;
    ids.ops = await one(sql`insert into app.staff (name, email, roles, title) values ('Olive Ops', 'olive@demo.example.test', '{operations}', 'Operations') returning id`);
    ids.owner = await one(sql`insert into app.staff (name, email, roles, title) values ('Owen Owner', 'owen@demo.example.test', '{owner}', 'Owner') returning id`);
    ids.bcba = await one(sql`insert into app.staff (name, email, roles, title) values ('Bea Bcba', 'bea@demo.example.test', '{bcba}', 'BCBA') returning id`);
    ids.consultant = await one(sql`insert into app.staff (name, email, roles, title) values ('Cole Consultant', 'cole@demo.example.test', '{consultant}', 'Consultant') returning id`);
    const rc = await one(sql`select id from app.regional_centers limit 1`);
    // D-153: this center writes units for all the dates. D-177 below has one that writes them for each month.
    await tx.execute(sql`update app.regional_centers set units_period = 'total' where id = ${rc}`);
    const vs = await one(sql`insert into app.vendor_services (regional_center_id, name, vendor_number, service_code, unit, kind) values (${rc}, 'FBS test', 'PW0001', '047', 'hour', 'fbs') returning id`);
    ids.client = await one(sql`insert into app.clients (first_name, last_name, dob, regional_center_id, bcba_id) values ('Nadia', 'Quill', '2015-01-01', ${rc}, ${ids.bcba}) returning id`);
    // Ends in 10 days, and has 5 of 100 units left.
    ids.auth = await one(sql`insert into app.authorizations (client_id, vendor_service_id, number, start_date, end_date, units_authorized, units_used)
      values (${ids.client}, ${vs}, 'A-1', current_date - 60, current_date + 10, 100, 95) returning id`);
    const type = await one(sql`insert into app.credential_types (name, expires) values ('CPR test', true) returning id`);
    ids.credential = await one(sql`insert into app.credentials (staff_id, credential_type_id, expires_on) values (${ids.consultant}, ${type}, current_date + 20) returning id`);
    ids.referral = await one(sql`insert into app.referrals (received_at, respond_by, source, regional_center_id, coordinator_name, first_name, last_name, dob, reason, service, city)
      values (now() - interval '30 hours', now() - interval '1 hour', 'form', ${rc}, 'Sam Coordinator', 'Rory', 'Stone', '2016-02-02', 'Test', 'fbs', 'Fresno') returning id`);
  });
});
afterAll(async () => {
  await t?.drop();
});

const noticesFor = (staffId: string) =>
  withTenant(t.app.db, { tenantId }, (tx) =>
    tx.execute<{ kind: string; detail: { days?: number } }>(sql`select kind, detail from app.notifications where staff_id = ${staffId} order by kind`),
  );

describe("worker notices (PLAT-04, AUTH-04, STAFF-03, REF-04)", () => {
  it("PLAT-04 makes each notice once, for the right people, and emails each person once with no client details", async () => {
    const email = memoryEmail();
    const first = await runOnce(t.app.db, { email, staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });
    expect(first.find((r) => r.slug === "demo")).toMatchObject({ ran: true });

    expect((await noticesFor(ids.ops!)).map((n) => n.kind)).toEqual(["authorization_ending", "authorization_units_low", "credential_expiring", "referral_overdue"]);
    expect((await noticesFor(ids.bcba!)).map((n) => n.kind)).toEqual(["authorization_ending", "authorization_units_low"]);
    expect(await noticesFor(ids.consultant!)).toEqual([{ kind: "credential_expiring", detail: { days: 30 } }]);
    expect((await noticesFor(ids.owner!)).map((n) => n.kind)).toEqual(["referral_overdue"]);

    const toOps = email.sent.filter((m) => m.to === "olive@demo.example.test");
    expect(toOps).toHaveLength(1);
    // The demo agency speaks Spanish by default, and this person chose no language of their own (PLAT-10).
    // PLAT-04 E08: what happened, in the Notices page's words, never which client.
    expect(toOps[0]!.subject).toMatch(/^4 avisos nuevos: .+ y más$/);
    expect(toOps[0]!.text).toContain("El referido pasó su hora de respuesta: 1");
    expect(toOps[0]!.fromName).toBe("Harbor Behavioral (Demo)");
    expect(toOps[0]!.text).toContain("https://app.demo.localhost/notifications");
    // A consultant reads notices in the consultant app.
    const toCole = email.sent.find((m) => m.to === "cole@demo.example.test")!;
    expect(toCole.subject).toBe("La credencial vence en 30 días");
    // One notice: its button opens it by the notice's own id, never the record's.
    expect(toCole.text).toMatch(/https:\/\/field\.demo\.localhost\/notifications\/[0-9a-f-]{36}/);
    const all = JSON.stringify(email.sent);
    for (const secret of ["Nadia", "Quill", "Rory", "Stone", "CPR", "A-1"]) expect(all).not.toContain(secret);

    // A second pass makes nothing new and sends nothing.
    const again = memoryEmail();
    const second = await runOnce(t.app.db, { email: again, staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });
    expect(second.find((r) => r.slug === "demo")).toMatchObject({ notices: 0, emails: 0 });
    expect(again.sent).toEqual([]);
  });

  it("STAFF-03 warns 60 days out, and not at all once a later credential of the type is on file", async () => {
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [type] = await tx.execute<{ id: string }>(sql`insert into app.credential_types (name, expires) values ('First aid test', true) returning id`);
      await tx.execute(sql`insert into app.credentials (staff_id, credential_type_id, expires_on) values (${ids.bcba!}, ${type!.id}, current_date + 45)`);
      const [other] = await tx.execute<{ id: string }>(sql`insert into app.credential_types (name, expires) values ('Driving test', true) returning id`);
      await tx.execute(sql`insert into app.credentials (staff_id, credential_type_id, expires_on) values
        (${ids.bcba!}, ${other!.id}, current_date + 45), (${ids.bcba!}, ${other!.id}, current_date + 700)`);
    });
    await runOnce(t.app.db, { email: memoryEmail(), staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });
    const credentials = (await noticesFor(ids.bcba!)).filter((n) => n.kind === "credential_expiring");
    expect(credentials).toEqual([{ kind: "credential_expiring", detail: { days: 60 } }]);
  });

  it("VISIT-02 tells Operations once when a working card is checked in far from the address 3 times in 30 days", async () => {
    const farScans = async () => (await noticesFor(ids.ops!)).filter((n) => n.kind === "card_far_scans");
    const card = await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [k] = await tx.execute<{ id: string }>(sql`insert into app.cards (client_id, token, short_code) values (${ids.client}, 'FARSCANTOKENAAAAAAAAAAAAAA', 'DE-FAR1') returning id`);
      return k!.id;
    });
    const scan = (daysAgo: number, code: string) =>
      withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute(sql`insert into app.visits (client_id, staff_id, authorization_id, scheduled_start, scheduled_end, status, check_in_at, check_in_method, check_in_card_id, verification, flags)
          values (${ids.client}, ${ids.consultant}, ${ids.auth}, now() - make_interval(days => ${daysAgo}), now() - make_interval(days => ${daysAgo}) + interval '1 hour',
            'in_progress', now() - make_interval(days => ${daysAgo}), 'qr', ${card}, 'flagged', ${JSON.stringify([{ code }])}::jsonb)`),
      );
    const run = () => runOnce(t.app.db, { email: memoryEmail(), staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });

    // Two far scans, one long ago, and one flagged for something else: not a pattern yet.
    await scan(2, "OUTSIDE_RADIUS");
    await scan(5, "OUTSIDE_RADIUS");
    await scan(40, "OUTSIDE_RADIUS");
    await scan(1, "CLOCK_SKEW");
    await run();
    expect(await farScans()).toEqual([]);

    await scan(0, "OUTSIDE_RADIUS");
    await run();
    expect(await farScans()).toHaveLength(1);
    // The BCBA and the consultant are not told; a second pass makes nothing new.
    expect((await noticesFor(ids.bcba!)).some((n) => n.kind === "card_far_scans")).toBe(false);
    await scan(0, "OUTSIDE_RADIUS");
    await run();
    expect(await farScans()).toHaveLength(1);
  });

  it("CONTENT-07 tells each person an item is for once when it goes live, and not the publisher or items from before", async () => {
    const run = () => runOnce(t.app.db, { email: memoryEmail(), staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });
    const told = async (who: string) => (await noticesFor(who)).filter((n) => n.kind === "content_published").length;
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      const add = async (audience: string, publishAt: string, by: string | null) => {
        const id = (await tx.execute<{ id: string }>(sql`insert into app.content_items (kind, audience, live_version, publish_at, ends_at, updated_by)
          values ('announcement', ${audience}::text[], 1, now() - ${publishAt}::interval, now() + interval '30 days', ${by}) returning id`))[0]!.id;
        await tx.execute(sql`insert into app.content_versions (item_id, version, title_en, body_en) values (${id}, 1, 'Office closed Friday', '[{"kind":"text","text":"The office is closed."}]'::jsonb)`);
      };
      await add("{consultant,bcba}", "1 hour", ids.bcba!);
      await add("{consultant}", "5 days", null);
      await add("{consultant}", "-1 day", null);
    });
    await run();
    await run();
    expect(await told(ids.consultant!)).toBe(1);
    expect(await told(ids.bcba!)).toBe(0);
    expect(await told(ids.ops!)).toBe(0);
  });

  it("CONTENT-07 emails each portal sign-in once when news for them goes live, naming only the agency", async () => {
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      const user = async (email: string) => (await tx.execute<{ id: string }>(sql`insert into auth."user" (name, email) values ('Portal person', ${email}) returning id`))[0]!.id;
      const fiona = await user("fiona@example.test");
      const faye = await user("faye@facility.example.test");
      const contact = (name: string, relationship: string, email: string, language: string, userId: string | null) =>
        tx.execute(sql`insert into app.client_contacts (client_id, name, relationship, email, contact_by, language, user_id, portal_invited_at)
          values (${ids.client}, ${name}, ${relationship}, ${email}, '{email}', ${language}, ${userId}, ${userId ? sql`now()` : sql`null`})`);
      await contact("Fiona Quill", "parent", "fiona@example.test", "es", fiona);
      await contact("Faye Home", "facility", "faye@facility.example.test", "en", faye);
      await contact("Nolan Quill", "parent", "nolan@example.test", "en", null);
      const add = async (audience: string, publishAt: string) => {
        const id = (await tx.execute<{ id: string }>(sql`insert into app.content_items (kind, audience, live_version, publish_at, ends_at)
          values ('announcement', ${audience}::text[], 1, now() - ${publishAt}::interval, now() + interval '30 days') returning id`))[0]!.id;
        await tx.execute(sql`insert into app.content_versions (item_id, version, title_en, body_en) values (${id}, 1, 'Summer picnic', '[{"kind":"text","text":"Join us."}]'::jsonb)`);
      };
      await add("{family}", "1 hour");
      await add("{family,facility}", "2 hours");
      await add("{consultant}", "1 hour");
      await add("{family}", "5 days");
      await add("{family}", "-1 day");
    });
    const email = memoryEmail();
    await runOnce(t.app.db, { email, staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });
    const portal = email.sent.filter((m) => m.text.includes("/documents#from-agency"));
    expect(portal.map((m) => m.to).sort()).toEqual(["faye@facility.example.test", "fiona@example.test"]);
    const fiona = portal.find((m) => m.to === "fiona@example.test")!;
    expect(fiona.subject).toMatch(/^Nuevo anuncio de /);
    expect(fiona.text).toContain("https://portal.demo.localhost/documents#from-agency");
    // Only the agency: no title, no client.
    const all = JSON.stringify(portal);
    expect(all).not.toContain("Summer picnic");
    expect(all).not.toContain("Nadia");
    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ email: string; n: number }>(sql`select u.email, count(*)::int as n from app.content_portal_notices n join auth."user" u on u.id = n.user_id group by u.email order by u.email`),
    );
    expect(rows.map((r) => [r.email, r.n])).toEqual([["faye@facility.example.test", 1], ["fiona@example.test", 2]]);

    const again = memoryEmail();
    await runOnce(t.app.db, { email: again, staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });
    expect(again.sent.filter((m) => m.text.includes("/documents#from-agency"))).toEqual([]);
  });

  it("DASH-05 emails a report's link once a period when its schedule is due, with no numbers", async () => {
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.report_schedules (staff_id, report, every, last_sent_on) values
        (${ids.ops}, 'hours', 'week', current_date - 8), (${ids.owner}, 'billing', 'month', current_date), (${ids.consultant}, 'hours', 'week', current_date - 8)`),
    );
    const email = memoryEmail();
    await runOnce(t.app.db, { email, staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });
    const reports = email.sent.filter((m) => m.text.includes("/reports/"));
    // The owner's month has not turned, and a consultant does not read reports.
    expect(reports.map((m) => m.to)).toEqual(["olive@demo.example.test"]);
    expect(reports[0]!.text).toContain("https://app.demo.localhost/reports/hours");
    const again = memoryEmail();
    await runOnce(t.app.db, { email: again, staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });
    expect(again.sent.filter((m) => m.text.includes("/reports/"))).toEqual([]);
  });

  it("CLIENT-06 tells the Owner once when a discharged client's records pass their date, unless they are held (Q-14)", async () => {
    const run = () => runOnce(t.app.db, { email: memoryEmail(), staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });
    const due = async () => (await noticesFor(ids.owner!)).filter((n) => n.kind === "records_due");
    const [old, held] = await withTenant(t.app.db, { tenantId }, async (tx) => {
      const rc = (await tx.execute<{ id: string }>(sql`select id from app.regional_centers limit 1`))[0]!.id;
      const add = async (hold: string | null) =>
        (await tx.execute<{ id: string }>(sql`insert into app.clients (first_name, last_name, dob, regional_center_id, status, discharged_at, records_hold)
          values ('Old', 'Record', current_date - interval '40 years', ${rc}, 'discharged', current_date - interval '8 years', ${hold}) returning id`))[0]!.id;
      return [await add(null), await add("Lawsuit")];
    });
    await run();
    expect(await due()).toHaveLength(1);
    expect((await noticesFor(ids.ops!)).some((n) => n.kind === "records_due")).toBe(false);
    const [notice] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ entity_id: string }>(sql`select entity_id from app.notifications where kind = 'records_due'`));
    expect(notice!.entity_id).toBe(old);
    expect(notice!.entity_id).not.toBe(held);
    await run();
    expect(await due()).toHaveLength(1);
  });
  it("REF-05 PLAT-04 tells the person whose next step has its day today, once a day; with nobody named, the Owner and Operations", async () => {
    const run = () => runOnce(t.app.db, { email: memoryEmail(), staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });
    const [mine, open, later] = await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [rc] = await tx.execute<{ id: string }>(sql`select id from app.regional_centers limit 1`);
      const add = async (days: number, staff: string | null) =>
        (await tx.execute<{ id: string }>(sql`insert into app.referrals (received_at, respond_by, responded_at, status, source, regional_center_id, coordinator_name, first_name, last_name, dob, reason, service, city, next_step, next_on, next_staff_id)
          values (now() - interval '30 hours', now() - interval '1 hour', now() - interval '20 hours', 'contacted', 'form', ${rc!.id}, 'Sam Coordinator', 'Nell', 'Step', '2016-02-02', 'Test', 'fbs', 'Fresno', 'call_back', current_date + ${days}::int, ${staff}) returning id`))[0]!.id;
      return [await add(0, ids.ops!), await add(-2, null), await add(1, ids.ops!)];
    });
    const told = async (staffId: string) =>
      (await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ entity_id: string }>(sql`select entity_id from app.notifications where staff_id = ${staffId} and kind = 'referral_next_step'`))).map((n) => n.entity_id).sort();
    await run();
    await run();
    expect(await told(ids.ops!)).toEqual([mine!, open!].sort());
    expect(await told(ids.owner!)).toEqual([open]);
    expect(later).toBeDefined();
  });
  it("PLAT-04 marks a warning read once the later notice for the same thing arrives (REF-04, STAFF-03)", async () => {
    const run = () => runOnce(t.app.db, { email: memoryEmail(), staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });
    const { referral, credential } = await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [rc] = await tx.execute<{ id: string }>(sql`select id from app.regional_centers limit 1`);
      const [r] = await tx.execute<{ id: string }>(sql`insert into app.referrals (received_at, respond_by, source, regional_center_id, coordinator_name, first_name, last_name, dob, reason, service, city)
        values (now() - interval '30 hours', now() - interval '1 minute', 'form', ${rc!.id}, 'Sam Coordinator', 'Lena', 'Marsh', '2017-03-03', 'Test', 'fbs', 'Fresno') returning id`);
      // A referral does not change once it arrives, so the warning an earlier pass made is written here.
      await tx.execute(sql`insert into app.notifications (staff_id, kind, entity_id, dedupe_key, created_at)
        values (${ids.ops!}, 'referral_due_soon', ${r!.id}, ${"referral_due_soon:" + r!.id}, now() - interval '3 hours')`);
      const [type] = await tx.execute<{ id: string }>(sql`insert into app.credential_types (name, expires) values ('RBT test', true) returning id`);
      const [c] = await tx.execute<{ id: string }>(sql`insert into app.credentials (staff_id, credential_type_id, expires_on) values (${ids.consultant!}, ${type!.id}, current_date + 50) returning id`);
      return { referral: r!.id, credential: c!.id };
    });
    const about = (entity: string) =>
      withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute<{ kind: string; days: number | null; read: boolean }>(
          sql`select kind, (detail->>'days')::int as days, read_at is not null as read from app.notifications where staff_id = ${ids.ops!} and entity_id = ${entity} order by created_at, kind`,
        ),
      );

    await run();
    expect(await about(credential)).toEqual([{ kind: "credential_expiring", days: 60, read: false }]);

    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.credentials set expires_on = current_date + 20 where id = ${credential}`));
    await run();
    expect(await about(referral)).toEqual([
      { kind: "referral_due_soon", days: null, read: true },
      { kind: "referral_overdue", days: null, read: false },
    ]);
    expect(await about(credential)).toEqual([
      { kind: "credential_expiring", days: 60, read: true },
      { kind: "credential_expiring", days: 30, read: false },
    ]);
  });
});

describe("worker last days (PLAT-01, D-59)", () => {
  it("PLAT-01 switches someone off once their last day has ended, and not before", async () => {
    const people = await withTenant(t.app.db, { tenantId }, async (tx) => {
      const one = async (q: ReturnType<typeof sql>) => (await tx.execute<{ id: string }>(q))[0]!.id;
      const gone = await one(sql`insert into app.staff (name, email, roles, title, leaves_on) values ('Lee Leaver', 'lee@demo.example.test', '{bcba}', 'BCBA', app.viewer_today() - 1) returning id`);
      const today = await one(sql`insert into app.staff (name, email, roles, title, leaves_on) values ('Tia Today', 'tia@demo.example.test', '{consultant}', 'Consultant', app.viewer_today()) returning id`);
      await tx.execute(sql`update app.staff set supervisor_id = ${gone} where id = ${today}`);
      await tx.execute(sql`update app.clients set bcba_id = ${gone} where id = ${ids.client!}`);
      return { gone, today };
    });
    const result = await runOnce(t.app.db, { email: memoryEmail(), staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });
    expect(result.find((r) => r.slug === "demo")).toMatchObject({ leavers: 1 });
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      const rows = await tx.execute<{ id: string; active: boolean; leaves_on: string | null; supervisor_id: string | null }>(
        sql`select id, active, leaves_on::text, supervisor_id from app.staff where id in (${people.gone}, ${people.today})`,
      );
      const by = Object.fromEntries(rows.map((r) => [r.id, r]));
      expect(by[people.gone]).toMatchObject({ active: false, leaves_on: null });
      // Their last day is today: they work through it, and the next pass after midnight switches them off.
      expect(by[people.today]).toMatchObject({ active: true, supervisor_id: null });
      const [client] = await tx.execute<{ bcba_id: string | null }>(sql`select bcba_id from app.clients where id = ${ids.client!}`);
      expect(client!.bcba_id).toBeNull();
      const [event] = await tx.execute<{ actor_type: string; detail: { unassignedClients: number; unassignedReports: number } }>(
        sql`select actor_type, detail from app.audit_events where entity = 'staff' and entity_id = ${people.gone}`,
      );
      expect(event).toMatchObject({ actor_type: "system", detail: { unassignedClients: 1, unassignedReports: 1 } });
    });
  });
});

describe("worker storage record (TEN-11)", () => {
  it("TEN-11 records this month's stored bytes for each agency not closed, one row a month, the latest pass's size", async () => {
    const opts = { email: memoryEmail(), staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] };
    const rows = () =>
      withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute<{ month: string; bytes: string; current: boolean; taken_at: string }>(sql`
          select month::text, bytes::text, month = date_trunc('month', localtimestamp)::date as current, taken_at::text from app.storage_snapshots`),
      );
    // Earlier passes in this file may have written this month's row already.
    const earlier = (await rows())[0]?.taken_at;
    // A suspended agency runs no other job, but its files are still counted.
    await t.owner.db.execute(sql`update platform.tenants set status = 'suspended' where id = ${tenantId}`);
    try {
      await runOnce(t.app.db, opts);
      await runOnce(t.app.db, opts);
    } finally {
      await t.owner.db.execute(sql`update platform.tenants set status = 'active' where id = ${tenantId}`);
    }
    const live = await withTenant(t.app.db, { tenantId }, (tx) => storedBytes(tx));
    const after = await rows();
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ bytes: String(live), current: true });
    if (earlier) expect(after[0]!.taken_at > earlier).toBe(true);
  });
});

describe("worker report deadlines (RPT-03, D-69)", () => {
  it("RPT-03 tells the writer and their supervisor 60 and 30 days out and when late, once each, with no client name", async () => {
    const run = (email = memoryEmail()) => runOnce(t.app.db, { email, staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] });
    const due = await withTenant(t.app.db, { tenantId }, async (tx) => {
      const one = async (q: ReturnType<typeof sql>) => (await tx.execute<{ id: string }>(q))[0]!.id;
      ids.lead = await one(sql`insert into app.staff (name, email, roles, title) values ('Lark Lead', 'lark.lead@demo.example.test', '{bcba}', 'Lead BCBA') returning id`);
      await tx.execute(sql`update app.staff set supervisor_id = ${ids.lead} where id = ${ids.bcba!}`);
      const template = await one(sql`select id from app.plan_templates where type = 'progress_report'`);
      const rc = await one(sql`select id from app.regional_centers limit 1`);
    // D-153: this center writes units for all the dates. D-177 below has one that writes them for each month.
    await tx.execute(sql`update app.regional_centers set units_period = 'total' where id = ${rc}`);
      const schedule = async (client: string, offset: number) => {
        const s = await one(sql`insert into app.report_deadlines (client_id, template_id, writer_id, first_due, every_months)
          values (${client}, ${template}, ${ids.bcba!}, current_date + ${offset}::int, 6) returning id`);
        return one(sql`insert into app.reports_due (deadline_id, client_id, due_on) values (${s}, ${client}, current_date + ${offset}::int) returning id`);
      };
      const second = await one(sql`insert into app.clients (first_name, last_name, dob, regional_center_id, bcba_id) values ('Ilse', 'Varga', '2014-04-04', ${rc}, ${ids.bcba}) returning id`);
      const third = await one(sql`insert into app.clients (first_name, last_name, dob, regional_center_id, bcba_id) values ('Tomas', 'Reyes', '2013-03-03', ${rc}, ${ids.bcba}) returning id`);
      return { soon: await schedule(ids.client!, 45), late: await schedule(second, -3), far: await schedule(third, 100) };
    });
    const about = (staffId: string) =>
      withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute<{ kind: string; entity: string; days: number | null; read: boolean }>(
          sql`select kind, entity_id as entity, (detail->>'days')::int as days, read_at is not null as read from app.notifications
              where staff_id = ${staffId} and kind in ('report_due', 'report_late') order by created_at, kind, days desc`,
        ),
      );

    const email = memoryEmail();
    await run(email);
    const expected = [
      { kind: "report_due", entity: due.soon, days: 45, read: false },
      { kind: "report_late", entity: due.late, days: null, read: false },
    ];
    expect((await about(ids.bcba!)).sort((a, b) => a.kind.localeCompare(b.kind))).toEqual(expected);
    expect((await about(ids.lead!)).sort((a, b) => a.kind.localeCompare(b.kind))).toEqual(expected);
    expect(await about(ids.consultant!)).toEqual([]);
    const mail = JSON.stringify(email.sent.filter((m) => m.to === "bea@demo.example.test" || m.to === "lark.lead@demo.example.test"));
    expect(mail).not.toBe("[]");
    for (const secret of ["Nadia", "Quill", "Ilse", "Varga"]) expect(mail).not.toContain(secret);

    // Again: nothing new. Then 20 days left passes the 30-day mark, and the 60-day notice is read.
    await run();
    expect(await about(ids.bcba!)).toHaveLength(2);
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.reports_due set due_on = current_date + 20 where id = ${due.soon}`));
    await run();
    expect((await about(ids.bcba!)).filter((n) => n.entity === due.soon)).toEqual([
      { kind: "report_due", entity: due.soon, days: 45, read: true },
      { kind: "report_due", entity: due.soon, days: 20, read: false },
    ]);

    // RPT-03: a day the agency added, 120 days out, reaches the far report.
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.agency_settings (report_alert_days) values ('{120}') on conflict (tenant_id) do update set report_alert_days = '{120}'`),
    );
    await run();
    expect((await about(ids.bcba!)).filter((n) => n.entity === due.far)).toEqual([{ kind: "report_due", entity: due.far, days: 100, read: false }]);
  });
});

describe("worker notices for units written for each month (AUTH-04, D-177)", () => {
  const options = { staffOrigin: "https://{host}", fieldOrigin: "https://{host}", portalOrigin: "https://{host}", releases: [] };
  const lowFor = async (auth: string) =>
    withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ key: string }>(sql`select dedupe_key as key from app.notifications where kind = 'authorization_units_low' and entity_id = ${auth} and staff_id = ${ids.ops!}`));

  it("AUTH-04 warns when this month is near its units, once a month, and not for units used in other months", async () => {
    const { auth, month } = await withTenant(t.app.db, { tenantId }, async (tx) => {
      const one = async (q: ReturnType<typeof sql>) => (await tx.execute<{ id: string }>(q))[0]!.id;
      const rc = await one(sql`select id from app.regional_centers where units_period = 'month' limit 1`);
      const vs = await one(sql`insert into app.vendor_services (regional_center_id, name, vendor_number, service_code, unit, kind) values (${rc}, 'FBS month', 'PW0002', '048', 'hour', 'fbs') returning id`);
      const client = await one(sql`insert into app.clients (first_name, last_name, dob, regional_center_id, bcba_id) values ('Mona', 'Fixture', '2015-02-02', ${rc}, ${ids.bcba}) returning id`);
      // 10 hours a month, with 40 used over earlier months: all of them still left this month.
      const auth = await one(sql`insert into app.authorizations (client_id, vendor_service_id, number, start_date, end_date, units_authorized, units_used)
        values (${client}, ${vs}, 'M-1', date_trunc('month', current_date)::date - 120, current_date + 90, 10, 40) returning id`);
      const [m] = await tx.execute<{ month: string }>(sql`select to_char(current_date, 'YYYY-MM') as month`);
      return { auth, month: m!.month };
    });
    await runOnce(t.app.db, { email: memoryEmail(), ...options });
    expect(await lowFor(auth)).toEqual([]);

    // 9 of the 10 hours approved this month: under a fifth is left.
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.visits (client_id, staff_id, authorization_id, scheduled_start, scheduled_end, status, units)
        select a.client_id, ${ids.consultant!}, a.id, date_trunc('month', now()) + interval '9 hours', date_trunc('month', now()) + interval '18 hours', 'approved', 9
        from app.authorizations a where a.id = ${auth}`),
    );
    await runOnce(t.app.db, { email: memoryEmail(), ...options });
    await runOnce(t.app.db, { email: memoryEmail(), ...options });
    expect(await lowFor(auth)).toEqual([{ key: `authorization_units_low:${auth}:${month}` }]);
  });
});
