// Local development only: the synthetic course given to staff (LMS-02), so My
// training has something in it. The Owner the browser tests sign in as has
// finished the first lesson; the consultant has not started. Run after the
// course is loaded; without the course, nothing is given.
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { courseEnrollments, courseLessons, courses, lessonCompletions, staff } from "../schema.ts";
import { FIELD_LOGIN, OWNER_LOGIN } from "./names.ts";

export async function seedStaffTraining(tx: Tx, courseKey: string): Promise<number> {
  const [course] = await tx.select({ id: courses.id }).from(courses).where(and(eq(courses.key, courseKey), isNull(courses.archivedAt)));
  if (!course) return 0;
  const people = await tx.select({ id: staff.id, name: staff.name }).from(staff).where(and(inArray(staff.name, [OWNER_LOGIN, FIELD_LOGIN]), eq(staff.active, true)));
  const [ops] = await tx.select({ id: staff.id }).from(staff).where(and(eq(staff.title, "Operations manager"), eq(staff.active, true)));
  const [first] = await tx
    .select({ id: courseLessons.id })
    .from(courseLessons)
    .where(and(eq(courseLessons.courseId, course.id), isNull(courseLessons.archivedAt)))
    .orderBy(asc(courseLessons.position))
    .limit(1);
  let made = 0;
  for (const p of people) {
    const [had] = await tx
      .select({ id: courseEnrollments.id })
      .from(courseEnrollments)
      .where(and(eq(courseEnrollments.courseId, course.id), eq(courseEnrollments.staffId, p.id)));
    if (had) continue;
    const [e] = await tx
      .insert(courseEnrollments)
      .values({ courseId: course.id, staffId: p.id, assignedBy: ops?.id ?? null, assignedAt: sql`now() - interval '9 days'` })
      .returning({ id: courseEnrollments.id });
    made++;
    if (p.name === OWNER_LOGIN && first) await tx.insert(lessonCompletions).values({ enrollmentId: e!.id, lessonId: first.id, completedAt: sql`now() - interval '3 days'` });
  }
  return made;
}
