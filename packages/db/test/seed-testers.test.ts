// PLAT-10: the dev seed gives an agency's own testers sign-ins of their own, two for each role, with
// work to look at: consultants with booked visits, a tester BCBA to approve them, parents with plans
// and house managers at a home each. Synthetic data only.
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { createTestDatabase, type TestDatabase } from "../src/testing.ts";
import { seedDev } from "../src/dev-seed/seed.ts";
import { DEV_PORTAL_EMAILS, PORTAL_FAMILY_EMAIL, portalFacilityContact, TESTER_HOUSE_MANAGERS, TESTER_PARENTS, TESTER_STAFF } from "../src/dev-seed/names.ts";
import { CHART_VISITS, fillFamilyCharts } from "../src/dev-seed/family-visits.ts";
import { seedSupervisorVisits } from "../src/dev-seed/supervisor-visits.ts";
import { seedTesters } from "../src/dev-seed/testers.ts";
import { importTenants } from "../src/import-tenants.ts";
import { tenants } from "../src/schema.ts";
import { withTenant } from "../src/tenant.ts";

let db: TestDatabase;
let tk: string;
/** A list for "in (...)". */
const list = (values: readonly string[]) => sql.join(values.map((v) => sql`${v}`), sql`, `);
const run = <T>(query: ReturnType<typeof sql>) => withTenant(db.app.db, { tenantId: tk }, (tx) => tx.execute<T & Record<string, unknown>>(query));

beforeAll(async () => {
  db = await createTestDatabase();
  await importTenants({ ownerUrl: db.ownerUrl, tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  tk = (await db.owner.db.select().from(tenants)).find((r) => r.slug === "tk")!.id;
  await seedDev(db.ownerUrl, db.appUrl, { tk: 40, demo: 4 }, async () => {});
}, 240_000);

afterAll(async () => {
  await db?.drop();
});

describe("VISIT-01 visits on dev", () => {
  it("VISIT-01 no visit is checked into later than now", async () => {
    const [row] = await run<{ ahead: number }>(sql`select count(*)::int as ahead from app.visits where check_in_at > now()`);
    expect(row!.ahead).toBe(0);
  });

  it("VISIT-01 nobody has two visits at once", async () => {
    const clashes = await run<{ who: string; one: string; other: string }>(sql`
      select p.name as who, to_char(a.scheduled_start, 'MM-DD HH24:MI') || to_char(a.scheduled_end, '-HH24:MI ') || a.status as one, to_char(b.scheduled_start, 'HH24:MI') || to_char(b.scheduled_end, '-HH24:MI ') || b.status as other
      from app.visits a join app.visits b on b.staff_id = a.staff_id and b.id > a.id and b.scheduled_start < a.scheduled_end and b.scheduled_end > a.scheduled_start join app.staff p on p.id = a.staff_id
      where a.status not in ('cancelled', 'missed') and b.status not in ('cancelled', 'missed')`);
    expect(clashes.map((c) => ({ ...c }))).toEqual([]);
  });
});

describe("VISIT-31 a supervisor service on dev", () => {
  it("VISIT-31 gives the supervisor's work its own code, with authorizations and this month's visits by BCBAs", async () => {
    const [row] = await run<{ services: number; authorizations: number; visits: number; others: number; clashes: number }>(sql`
      select count(distinct s.id)::int as services, count(distinct a.id)::int as authorizations, count(v.id)::int as visits,
        count(v.id) filter (where not 'bcba' = any (p.roles))::int as others,
        count(v.id) filter (where exists (select 1 from app.visits o where o.id <> v.id and o.staff_id = v.staff_id and o.status <> 'cancelled'
          and o.scheduled_start < v.scheduled_end and o.scheduled_end > v.scheduled_start))::int as clashes
      from app.vendor_services s left join app.authorizations a on a.vendor_service_id = s.id
        left join app.visits v on v.authorization_id = a.id left join app.staff p on p.id = v.staff_id
      where s.service_code = '616'`);
    expect(row!.services).toBeGreaterThan(0);
    expect(row!.authorizations).toBeGreaterThan(1);
    expect(row!.visits).toBeGreaterThan(row!.authorizations);
    expect(row).toMatchObject({ others: 0, clashes: 0 });
    // A second run in the same month adds nothing.
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedSupervisorVisits(tx, "tk"))).toBe(0);
  });
});

describe("PLAT-10 tester sign-ins on dev", () => {
  it("PLAT-10 gives each role two active testers of their own", async () => {
    const rows = await run<{ name: string; email: string; roles: string[]; active: boolean }>(
      sql`select name, email, roles, active from app.staff where email in (${list(TESTER_STAFF.map((p) => p.name.toLowerCase().normalize("NFD").replace(/[^\p{L}\s]/gu, "").replace(/\s+/g, ".") + "@tk.example.org"))}) order by name`,
    );
    expect(rows).toHaveLength(12);
    expect(rows.every((r) => r.active)).toBe(true);
    for (const role of ["owner", "operations", "billing", "bcba", "consultant", "crisis"]) {
      expect(rows.filter((r) => r.roles.includes(role)).length, role).toBe(role === "consultant" ? 4 : 2);
    }
    expect(rows.find((r) => r.name === "Gloria Benítez")).toBeUndefined();
    expect(DEV_PORTAL_EMAILS).toEqual(expect.arrayContaining([...TESTER_PARENTS.map((p) => p.email), ...TESTER_HOUSE_MANAGERS.map((p) => p.email)]));
  });

  it("PLAT-10 books each tester consultant visits ahead at clients their own supervisor, a tester BCBA, oversees", async () => {
    const rows = await run<{ name: string; ahead: number; clients: number; wrong_bcba: number; credentials: number }>(sql`
      select s.name,
        count(v.id) filter (where v.scheduled_start > now() and v.status = 'scheduled')::int as ahead,
        count(distinct v.client_id)::int as clients,
        count(v.id) filter (where c.bcba_id is distinct from s.supervisor_id)::int as wrong_bcba,
        (select count(*)::int from app.credentials cr where cr.staff_id = s.id) as credentials
      from app.staff s
      join app.visits v on v.staff_id = s.id
      join app.clients c on c.id = v.client_id
      where s.name in (${list(TESTER_STAFF.filter((p) => p.roles.includes("consultant")).map((p) => p.name))})
      group by s.id, s.name
      order by s.name`);
    expect(rows).toHaveLength(4);
    for (const r of rows) {
      expect(r.ahead, r.name).toBeGreaterThan(0);
      expect(r.clients, r.name).toBe(2);
      expect(r.wrong_bcba, r.name).toBe(0);
      expect(r.credentials, r.name).toBeGreaterThan(0);
    }
  });

  it("PLAT-10 makes each tester parent a contact with a plan to sign, and each house manager the contact for a home of their own", async () => {
    const parents = await run<{ email: string; waiting: number }>(sql`
      select k.email, count(ps.id) filter (where p.status = 'signing')::int as waiting
      from app.client_contacts k
      left join app.plan_signers ps on ps.contact_id = k.id
      left join app.plans p on p.id = ps.plan_id
      where k.email in (${list(TESTER_PARENTS.map((p) => p.email))}) and k.relationship = 'parent'
      group by k.email order by k.email`);
    expect(parents).toHaveLength(2);
    for (const p of parents) expect(p.waiting, p.email).toBeGreaterThan(0);

    const homes = await run<{ email: string; facility_id: string }>(sql`
      select distinct k.email, c.facility_id
      from app.client_contacts k join app.clients c on c.id = k.client_id
      where k.house_manager and k.archived_at is null and k.email in (${list([portalFacilityContact.email, ...TESTER_HOUSE_MANAGERS.map((p) => p.email)])})`);
    expect(new Set(homes.map((h) => h.email)).size).toBe(3);
    // One home each: nobody shares a home with another house manager.
    expect(new Set(homes.map((h) => h.facility_id)).size).toBe(homes.length);
  });

  it("PLAT-10 adds nothing on the next run", async () => {
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedTesters(tx, "tk"))).toEqual([]);
  });
});

describe("RPT-01 report schedules on dev (D-69)", () => {
  it("RPT-01 gives clients report schedules with reports met, late and still to come", async () => {
    const [counts] = await run<{ schedules: number; met: number; late: number; coming: number }>(sql`
      select (select count(*)::int from app.report_deadlines) as schedules,
        count(*) filter (where d.met_at is not null)::int as met,
        count(*) filter (where d.met_at is null and d.due_on < current_date)::int as late,
        count(*) filter (where d.met_at is null and d.due_on >= current_date)::int as coming
      from app.reports_due d`);
    expect(counts!.schedules).toBeGreaterThan(5);
    expect(counts!.met).toBeGreaterThan(0);
    expect(counts!.late).toBeGreaterThan(0);
    expect(counts!.coming).toBeGreaterThan(0);
  });
});

describe("GOAL-01 goals on dev (D-72)", () => {
  it("GOAL-01 GOAL-02 gives clients goals of each method, with data on their past visits and a changed target", async () => {
    const [counts] = await run<{ goals: number; methods: number; data: number; raised: number; wrong: number }>(sql`
      select (select count(*)::int from app.goals) as goals,
        (select count(distinct method)::int from app.goals) as methods,
        (select count(*)::int from app.visit_goal_data) as data,
        (select count(*)::int from app.goal_changes where kind = 'target') as raised,
        (select count(*)::int from app.visit_goal_data d join app.visits v on v.id = d.visit_id join app.goals g on g.id = d.goal_id where g.client_id <> v.client_id) as wrong`);
    expect(counts!.goals).toBeGreaterThan(5);
    expect(counts!.methods).toBe(4);
    expect(counts!.data).toBeGreaterThan(20);
    expect(counts!.raised).toBeGreaterThan(0);
    expect(counts!.wrong).toBe(0);
  });

  it.each([PORTAL_FAMILY_EMAIL, ...TESTER_PARENTS.map((p) => p.email)])("GOAL-06 gives %s, a family login, goals with visit values to read (D-87)", async (email) => {
    const [f] = await run<{ shown: number; data: number }>(sql`
      with theirs as (select client_id from app.client_contacts where email = ${email} and relationship <> 'facility' and archived_at is null)
      select (select count(*)::int from app.goals g where g.shown_to_family and g.status in ('active', 'met') and g.client_id in (select client_id from theirs)) as shown,
        (select count(*)::int from app.visit_goal_data d join app.goals g on g.id = d.goal_id
          where g.shown_to_family and g.status in ('active', 'met') and g.client_id in (select client_id from theirs)) as data`);
    expect(f!.shown).toBeGreaterThan(0);
    expect(f!.data).toBeGreaterThan(0);
  });
});

describe("CLIENT-09 diagnoses on dev (D-89)", () => {
  it("CLIENT-09 gives most clients a diagnosis, never dated before they were born or after today", async () => {
    const [counts] = await run<{ clients: number; with: number; wrong: number }>(sql`
      select (select count(*)::int from app.clients) as clients,
        (select count(distinct client_id)::int from app.client_diagnoses) as with,
        (select count(*)::int from app.client_diagnoses d join app.clients c on c.id = d.client_id where d.diagnosed_on < c.dob or d.diagnosed_on > current_date) as wrong`);
    expect(counts!.with).toBeGreaterThan(counts!.clients / 2);
    expect(counts!.wrong).toBe(0);
  });
});

describe("GOAL-06 full charts for the portal's family login on dev (D-87)", () => {
  it("GOAL-06 fills a chart with too few visits once, each submitted and approved, and clear of the consultant's other visits", async () => {
    const points = sql`
      select g.id, count(d.id)::int as n
      from app.goals g join app.client_contacts k on k.client_id = g.client_id left join app.visit_goal_data d on d.goal_id = g.id
      where k.email = ${PORTAL_FAMILY_EMAIL} and k.archived_at is null and g.status = 'active' group by g.id`;
    // Dev as it was: only the first two visits have goal data. The rest used hours, which can be
    // nearly all of the authorization, so the count starts again and the new ones have room.
    await withTenant(db.owner.db, { tenantId: tk }, async (tx) => {
      const later = sql`(select v.id from app.visits v join app.client_contacts k on k.client_id = v.client_id where k.email = ${PORTAL_FAMILY_EMAIL} and v.check_in_at is not null order by v.check_in_at offset 2)`;
      await tx.execute(sql`delete from app.visit_goal_data where visit_id in ${later}`);
      await tx.execute(sql`update app.authorizations set units_used = 0 where client_id in (select client_id from app.client_contacts where email = ${PORTAL_FAMILY_EMAIL} and archived_at is null)`);
    });
    const before = await run<{ n: number }>(points);
    expect(before.length).toBeGreaterThan(0);
    expect(before.every((g) => g.n === 2)).toBe(true);

    const made = await withTenant(db.app.db, { tenantId: tk }, (tx) => fillFamilyCharts(tx, "tk", PORTAL_FAMILY_EMAIL));
    expect(made).toBeGreaterThan(0);
    for (const g of await run<{ n: number }>(points)) expect(g.n).toBe(2 + made);
    expect(2 + made).toBeLessThanOrEqual(CHART_VISITS);

    const [odd] = await run<{ unfinished: number; weekend: number; ahead: number; clash: number; outside: number }>(sql`
      with mine as (select distinct v.* from app.visits v join app.visit_goal_data d on d.visit_id = v.id join app.client_contacts k on k.client_id = v.client_id where k.email = ${PORTAL_FAMILY_EMAIL} and v.verification = 'verified')
      select count(*) filter (where status <> 'approved' or submitted_at is null
          or not exists (select 1 from app.approvals p where p.visit_id = mine.id))::int as unfinished,
        count(*) filter (where extract(isodow from scheduled_start) > 5)::int as weekend,
        count(*) filter (where check_out_at > now())::int as ahead,
        count(*) filter (where exists (select 1 from app.visits o where o.staff_id = mine.staff_id and o.id <> mine.id and o.status not in ('cancelled', 'missed')
          and o.scheduled_start < mine.scheduled_end and o.scheduled_end > mine.scheduled_start))::int as clash,
        count(*) filter (where not exists (select 1 from app.authorizations a where a.id = mine.authorization_id and mine.scheduled_start::date between a.start_date and a.end_date))::int as outside
      from mine`);
    expect(odd).toEqual({ unfinished: 0, weekend: 0, ahead: 0, clash: 0, outside: 0 });
  });

  it("GOAL-06 adds no visit to a full chart", async () => {
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => fillFamilyCharts(tx, "tk", PORTAL_FAMILY_EMAIL))).toBe(0);
  });
});

describe("SUP-01 supervision on dev (D-71)", () => {
  it("SUP-01 SUP-03 logs individual and group supervision for consultants, some with a client observed", async () => {
    const [counts] = await run<{ logs: number; groups: number; notes: number; outside: number; people: number }>(sql`
      select (select count(*)::int from app.supervisions) as logs,
        (select count(*)::int from app.supervisions where kind = 'group') as groups,
        (select count(*)::int from app.supervision_notes where client_id is not null) as notes,
        (select count(*)::int from app.supervision_people p join app.supervisions v on v.id = p.supervision_id join app.staff s on s.id = p.staff_id where s.supervisor_id is distinct from v.supervisor_id) as outside,
        (select count(distinct staff_id)::int from app.supervision_people) as people`);
    expect(counts!.logs).toBeGreaterThan(10);
    expect(counts!.groups).toBeGreaterThan(0);
    expect(counts!.notes).toBeGreaterThan(0);
    expect(counts!.people).toBeGreaterThan(2);
    // Each supervision is led by the people's own supervisor.
    expect(counts!.outside).toBe(0);
  });
});

describe("PTO-04 time off on dev", () => {
  it("PTO-04 seeds made-up time off in every state but taken back, and only once", async () => {
    const rows = await run<{ status: string; n: number }>(sql`select status, count(*)::int as n from app.time_off group by status order by status`);
    expect(rows.map((r) => r.status)).toEqual(["approved", "declined", "requested"]);
    const { seedTimeOff } = await import("../src/dev-seed/time-off.ts");
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedTimeOff(tx, "tk"))).toBe(0);
  });
});
