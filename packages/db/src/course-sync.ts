// LMS-10 (D-118): puts Tendline's courses into an agency, and keeps them up to date.
// The console calls it after a course is published, sent or taken back; the worker
// calls it for every agency on each pass, so a new agency gets its courses, a new
// staff member gets theirs on the first day, and a call that failed is made good.
// Running it again changes nothing. The agency's copy is ordinary rows of
// app.courses and app.course_lessons, wherever the agency's data lives (TEN-09).
import { eq, sql } from "drizzle-orm";
import type { CourseDoc, StaffRole } from "@tendline/contracts";
import { liveLessons, type CourseFileFacts } from "@tendline/domain";
import type { Db, Tx } from "./client.ts";
import { applyLessons } from "./course-store.ts";
import { courseEnrollments, courses, notifications } from "./schema.ts";
import { withTenant } from "./tenant.ts";

type Wanted = {
  id: string;
  version: number;
  wanted: boolean;
  live: CourseDoc;
  staff_roles: StaffRole[];
  files: Array<{ id: string; kind: CourseFileFacts["kind"]; state: CourseFileFacts["state"]; content_type: string | null; size_bytes: number; seconds: number | null; width: number | null; height: number | null; blob_key: string }>;
};

const factsOf = (f: Wanted["files"][number]): CourseFileFacts => ({
  id: f.id, kind: f.kind, state: f.state, error: null, contentType: f.content_type, bytes: f.size_bytes, seconds: f.seconds, width: f.width, height: f.height, blobKey: f.blob_key, parts: null, received: [], replaces: null,
});

/** Staff this course goes to by itself: active, able to sign in, in one of the roles, and never given it before. */
export const givenBySelf = (courseId: string | null, roles: readonly StaffRole[]) => sql`
  select s.id from app.staff s
  where s.active and s.user_id is not null and s.roles && ${`{${roles.join(",")}}`}::text[]
    and not exists (select 1 from app.course_enrollments e where e.staff_id = s.id and e.course_id = ${courseId}::uuid)`;

async function give(tx: Tx, courseId: string, roles: readonly StaffRole[]): Promise<number> {
  if (!roles.length) return 0;
  const people = await tx.execute<{ id: string }>(givenBySelf(courseId, roles));
  for (const p of people) {
    const [e] = await tx.insert(courseEnrollments).values({ courseId, staffId: p.id }).returning({ id: courseEnrollments.id });
    await tx.insert(notifications).values({ staffId: p.id, kind: "course_given", entityId: e!.id, dedupeKey: `course_given:${e!.id}` }).onConflictDoNothing();
  }
  return people.length;
}

/** Brings one agency's copies up to date. Returns how many people got a course by themselves. */
export async function syncPlatformCourses(shared: Db, tenantId: string): Promise<{ people: number }> {
  // Asked in the shared database, which holds Tendline's courses wherever the agency's data is.
  const all = [...(await shared.execute<Wanted>(sql`select * from platform.courses_for(${tenantId}::uuid)`))];
  if (!all.length) return { people: 0 };
  return withTenant(shared, { tenantId }, async (tx) => {
    // The console and the worker may both be here: one after the other, never at once.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`tendline.courses.${tenantId}`}))`);
    const have = new Map((await tx.select().from(courses).where(sql`${courses.platformCourseId} is not null`)).map((c) => [c.platformCourseId!, c]));
    let people = 0;
    for (const w of all) {
      const mine = have.get(w.id);
      if (!w.wanted) {
        if (mine && !mine.archivedAt) await tx.update(courses).set({ archivedAt: sql`now()` }).where(eq(courses.id, mine.id));
        continue;
      }
      people += await give(tx, await copyInto(tx, w, mine), w.staff_roles);
    }
    return { people };
  });
}

/** The agency's copy of this version. Returns its course ID in the agency. */
async function copyInto(tx: Tx, w: Wanted, mine: typeof courses.$inferSelect | undefined): Promise<string> {
  if (mine && mine.platformVersion === w.version && !mine.archivedAt) return mine.id;
  const words = { title: w.live.title, summary: w.live.summary, platformVersion: w.version, archivedAt: null };
  let id = mine?.id;
  if (id) await tx.update(courses).set({ ...words, ...(mine!.platformVersion === w.version ? {} : { loadedAt: sql`now()` }) }).where(eq(courses.id, id));
  else {
    const [made] = await tx.insert(courses).values({ key: `t-${w.id}`, platformCourseId: w.id, publishedAt: sql`now()`, ...words }).returning({ id: courses.id });
    id = made!.id;
  }
  await applyLessons(tx, id, liveLessons(w.live, w.files.map(factsOf)), "key");
  return id;
}
