// LMS-10, LMS-11 (D-118): Tendline's own courses, built in the console and sent to
// agencies. Operators read; platform admins build and send. Counts are made in each
// agency's own scope, one agency at a time, and never carry a person's name or answers.
import { Hono, type Context } from "hono";
import { sql } from "drizzle-orm";
import { givenBySelf, operatorEvents, platformCourses, syncPlatformCourses, tenants, withOperator, withTenant, type Db, type Tx } from "@tendline/db";
import type { StorageAdapter } from "@tendline/adapter-storage";
import {
  STAFF_ROLES,
  type CourseDoc,
  type Operator,
  type OperatorEventAction,
  type OperatorEventDetail,
  type PlatformCourseAgency,
  type PlatformCourseCount,
  type PlatformCourseDetail,
  type PlatformCourseReach,
  type PlatformCourseRow,
  type PlatformCourses,
  type PlatformCourseSent,
  type StaffRole,
  type TenantRef,
} from "@tendline/contracts";
import { gapsOf, liveLessons, statusOf } from "@tendline/domain";
import { recordError } from "@tendline/telemetry";
import { asObj, Forbidden } from "./content.ts";
import { builderRoutes, courseSummary } from "./course-builder.ts";
import { answer, courseOf, Missing, NO_COURSE, param, Refused, type Desk } from "./course-desk.ts";
import { UUID } from "./http.ts";
import { Invalid } from "./parse.ts";

type PlatformEnv = { Variables: { operator: Operator } };
type C = Context<PlatformEnv>;
type Row = { id: string; draft: CourseDoc | null; live: CourseDoc | null; retired: boolean; all_agencies: boolean; staff_roles: StaffRole[]; changed_at: string; changed_by: string | null; published_at: string | null };
/** One agency's numbers for one course: its copy, and the people who have it. */
type Numbers = { course: string; sent: boolean; sent_at: string; assigned: number; finished: number };

const iso = (v: string | Date) => new Date(v).toISOString();
/** The agencies a course can reach: setting up or active. A suspended one gets it when it is back. */
const working = sql`${tenants.status} in ('onboarding', 'active')`;

const listed = (v: string | undefined) => (v ? v.split(",") : []);
function reachOf(raw: { allAgencies?: unknown; agencyIds?: unknown; staffRoles?: unknown }): PlatformCourseReach {
  const ids = Array.isArray(raw.agencyIds) ? raw.agencyIds : [];
  const roles = Array.isArray(raw.staffRoles) ? raw.staffRoles : [];
  if (!ids.every((x): x is string => typeof x === "string" && UUID.test(x))) throw new Invalid("Choose the agencies from the list");
  if (!roles.every((x): x is StaffRole => STAFF_ROLES.includes(x as StaffRole))) throw new Invalid("Choose the roles from the list");
  return { allAgencies: raw.allAgencies === true, agencyIds: [...new Set(ids)], staffRoles: STAFF_ROLES.filter((x) => roles.includes(x)) };
}

export function platformCourseRoutes(db: Db, storage: StorageAdapter) {
  const r = new Hono<PlatformEnv>();
  const asOperator = <T>(c: C, fn: (tx: Tx) => Promise<T>) => withOperator(db, c.var.operator.id, fn);
  const isAdmin = (c: C) => c.var.operator.roles.includes("platform_admin");
  const adminsOnly = (c: C) => {
    if (!isAdmin(c)) throw new Forbidden("Only a platform admin can change courses");
  };
  const event = (tx: Tx, c: C, action: OperatorEventAction, tenantId: string | null, detail: OperatorEventDetail) =>
    tx.insert(operatorEvents).values({ operatorId: c.var.operator.id, action, tenantId, detail });

  // ------------------------------------------------------------ each agency

  const agencies = (tx: Tx): Promise<TenantRef[]> => tx.select({ id: tenants.id, slug: tenants.slug, name: tenants.name }).from(tenants).where(working).orderBy(tenants.name);
  /** What each agency has of these courses. */
  async function numbersOf(list: TenantRef[]): Promise<Map<string, Numbers[]>> {
    const out = new Map<string, Numbers[]>();
    for (const t of list) {
      const rows = await withTenant(db, { tenantId: t.id }, (tx) =>
        tx.execute<Numbers>(sql`
          select c.platform_course_id as course, c.archived_at is null as sent, c.published_at as sent_at,
            count(e.id)::int as assigned, count(e.completed_at)::int as finished
          from app.courses c left join app.course_enrollments e on e.course_id = c.id and e.ended_at is null
          where c.platform_course_id is not null group by c.id`),
      );
      out.set(t.id, [...rows]);
    }
    return out;
  }

  /** Brings agencies up to date now. One that cannot be reached gets it from the worker within minutes. */
  async function sync(ids: string[]): Promise<PlatformCourseSent> {
    const out: PlatformCourseSent = { agencies: 0, people: 0, late: 0 };
    for (const id of ids) {
      try {
        out.people += (await syncPlatformCourses(db, id)).people;
        out.agencies += 1;
      } catch (e) {
        out.late += 1;
        recordError(e, "POST /platform/courses sync");
      }
    }
    return out;
  }
  const syncAll = async (c: C) => sync((await asOperator(c, agencies)).map((t) => t.id));

  // ------------------------------------------------------- building a course

  function deskOf(c: C, tx: Tx): Desk {
    const store = platformCourses(tx, c.var.operator.id);
    const name = async (id: string) => {
      const course = await store.load(id);
      return (course?.live ?? course?.draft)?.title.en ?? "";
    };
    return {
      store,
      // TEN-06: a draft saves as it is typed, so work on one course is one row in ten minutes. What reaches agencies is settled, below.
      log: async (id, what) => {
        if (what === "view") return;
        const [had] = await tx.execute<{ id: string }>(sql`
          select id from ${operatorEvents} where action = 'course_edited' and operator_id = ${c.var.operator.id} and detail->>'courseId' = ${id}
             and at >= now() - interval '10 minutes' limit 1`);
        if (!had) await event(tx, c, "course_edited", null, { course: await name(id), courseId: id });
      },
      warn: async () => [],
      live: async (course) => (course.live ? liveLessons(course.live, await store.files(course.id)) : []),
      people: async (id) => {
        const rows = [...(await numbersOf(await agencies(tx))).values()].flat().filter((x) => x.course === id && x.sent);
        const finished = rows.reduce((n, x) => n + x.finished, 0);
        return { finished, taking: rows.reduce((n, x) => n + x.assigned, 0) - finished };
      },
      publish: async (course) => {
        await tx.execute(sql`
          update platform.courses set live = draft, draft = null, version = version + 1, published_at = now(), published_by = ${c.var.operator.id}, updated_at = now(), updated_by = ${c.var.operator.id}
          where id = ${course.id}`);
      },
      settled: async (id, what) => {
        await event(tx, c, `course_${what}`, null, { course: await name(id) });
      },
    };
  }

  r.route(
    "/",
    builderRoutes<PlatformEnv>({
      storage,
      owner: () => null,
      build: async (c, fn) => {
        adminsOnly(c);
        return asOperator(c, (tx) => fn(deskOf(c, tx)));
      },
      read: (c, fn) => asOperator(c, (tx) => fn(deskOf(c, tx), isAdmin(c))),
      after: async (c) => {
        await syncAll(c);
      },
    }),
  );

  // ---------------------------------------------------------------- reading

  const COLUMNS = sql`c.id, c.draft, c.live, c.retired_at is not null as retired, c.all_agencies, c.staff_roles, c.updated_at as changed_at, o.name as changed_by, c.published_at`;
  const FROM = sql`platform.courses c left join platform.operators o on o.id = c.updated_by`;

  r.get("/", async (c) => {
    const { rows, list, files } = await asOperator(c, async (tx) => {
      const rows = [...(await tx.execute<Row>(sql`select ${COLUMNS} from ${FROM} order by lower(coalesce(c.live, c.draft) -> 'title' ->> 'en')`))];
      const store = platformCourses(tx, c.var.operator.id);
      const files = new Map<string, Awaited<ReturnType<typeof store.files>>>();
      for (const x of rows) files.set(x.id, await store.files(x.id));
      return { rows, list: await agencies(tx), files };
    });
    const numbers = [...(await numbersOf(list)).values()].flat();
    const items = rows.map((x): PlatformCourseRow => {
      const doc = (x.live ?? x.draft)!;
      const mine = numbers.filter((n) => n.course === x.id && n.sent);
      const lessons = liveLessons(doc, files.get(x.id)!);
      return {
        id: x.id,
        title: doc.title,
        summary: courseSummary(doc.summary),
        status: statusOf(x),
        staffRoles: x.staff_roles,
        agencies: mine.length,
        assigned: mine.reduce((n, y) => n + y.assigned, 0),
        finished: mine.reduce((n, y) => n + y.finished, 0),
        lessons: lessons.length,
        minutes: lessons.reduce((n, l) => n + (l.minutes ?? 0), 0),
        unfinished: x.draft ? new Set(gapsOf(x.draft, files.get(x.id)!).filter((g) => g.must).map((g) => g.lessonId)).size : 0,
        changedAt: iso(x.changed_at),
        changedBy: x.changed_by,
      };
    });
    return c.json({ items, agencies: list.length } satisfies PlatformCourses);
  });

  const rowOf = async (tx: Tx, id: string): Promise<Row> => {
    const [row] = UUID.test(id) ? await tx.execute<Row>(sql`select ${COLUMNS} from ${FROM} where c.id = ${id}`) : [];
    if (!row) throw new Missing(NO_COURSE);
    return row;
  };
  /** Each agency, and whether the course is meant for it. */
  const meantFor = (tx: Tx, id: string) =>
    tx.execute<TenantRef & Record<string, unknown> & { meant: boolean }>(sql`
      select t.id, t.slug, t.name, coalesce(x.sent, c.all_agencies) as meant
      from platform.tenants t cross join platform.courses c left join platform.course_tenants x on x.course_id = c.id and x.tenant_id = t.id
      where c.id = ${id} and t.status in ('onboarding', 'active') order by t.name`);

  async function detailOf(c: C, id: string): Promise<PlatformCourseDetail> {
    const { row, meant, files } = await asOperator(c, async (tx) => ({ row: await rowOf(tx, id), meant: [...(await meantFor(tx, id))], files: await platformCourses(tx, c.var.operator.id).files(id) }));
    const numbers = await numbersOf(meant);
    const done = new Map<string, number>();
    const list: PlatformCourseAgency[] = [];
    for (const t of meant) {
      const n = numbers.get(t.id)!.find((x) => x.course === id);
      list.push({ tenant: { id: t.id, slug: t.slug, name: t.name }, sent: t.meant && !!row.live, sentAt: n ? iso(n.sent_at) : null, assigned: n?.sent ? n.assigned : 0, finished: n?.sent ? n.finished : 0 });
      if (!n?.sent) continue;
      const rows = await withTenant(db, { tenantId: t.id }, (tx) =>
        tx.execute<{ key: string; n: number }>(sql`
          select l.key, count(*)::int as n from app.lesson_completions d
          join app.course_lessons l on l.id = d.lesson_id and l.archived_at is null
          join app.courses c on c.id = l.course_id and c.platform_course_id = ${id}
          join app.course_enrollments e on e.id = d.enrollment_id and e.ended_at is null
          group by l.key`),
      );
      for (const x of rows) done.set(x.key, (done.get(x.key) ?? 0) + x.n);
    }
    const doc = (row.live ?? row.draft)!;
    return {
      id,
      title: doc.title,
      summary: courseSummary(doc.summary),
      status: statusOf(row),
      published: !!row.live,
      publishedAt: row.published_at && iso(row.published_at),
      reach: { allAgencies: row.all_agencies, agencyIds: meant.filter((t) => t.meant).map((t) => t.id), staffRoles: row.staff_roles },
      agencies: list,
      lessons: liveLessons(doc, files).map((l) => ({ id: l.id, position: l.position, kind: l.kind, title: l.title, minutes: l.minutes, questions: l.quiz.length, done: done.get(l.id) ?? 0 })),
      assigned: list.reduce((n, x) => n + x.assigned, 0),
    };
  }
  r.get("/:id", (c) => answer(c, async () => c.json(await detailOf(c, param(c, "id")))));

  // -------------------------------------------------------- who gets a course

  // How many people would get it by themselves, for the choice on the screen.
  r.get("/:id/reach", (c) =>
    answer(c, async () => {
      const id = param(c, "id");
      const asked = reachOf({ allAgencies: c.req.query("all") === "1", agencyIds: listed(c.req.query("agencies")), staffRoles: listed(c.req.query("roles")) });
      const list = await asOperator(c, async (tx) => {
        await rowOf(tx, id);
        return (await agencies(tx)).filter((t) => asked.allAgencies || asked.agencyIds.includes(t.id));
      });
      let people = 0;
      for (const t of asked.staffRoles.length ? list : []) {
        people += await withTenant(db, { tenantId: t.id }, async (tx) => {
          const [mine] = await tx.execute<{ id: string }>(sql`select id from app.courses where platform_course_id = ${id}`);
          return (await tx.execute(givenBySelf(mine?.id ?? null, asked.staffRoles))).length;
        });
      }
      return c.json({ people, agencies: list.length } satisfies PlatformCourseCount);
    }),
  );

  /** Saves who gets it. Turning on "every agency" sends it to one that was taken off before too. */
  async function saveReach(tx: Tx, c: C, id: string, next: PlatformCourseReach): Promise<void> {
    const course = await courseOf(deskOf(c, tx), id, true);
    if (course.retired) throw new Refused("This course is retired. Put it back first");
    const was = await rowOf(tx, id);
    // Nobody has a draft yet, so choosing who will get it is work on the course; a live one logs each sending below.
    if (!course.live) await deskOf(c, tx).log(id, "update", { reach: true });
    if (!next.allAgencies || !was.all_agencies) await tx.execute(sql`delete from platform.course_tenants where course_id = ${id}`);
    if (!next.allAgencies) {
      for (const t of next.agencyIds) await tx.execute(sql`insert into platform.course_tenants (course_id, tenant_id, sent, by) values (${id}, ${t}, true, ${c.var.operator.id})`);
    }
    await tx.execute(sql`update platform.courses set all_agencies = ${next.allAgencies}, staff_roles = ${`{${next.staffRoles.join(",")}}`}::text[], updated_at = now(), updated_by = ${c.var.operator.id} where id = ${id}`);
    if (course.live) await event(tx, c, "course_sent", null, { course: course.live.title.en, agencies: next.allAgencies ? (await agencies(tx)).length : next.agencyIds.length });
  }
  r.put("/:id/reach", (c) =>
    answer(c, async () => {
      adminsOnly(c);
      const next = reachOf(asObj(await c.req.json().catch(() => null)));
      if (!next.allAgencies && !next.agencyIds.length) throw new Invalid("Choose at least one agency, or every agency");
      await asOperator(c, (tx) => saveReach(tx, c, param(c, "id"), next));
      return c.json(await syncAll(c));
    }),
  );

  /** Sends the course to one agency, or takes it back from one. What people finished stays on record. */
  const one = (c: C, sent: boolean) =>
    answer(c, async () => {
      adminsOnly(c);
      const [id, tenantId] = [param(c, "id"), param(c, "tenantId")];
      await asOperator(c, async (tx) => {
        const course = await courseOf(deskOf(c, tx), id, true);
        if (!course.live || course.retired) throw new Refused("Publish this course before you send it");
        const [t] = UUID.test(tenantId) ? await tx.select({ id: tenants.id }).from(tenants).where(sql`${tenants.id} = ${tenantId} and ${working}`) : [];
        if (!t) throw new Missing("No agency with that ID");
        await tx.execute(sql`
          insert into platform.course_tenants (course_id, tenant_id, sent, by) values (${id}, ${tenantId}, ${sent}, ${c.var.operator.id})
          on conflict (course_id, tenant_id) do update set sent = excluded.sent, at = now(), by = excluded.by`);
        await event(tx, c, sent ? "course_sent" : "course_taken_back", tenantId, { course: course.live.title.en });
      });
      await sync([tenantId]);
      return c.json(await detailOf(c, id));
    });
  r.post("/:id/agencies/:tenantId/send", (c) => one(c, true));
  r.post("/:id/agencies/:tenantId/take-back", (c) => one(c, false));

  return r;
}
