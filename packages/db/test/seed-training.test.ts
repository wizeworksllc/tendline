// LMS-02: the dev seed gives staff synthetic courses, so My training has a
// course in each state to look at. PORTAL-04: the portal's facility contact is
// a house manager at a home, with staff, courses and a shift roster.
// CONTENT-02: facility staff get guides. Synthetic data only.
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { createTestDatabase, type TestDatabase } from "../src/testing.ts";
import { seedDev } from "../src/dev-seed/seed.ts";
import { FIELD_LOGIN, portalFacilityContact, portalHouseStaff, REVIEW_LOGIN, TRAINING_LOGIN } from "../src/dev-seed/names.ts";
import { seedHouse, seedPortal } from "../src/dev-seed/portal.ts";
import { refreshFacilityGuides, seedFacilityGuides } from "../src/dev-seed/content.ts";
import { seedFieldDay } from "../src/dev-seed/field.ts";
import { changedOnScreens, seedCourseDraft } from "../src/dev-seed/built-courses.ts";
import { seedStaffTraining } from "../src/dev-seed/training.ts";
import { importTenants } from "../src/import-tenants.ts";
import { clientContacts, tenants } from "../src/schema.ts";
import { withTenant } from "../src/tenant.ts";

let db: TestDatabase;
let tk: string;

beforeAll(async () => {
  db = await createTestDatabase();
  await importTenants({ ownerUrl: db.ownerUrl, tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  tk = (await db.owner.db.select().from(tenants)).find((r) => r.slug === "tk")!.id;
  await seedDev(db.ownerUrl, db.appUrl, { tk: 6, demo: 4 }, async () => {});
}, 180_000);

afterAll(async () => {
  await db?.drop();
});

describe("LMS-02 synthetic staff training", () => {
  it("LMS-02 gives the training consultant one course not started, one part done and one finished", async () => {
    const rows = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ key: string; lessons: number; done: number; finished: boolean }>(sql`
        select c.key,
          (select count(*)::int from app.course_lessons l where l.course_id = c.id and l.archived_at is null) as lessons,
          (select count(*)::int from app.lesson_completions lc where lc.enrollment_id = e.id) as done,
          e.completed_at is not null as finished
        from app.course_enrollments e
        join app.courses c on c.id = e.course_id
        join app.staff s on s.id = e.staff_id
        where s.name = ${TRAINING_LOGIN}
        order by c.key`),
    );
    expect(rows.map((r) => ({ ...r }))).toEqual([
      { key: "de-escalation-basics", lessons: 3, done: 0, finished: false },
      { key: "home-visit-safety", lessons: 2, done: 2, finished: true },
      { key: "parent-training", lessons: 4, done: 2, finished: false },
    ]);
  });

  it("LMS-02 gives nothing again on a second run, so progress made since is kept", async () => {
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedStaffTraining(tx))).toBe(0);
  });
});

describe("LMS-05 a course being written", () => {
  it("LMS-05 the agency has one draft with things to finish, made once", async () => {
    const rows = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ title: string; lessons: number }>(sql`
        select c.title ->> 'en' as title, jsonb_array_length(d.doc -> 'lessons') as lessons from app.course_drafts d join app.courses c on c.id = d.course_id where c.published_at is null`),
    );
    expect(rows.map((r) => ({ ...r }))).toEqual([{ title: "Morning routines at home", lessons: 3 }]);
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedCourseDraft(tx, tk))).toBe(0);
  });

  it("LMS-05 a course changed on the screens is not loaded over by the next seed", async () => {
    const changed = () => withTenant(db.app.db, { tenantId: tk }, (tx) => changedOnScreens(tx, "home-visit-safety"));
    expect(await changed()).toBe(false);
    await withTenant(db.app.db, { tenantId: tk }, (tx) => tx.execute(sql`update app.courses set archived_at = now() where key = 'home-visit-safety'`));
    expect(await changed()).toBe(true);
    await withTenant(db.app.db, { tenantId: tk }, (tx) => tx.execute(sql`update app.courses set archived_at = null where key = 'home-visit-safety'`));
  });
});

describe("PLAT-08 page review consultant", () => {
  it("PLAT-08 gives the page review consultant a facility session today, ahead and not checked in", async () => {
    const rows = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ status: string; checked_in: boolean; facility: string }>(sql`
        select fs.status, fs.check_in_at is not null as checked_in, f.name as facility
        from app.facility_sessions fs
        join app.facilities f on f.id = fs.facility_id
        join app.staff s on s.id = fs.staff_id
        where s.name = ${REVIEW_LOGIN} and fs.scheduled_start::date = current_date`),
    );
    expect(rows.length).toBe(1);
    expect({ ...rows[0] }).toMatchObject({ status: "scheduled", checked_in: false });
  });

  it("PLAT-08 adds nothing on a second run", async () => {
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedFieldDay(tx, "tk", REVIEW_LOGIN, { visitNow: false, place: 2 }))).toBe(0);
  });
});

describe("VISIT-01 the browser tests' consultant", () => {
  it("VISIT-01 has a day with no two bookings at once, and gets nothing more on a second run", async () => {
    const overlaps = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute(sql`
        select a.id from app.visits a join app.visits b on b.staff_id = a.staff_id and b.id > a.id and b.scheduled_start < a.scheduled_end and b.scheduled_end > a.scheduled_start
        join app.staff s on s.id = a.staff_id
        where s.name = ${FIELD_LOGIN} and a.scheduled_start::date = current_date and a.status <> 'cancelled' and b.status <> 'cancelled'`),
    );
    expect(overlaps.length).toBe(0);
    // Both runs at one moment (a transaction has one now()): a minute later there can be room for a visit under way.
    const again = await withTenant(db.app.db, { tenantId: tk }, async (tx) => {
      await seedFieldDay(tx, "tk");
      return seedFieldDay(tx, "tk");
    });
    expect(again).toBe(0);
  });
});

describe("PORTAL-04 house manager", () => {
  const her = portalFacilityContact.email;
  /** The facilities her open contact rows are at, with how many rows and residents each. */
  const homeOf = () =>
    withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ facility_id: string; type: string; rows: number; residents: number }>(sql`
        select c.facility_id, f.type, count(*)::int as rows, count(distinct c.id)::int as residents
        from app.client_contacts k join app.clients c on c.id = k.client_id join app.facilities f on f.id = c.facility_id
        where k.email = ${her} and k.archived_at is null
        group by c.facility_id, f.type`),
    );

  it("PORTAL-04 her residents live in one home, a group home or supported living, never a day program", async () => {
    const homes = await homeOf();
    expect(homes).toHaveLength(1);
    expect(["group_home", "supported_living"]).toContain(homes[0]!.type);
    expect(homes[0]!.rows).toBe(homes[0]!.residents);
  });

  it("PORTAL-04 marks the facility contact house manager, also where an earlier seed left her unmarked", async () => {
    await withTenant(db.app.db, { tenantId: tk }, (tx) => tx.update(clientContacts).set({ houseManager: false }).where(eq(clientContacts.email, her)));
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedHouse(tx))).toBeGreaterThan(0);
    const rows = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ house_manager: boolean }>(sql`select house_manager from app.client_contacts where email = ${her}`),
    );
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.every((r) => r.house_manager)).toBe(true);
  });

  it("PORTAL-04 gives her home four staff on each of her residents, and nobody else a house manager mark", async () => {
    const rows = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ email: string | null; residents: number; managers: number }>(sql`
        select k.email, count(*)::int as residents, count(*) filter (where k.house_manager)::int as managers
        from app.client_contacts k
        where k.client_id in (select client_id from app.client_contacts where email = ${her}) and k.relationship = 'facility'
        group by k.email order by k.email`),
    );
    // A resident can also have the general seed's place contact (a day program, say), which has no
    // email and so no portal sign-in. Which residents get one depends on row order, so it is left out.
    const people = rows.filter((r) => r.email !== null);
    const residents = people.find((r) => r.email === her)!.residents;
    expect(people.map((r) => r.email).sort()).toEqual([her, ...portalHouseStaff.map((p) => p.email)].sort());
    expect(people.every((r) => r.residents === residents)).toBe(true);
    expect(rows.filter((r) => r.managers > 0).map((r) => r.email)).toEqual([her]);
  });

  it("PORTAL-04 gives her the staff course De-escalation basics, never Parent training, and her staff the same in each state", async () => {
    const rows = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ email: string; key: string; done: number; finished: boolean }>(sql`
        select k.email, c.key, (select count(*)::int from app.lesson_completions l where l.enrollment_id = e.id) as done, e.completed_at is not null as finished
        from app.course_enrollments e
        join app.courses c on c.id = e.course_id
        join app.client_contacts k on k.id = e.contact_id
        where k.email like '%@facility.example.test'
        order by k.email, c.key`),
    );
    expect(rows.map((r) => ({ ...r }))).toEqual(
      [
        { email: her, key: "de-escalation-basics", done: 1, finished: false },
        { email: portalHouseStaff[0].email, key: "de-escalation-basics", done: 3, finished: true },
        { email: portalHouseStaff[1].email, key: "de-escalation-basics", done: 2, finished: false },
        { email: portalHouseStaff[2].email, key: "de-escalation-basics", done: 0, finished: false },
        { email: portalHouseStaff[3].email, key: "de-escalation-basics", done: 3, finished: true },
      ].sort((a, b) => a.email.localeCompare(b.email) || a.key.localeCompare(b.key)),
    );
  });

  it("PORTAL-04 fills the roster round the clock from yesterday to a week ahead, someone on now and nobody twice at once", async () => {
    const [r] = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ week: number; now: number; clashes: number; people: number }>(sql`
        select
          (select count(*)::int from app.facility_shifts where starts_at::date between current_date and current_date + 6) as week,
          (select count(*)::int from app.facility_shifts where starts_at <= now() and ends_at > now()) as now,
          (select count(*)::int from app.facility_shifts a join app.facility_shifts b
             on a.contact_id = b.contact_id and a.id < b.id and a.starts_at < b.ends_at and b.starts_at < a.ends_at) as clashes,
          (select count(distinct contact_id)::int from app.facility_shifts) as people`),
    );
    expect({ ...r }).toEqual({ week: 21, now: 1, clashes: 0, people: portalHouseStaff.length });
  });

  it("PORTAL-04 adds nothing on a second run, so a reviewer's changes are kept", async () => {
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedHouse(tx))).toBe(0);
  });

  it("PORTAL-04 ends the Parent training an earlier seed gave her, once, and leaves a family's", async () => {
    const [family] = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ id: string }>(sql`select id from app.client_contacts where relationship <> 'facility' and archived_at is null order by created_at, id limit 1`),
    );
    const open = () =>
      withTenant(db.app.db, { tenantId: tk }, async (tx) =>
        (
          await tx.execute<{ who: string }>(sql`
            select case when k.email = ${her} then 'her' else 'family' end as who from app.course_enrollments e
            join app.client_contacts k on k.id = e.contact_id join app.courses c on c.id = e.course_id
            where c.key = 'parent-training' and e.ended_at is null and (k.email = ${her} or k.id = ${family!.id}) order by who`)
        ).map((r) => r.who),
      );
    // As dev was: she and a family both have Parent training.
    await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute(sql`
        insert into app.course_enrollments (course_id, client_id, contact_id)
        select c.id, k.client_id, k.id from app.courses c, app.client_contacts k
        where c.key = 'parent-training' and k.id in (
          (select id from app.client_contacts where email = ${her} and archived_at is null order by created_at limit 1), ${family!.id})`),
    );
    expect(await open()).toEqual(["family", "her"]);
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedHouse(tx))).toBe(1);
    expect(await open()).toEqual(["family"]);
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedHouse(tx))).toBe(0);
  });

  it("PORTAL-04 moves her from a day program an earlier seed gave her to a home, once, with her staff, courses and roster", async () => {
    const [before] = await homeOf();
    // As dev was: her place is a day program, and the agency's other clients live nowhere in particular.
    await withTenant(db.app.db, { tenantId: tk }, async (tx) => {
      await tx.execute(sql`update app.facilities set type = 'day_program' where id = ${before!.facility_id}`);
      await tx.execute(sql`update app.clients set facility_id = null where facility_id is distinct from ${before!.facility_id}`);
    });
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedPortal(tx, "tk"))).toBeGreaterThan(0);

    const after = await homeOf();
    expect(after).toHaveLength(1);
    expect(after[0]!.facility_id).not.toBe(before!.facility_id);
    expect(["group_home", "supported_living"]).toContain(after[0]!.type);
    expect(after[0]!.rows).toBe(after[0]!.residents);
    const [r] = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
      tx.execute<{ open_at_old: number; staff_rows: number; courses: number; old_shifts: number; week: number }>(sql`
        select
          (select count(*)::int from app.client_contacts k join app.clients c on c.id = k.client_id
             where c.facility_id = ${before!.facility_id} and k.email like '%@facility.example.test' and k.archived_at is null) as open_at_old,
          (select count(*)::int from app.client_contacts k join app.clients c on c.id = k.client_id
             where c.facility_id = ${after[0]!.facility_id} and k.email in (${sql.join(portalHouseStaff.map((p) => sql`${p.email}`), sql`, `)}) and k.archived_at is null) as staff_rows,
          (select count(*)::int from app.course_enrollments e join app.client_contacts k on k.id = e.contact_id
             where k.email like '%@facility.example.test' and e.ended_at is null) as courses,
          (select count(*)::int from app.facility_shifts where facility_id = ${before!.facility_id}) as old_shifts,
          (select count(*)::int from app.facility_shifts where facility_id = ${after[0]!.facility_id} and starts_at::date between current_date and current_date + 6) as week`),
    );
    expect({ ...r }).toEqual({ open_at_old: 0, staff_rows: portalHouseStaff.length * after[0]!.residents, courses: 5, old_shifts: 0, week: 21 });

    // The next release's seed finds her at home and changes nothing.
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedPortal(tx, "tk"))).toBe(0);
    expect(await homeOf()).toEqual(after);
  });
});

describe("CONTENT-02 guides for facility staff", () => {
  it("CONTENT-02 gives facility staff three live guides, once", async () => {
    const guides = () =>
      withTenant(db.app.db, { tenantId: tk }, (tx) =>
        tx.execute<{ title: string }>(sql`
          select v.title_en as title from app.content_items i join app.content_versions v on v.item_id = i.id and v.version = i.live_version
          where i.kind = 'article' and 'facility' = any(i.audience::text[]) and i.publish_at <= now() order by v.title_en`),
      );
    expect((await guides()).map((g) => g.title)).toEqual(["Adding a shift", "Using the crisis line", "When a plan changes"]);
    expect(await withTenant(db.app.db, { tenantId: tk }, (tx) => seedFacilityGuides(tx))).toBe(0);
    expect(await guides()).toHaveLength(3);
  });

  it("CONTENT-02 PLAT-08 puts a guide's current words live as its next version where older words are live, once", async () => {
    const refresh = () => withTenant(db.app.db, { tenantId: tk }, (tx) => refreshFacilityGuides(tx));
    const shift = async () => {
      const [r] = await withTenant(db.app.db, { tenantId: tk }, (tx) =>
        tx.execute<{ id: string; version: number; body: string; body_es: string }>(sql`
          select i.id, i.live_version as version, v.body_en::text as body, v.body_es::text as body_es
          from app.content_items i join app.content_versions v on v.item_id = i.id and v.version = i.live_version
          where v.title_en = 'Adding a shift'`),
      );
      return r!;
    };
    const now = await shift();
    expect(now.body).toContain("choose Add shift.");
    expect(now.body).toContain("Ask the office");
    expect(now.body_es).toContain("elija Agregar turno.");
    expect(now.body_es).toContain("Pida a la oficina");
    // PORTAL-04 (page review P09): the form has no home field and says when the shift ends; the roster has four views.
    expect(now.body).not.toContain("the home,");
    expect(now.body).toContain("says when the shift ends");
    expect(now.body).toContain("Month, Week, Day and List");
    expect(now.body_es).not.toContain("la casa,");
    expect(now.body_es).toContain("dice cuándo termina el turno");
    expect(now.body_es).toContain("Mes, Semana, Día y Lista");
    expect(await refresh()).toBe(0);

    // Dev before the button was renamed: the old words are live. A version never changes, so they go in as a new one.
    await withTenant(db.app.db, { tenantId: tk }, async (tx) => {
      await tx.execute(sql`insert into app.content_versions (item_id, version, title_en, body_en, title_es, body_es)
        select item_id, version + 1, title_en, replace(body_en::text, 'Add shift.', 'Add a shift.')::jsonb, title_es, body_es
        from app.content_versions where item_id = ${now.id} and version = ${now.version}`);
      await tx.execute(sql`update app.content_items set version = version + 1, live_version = live_version + 1 where id = ${now.id}`);
    });
    expect((await shift()).body).toContain("choose Add a shift.");

    expect(await refresh()).toBe(1);
    const after = await shift();
    expect(after.version).toBe(now.version + 2);
    expect(after.body).toContain("choose Add shift.");
    expect(await refresh()).toBe(0);
  });
});
