// Local development only: the synthetic courses given to staff (LMS-02), so My
// training has something in it. The Owner the browser tests sign in as has
// finished the first lesson of parent training; the consultant has not started.
// TRAINING_LOGIN has one course in each state. Run after the courses are
// loaded; a course that is not loaded is not given. A course a person already
// has is left as it is, so their own progress is kept.
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { Tx } from "../client.ts";
import { courseEnrollments, courseLessons, courses, lessonCompletions, staff } from "../schema.ts";
import { FIELD_LOGIN, OWNER_LOGIN, TRAINING_LOGIN } from "./names.ts";

/** The synthetic courses, each a folder under ./courses/. */
export const DEV_COURSES = ["parent-training", "de-escalation-basics", "home-visit-safety"] as const;

/** Who has which course: given `daysAgo`, with the first `done` lessons finished, one a day after it was given. */
const GIVEN: { name: string; course: (typeof DEV_COURSES)[number]; daysAgo: number; done: number | "all" }[] = [
  { name: OWNER_LOGIN, course: "parent-training", daysAgo: 9, done: 1 },
  { name: FIELD_LOGIN, course: "parent-training", daysAgo: 9, done: 0 },
  { name: TRAINING_LOGIN, course: "de-escalation-basics", daysAgo: 2, done: 0 },
  { name: TRAINING_LOGIN, course: "parent-training", daysAgo: 12, done: 2 },
  { name: TRAINING_LOGIN, course: "home-visit-safety", daysAgo: 40, done: "all" },
];

async function give(tx: Tx, g: (typeof GIVEN)[number], assignedBy: string | null): Promise<boolean> {
  const [course] = await tx.select({ id: courses.id }).from(courses).where(and(eq(courses.key, g.course), isNull(courses.archivedAt)));
  const [person] = await tx.select({ id: staff.id }).from(staff).where(and(eq(staff.name, g.name), eq(staff.active, true)));
  if (!course || !person) return false;
  const [had] = await tx
    .select({ id: courseEnrollments.id })
    .from(courseEnrollments)
    .where(and(eq(courseEnrollments.courseId, course.id), eq(courseEnrollments.staffId, person.id)));
  if (had) return false;
  const lessons = await tx
    .select({ id: courseLessons.id })
    .from(courseLessons)
    .where(and(eq(courseLessons.courseId, course.id), isNull(courseLessons.archivedAt)))
    .orderBy(asc(courseLessons.position));
  const done = g.done === "all" ? lessons : lessons.slice(0, g.done);
  const finished = done.length === lessons.length;
  const [e] = await tx
    .insert(courseEnrollments)
    .values({
      courseId: course.id,
      staffId: person.id,
      assignedBy,
      assignedAt: sql`now() - make_interval(days => ${g.daysAgo})`,
      completedAt: finished ? sql`now() - make_interval(days => ${g.daysAgo - done.length})` : null,
    })
    .returning({ id: courseEnrollments.id });
  if (done.length) {
    await tx.insert(lessonCompletions).values(
      done.map((l, i) => ({ enrollmentId: e!.id, lessonId: l.id, completedAt: sql`now() - make_interval(days => ${g.daysAgo - i - 1})` })),
    );
  }
  return true;
}

export async function seedStaffTraining(tx: Tx): Promise<number> {
  const [ops] = await tx.select({ id: staff.id }).from(staff).where(and(eq(staff.title, "Operations manager"), eq(staff.active, true)));
  let made = 0;
  for (const g of GIVEN) if (await give(tx, g, ops?.id ?? null)) made++;
  return made;
}
