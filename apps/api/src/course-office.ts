// LMS-05, LMS-08 (D-118): the agency's own courses, built in the office app. Owner and
// Operations build them; a BCBA does when the agency allows it. Everyone else who may
// read courses sees the published ones only.
import type { Context } from "hono";
import { sql } from "drizzle-orm";
import { agencyCourses, auditEvents, courseDrafts, courseFiles, courseLessons, courses, liveLessonOf, publishAgencyCourse, staff, withTenant, type Db, type Tx } from "@tendline/db";
import type { StorageAdapter } from "@tendline/adapter-storage";
import { ROLE_ACCESS, type CourseDoc, type Courses, type CourseSummary, type StaffRole } from "@tendline/contracts";
import { docOf, gapsOf, lengthOf, statusOf, type CourseFileFacts } from "@tendline/domain";
import { audit } from "./audit.ts";
import { clientWarnings, Forbidden } from "./content.ts";
import { builderRoutes, courseSummary } from "./course-builder.ts";
import type { Desk } from "./course-desk.ts";
import { agencyRules } from "./holidays.ts";
import { type Env, zoneOf } from "./http.ts";
import { dayOf } from "./time.ts";

/** May this person build courses? A role with the whole right may; one with it for their own clients needs the setting. */
export async function canBuild(c: Context<Env>, tx: Tx): Promise<boolean> {
  const writes = (r: StaffRole) => ROLE_ACCESS.training[r]?.can.includes("write") ?? false;
  if (c.var.roles.some((r) => writes(r) && !ROLE_ACCESS.training[r]?.scope)) return true;
  return c.var.roles.some(writes) && (await agencyRules(tx)).trainingBcbaBuild;
}

function deskOf(c: Context<Env>, tx: Tx): Desk {
  const store = agencyCourses(tx, c.var.tenantId, c.var.userId);
  return {
    store,
    log: async (id, action, detail) => {
      await tx.insert(auditEvents).values(audit(c, action, "course", id, null, detail));
    },
    settled: async (id, what) => {
      await tx.insert(auditEvents).values(audit(c, "update", "course", id, null, { [what]: true }));
    },
    warn: (texts) => clientWarnings(tx, texts),
    live: async (course) => {
      const rows = await tx.select().from(courseLessons).where(sql`${courseLessons.courseId} = ${course.id} and ${courseLessons.archivedAt} is null`).orderBy(courseLessons.position);
      return rows.map(liveLessonOf);
    },
    people: async (id) => {
      const [n] = await tx.execute<{ taking: number; finished: number }>(sql`
        select count(*) filter (where completed_at is null)::int as taking, count(completed_at)::int as finished
        from app.course_enrollments where course_id = ${id} and ended_at is null`);
      return n!;
    },
    publish: (course, doc, lessons) => publishAgencyCourse(tx, { id: course.id, title: doc.title, summary: doc.summary }, lessons, c.var.userId),
  };
}

export function officeCourseRoutes(db: Db, storage: StorageAdapter) {
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  return builderRoutes<Env>({
    storage,
    owner: (c) => c.var.tenantId,
    build: (c, fn) =>
      inTenant(c, async (tx) => {
        if (!(await canBuild(c, tx))) throw new Forbidden("You can't build courses here. Ask your Owner or Operations");
        return fn(deskOf(c, tx));
      }),
    read: (c, fn) => inTenant(c, async (tx) => fn(deskOf(c, tx), await canBuild(c, tx))),
  });
}

type CourseRow = typeof courses.$inferSelect;
interface Written {
  live: CourseDoc | null;
  draft: CourseDoc | null;
  files: CourseFileFacts[];
}

/** What a row says about its own course: the draft of one never published, else what people have. */
function rowOf(c: CourseRow, w: Written): Pick<CourseSummary, "status" | "lessons" | "minutes" | "unfinished"> {
  const shown = w.live ?? w.draft;
  const known = new Map(w.files.map((f) => [f.id, f]));
  const must = w.draft ? gapsOf(w.draft, w.files).filter((g) => g.must) : [];
  return {
    // A Tendline course is Tendline's to translate, so the agency is not told about it.
    status: c.platformCourseId && !c.archivedAt ? "live" : statusOf({ ...w, retired: !!c.archivedAt }),
    lessons: shown?.lessons.length ?? 0,
    minutes: shown?.lessons.reduce((n, l) => n + (lengthOf(l, l.file ? known.get(l.file) : undefined) ?? 0), 0) ?? 0,
    unfinished: new Set(must.map((g) => g.lessonId)).size,
  };
}

/** The Training list. Someone who may not build gets the published courses that are not retired. */
export async function coursesPage(tx: Tx, builder: boolean): Promise<Courses> {
  const by = sql<string | null>`(select s.name from ${staff} s where s.id = coalesce(${courseDrafts.updatedBy}, ${courses.publishedBy}, ${courses.createdBy}))`;
  const rows = await tx
    .select({ course: courses, draft: courseDrafts.doc, by, changedOn: dayOf(sql`greatest(${courses.loadedAt}, ${courseDrafts.updatedAt})`) })
    .from(courses)
    .leftJoin(courseDrafts, sql`${courseDrafts.courseId} = ${courses.id}`)
    .where(builder ? undefined : sql`${courses.publishedAt} is not null and ${courses.archivedAt} is null`)
    .orderBy(sql`lower(${courses.title} ->> 'en')`);
  const lessons = await tx.select().from(courseLessons).where(sql`${courseLessons.archivedAt} is null`).orderBy(courseLessons.position);
  const files = await tx.select().from(courseFiles);
  const taken = await tx.execute<{ course_id: string; n: number; finished: number }>(sql`
    select course_id, count(*)::int as n, count(completed_at)::int as finished from app.course_enrollments where ended_at is null group by course_id`);
  return {
    canBuild: builder,
    items: rows.map(({ course: c, draft, by: name, changedOn }): CourseSummary => {
      const mine = files.filter((f) => f.courseId === c.id).map((f): CourseFileFacts => ({ ...f, bytes: f.sizeBytes }));
      const live = c.publishedAt ? docOf(c, lessons.filter((l) => l.courseId === c.id).map(liveLessonOf), mine) : null;
      const t = taken.find((x) => x.course_id === c.id);
      return {
        id: c.id,
        title: c.title,
        summary: courseSummary(c.summary),
        byTendline: !!c.platformCourseId,
        ...rowOf(c, { live, draft: builder ? draft : null, files: mine }),
        assigned: t?.n ?? 0,
        finished: t?.finished ?? 0,
        changedOn: changedOn!,
        changedBy: c.platformCourseId ? null : name,
      };
    }),
  };
}
