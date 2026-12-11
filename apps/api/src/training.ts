// Training courses (LMS-01, LMS-02, PORTAL-04). An agency loads a course from
// a folder (pnpm --filter @tendline/db load-course); staff assign it to a
// client's contact who has the family portal; the person watches each lesson
// there, answers its questions and the course is done when the last lesson
// is. Lessons open in order. The answers never leave the server.
//
// A course can also be given to a staff member (0037), who takes it in the
// staff app through the /me/training routes here. The portal routes call
// learnerCourses and lessonDone from portal.ts, inside the person's portal session.
import { Hono, type Context } from "hono";
import { and, asc, count, eq, inArray, isNotNull, isNull, notInArray, sql, sum } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  auditEvents,
  clientContacts,
  clients,
  courseEnrollments,
  courseLessons,
  courses,
  lessonCompletions,
  staff,
  withTenant,
  type Db,
  type Tx,
} from "@tendline/db";
import type {
  CourseAssignee,
  CourseDetail,
  CourseEnrollment,
  CoursePerson,
  Courses,
  Localized,
  MyTraining,
  PortalClient,
  PortalCourse,
  PortalLesson,
  PortalLessonResult,
  QuizQuestion,
  StaffAssignee,
} from "@tendline/contracts";
import { clientScopeOf } from "@tendline/contracts";
import type { EmailAdapter } from "@tendline/adapter-email";
import type { StorageAdapter } from "@tendline/adapter-storage";
import { certificateCode, certificatePdf } from "@tendline/documents";
import { certificateWords, LOCALES, localize, type Lang } from "@tendline/i18n";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { dayOf, viewerToday } from "./time.ts";
import { Invalid } from "./parse.ts";

const NO_COURSE = "No course with that ID";
const NO_LESSON = "No lesson with that ID";
const NO_CERTIFICATE = "No certificate: the course is not finished, or it was taken back";
/** A day as the agency counts it: the session runs in the agency's time zone. */
const day = dayOf;
/** A summary stored as {} means there is none. */
const summaryOf = (s: Partial<Localized>): Localized | null => (s.en ? { en: s.en, ...(s.es ? { es: s.es } : {}) } : null);
const clientName = (first: string, preferred: string | null, last: string) => `${preferred ?? first} ${last}`;

export interface TrainingOptions {
  email: EmailAdapter;
  storage: StorageAdapter;
  /** The agency's portal address (null when it has none) and the name its email comes from. */
  portal: (c: Context<Env>) => Promise<{ link: string | null; agency: string }>;
  /** The staff app's address this request came through, for a staff member's course email. */
  staffApp: (c: Context<Env>) => string;
}

/** The live lessons of these courses, in order. */
async function lessonsOf(tx: Tx, courseIds: string[]) {
  if (!courseIds.length) return [];
  return tx
    .select()
    .from(courseLessons)
    .where(and(inArray(courseLessons.courseId, courseIds), isNull(courseLessons.archivedAt)))
    .orderBy(asc(courseLessons.courseId), asc(courseLessons.position));
}

/** Lessons done, per assignment: lesson ID to the day it was done. */
async function doneOf(tx: Tx, enrollmentIds: string[]): Promise<Map<string, Map<string, string>>> {
  const out = new Map<string, Map<string, string>>();
  if (!enrollmentIds.length) return out;
  const rows = await tx
    .select({ enrollmentId: lessonCompletions.enrollmentId, lessonId: lessonCompletions.lessonId, on: day(lessonCompletions.completedAt) })
    .from(lessonCompletions)
    .where(inArray(lessonCompletions.enrollmentId, enrollmentIds));
  for (const r of rows) {
    const m = out.get(r.enrollmentId) ?? new Map<string, string>();
    m.set(r.lessonId, r.on!);
    out.set(r.enrollmentId, m);
  }
  return out;
}

/**
 * Whose courses: a portal person (their contact rows, and their clients named
 * the portal's way) or a staff member taking their own course in the staff app.
 */
export type Learner = { contactIds: string[]; clients: Map<string, PortalClient> } | { staffId: string };

/** The assignments that belong to this learner, or null when they can have none. */
function ownedBy(who: Learner) {
  if ("staffId" in who) return eq(courseEnrollments.staffId, who.staffId);
  return who.contactIds.length ? inArray(courseEnrollments.contactId, who.contactIds) : null;
}

// ---------------------------------------------------------------- certificate

/**
 * LMS-03: the certificate for a finished course, as PDF bytes, or null when
 * the assignment is not one these contacts (or this staff member) can see,
 * is not finished, or was taken back. Row-level security does the scoping;
 * contactIds narrows it to the person's own in the portal.
 */
export async function certificateOf(
  tx: Tx,
  enrollmentId: string,
  opts: { agency: string; lang?: Lang; who?: Learner },
): Promise<{ bytes: Uint8Array; courseId: string; clientId: string | null; fileName: string } | null> {
  const mine = opts.who ? ownedBy(opts.who) : undefined;
  if (mine === null) return null;
  const [row] = await tx
    .select({
      e: courseEnrollments,
      title: courses.title,
      contact: { name: clientContacts.name, language: clientContacts.language },
      staffName: staff.name,
      completedOn: day(courseEnrollments.completedAt),
    })
    .from(courseEnrollments)
    .innerJoin(courses, eq(courses.id, courseEnrollments.courseId))
    .leftJoin(clientContacts, eq(clientContacts.id, courseEnrollments.contactId))
    .leftJoin(staff, eq(staff.id, courseEnrollments.staffId))
    .where(and(eq(courseEnrollments.id, enrollmentId), isNull(courseEnrollments.endedAt), isNotNull(courseEnrollments.completedAt), mine));
  const person = row?.contact?.name ?? row?.staffName;
  if (!row || !person) return null;
  // A contact's own language; staff work in English.
  const lang: Lang = opts.lang ?? (row.contact?.language === "es" ? "es" : "en");
  const [n] = await tx.select({ n: count() }).from(courseLessons).where(and(eq(courseLessons.courseId, row.e.courseId), isNull(courseLessons.archivedAt)));
  const code = certificateCode(row.e.id);
  const bytes = await certificatePdf({
    agency: opts.agency,
    person,
    course: localize(row.title, lang),
    lessons: n?.n ?? 0,
    completedOn: row.completedOn!,
    code,
    locale: LOCALES[lang],
    words: certificateWords(lang),
  });
  return { bytes, courseId: row.e.courseId, clientId: row.e.clientId, fileName: `certificate-${code.toLowerCase()}.pdf` };
}

/** The PDF response for a certificate: shown in the browser, never kept by a cache. */
export const certificateResponse = (made: { bytes: Uint8Array; fileName: string }): Response =>
  new Response(made.bytes as Uint8Array<ArrayBuffer>, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${made.fileName}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });

// ---------------------------------------------------------------- portal

/**
 * The learner's courses that are still open (not ended by staff): unfinished
 * first, oldest assignment first, then finished ones.
 */
export async function learnerCourses(tx: Tx, who: Learner): Promise<PortalCourse[]> {
  const mineBy = ownedBy(who);
  if (!mineBy) return [];
  const rows = await tx
    .select({ e: courseEnrollments, title: courses.title, summary: courses.summary, assignedOn: day(courseEnrollments.assignedAt), completedOn: day(courseEnrollments.completedAt) })
    .from(courseEnrollments)
    .innerJoin(courses, eq(courses.id, courseEnrollments.courseId))
    .where(and(mineBy, isNull(courseEnrollments.endedAt), isNull(courses.archivedAt)))
    .orderBy(asc(courseEnrollments.assignedAt));
  const mine = "staffId" in who ? rows : rows.filter((r) => r.e.clientId && who.clients.has(r.e.clientId));
  const lessons = await lessonsOf(tx, [...new Set(mine.map((r) => r.e.courseId))]);
  const done = await doneOf(tx, mine.map((r) => r.e.id));
  const out = mine.map((r): PortalCourse => {
    const finished = done.get(r.e.id) ?? new Map<string, string>();
    let opened = false;
    const items = lessons
      .filter((l) => l.courseId === r.e.courseId)
      .map((l): PortalLesson => {
        const doneOn = finished.get(l.id) ?? null;
        const state = doneOn ? "done" : opened ? "locked" : "open";
        if (!doneOn) opened = true;
        return {
          id: l.id,
          position: l.position,
          kind: l.kind,
          title: l.title,
          summary: summaryOf(l.summary),
          minutes: l.minutes,
          captions: l.captions,
          questions: (l.quiz as QuizQuestion[]).map((q) => ({ question: q.question, choices: q.choices })),
          state,
          doneOn,
        };
      });
    return {
      enrollmentId: r.e.id,
      title: r.title,
      summary: summaryOf(r.summary),
      client: "staffId" in who ? null : who.clients.get(r.e.clientId!)!,
      assignedOn: r.assignedOn!,
      lessons: items,
      done: items.filter((l) => l.state === "done").length,
      completedOn: r.completedOn,
    };
  });
  return [...out.filter((x) => !x.completedOn), ...out.filter((x) => x.completedOn)];
}

/** Does this person have any course to take or look back on? */
export async function hasTraining(tx: Tx, who: Learner): Promise<boolean> {
  const mineBy = ownedBy(who);
  if (!mineBy) return false;
  const [r] = await tx
    .select({ n: count() })
    .from(courseEnrollments)
    .innerJoin(courses, eq(courses.id, courseEnrollments.courseId))
    .where(and(mineBy, isNull(courseEnrollments.endedAt), isNull(courses.archivedAt)));
  return (r?.n ?? 0) > 0;
}

/** The lesson file the person may open now: theirs, and not waiting behind an earlier lesson. */
export async function openLesson(tx: Tx, who: Learner, lessonId: string) {
  const mine = await learnerCourses(tx, who);
  const course = mine.find((x) => x.lessons.some((l) => l.id === lessonId));
  const lesson = course?.lessons.find((l) => l.id === lessonId);
  if (!course || !lesson || lesson.state === "locked") return null;
  const [row] = await tx.select().from(courseLessons).where(eq(courseLessons.id, lessonId));
  return row ? { row, course } : null;
}

/** Is this the first part of a file (or the whole file)? A video asks for many parts; one view is audited once. */
export const firstPart = (range: string) => {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range);
  return !m || m[1] === "0" || m[1] === "";
};

/**
 * A lesson's video or PDF. Video players ask for parts of the file (Range),
 * which Safari needs to play at all. Null when the file is missing.
 */
export async function lessonFileResponse(storage: StorageAdapter, row: typeof courseLessons.$inferSelect, rangeHeader: string): Promise<Response | null> {
  const file = await storage.get(row.fileKey);
  if (!file) return null;
  const bytes = file.bytes as Uint8Array<ArrayBuffer>;
  const headers: Record<string, string> = {
    "Content-Type": row.contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `inline; filename="lesson-${row.position}.${row.contentType === "application/pdf" ? "pdf" : row.contentType.slice(6)}"`,
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
  if (range && (range[1] || range[2])) {
    const size = bytes.byteLength;
    // "bytes=-500" is the last 500 bytes.
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
    return new Response(bytes.subarray(start, end + 1), {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }
  return new Response(bytes, { headers: { ...headers, "Content-Length": String(bytes.byteLength) } });
}

/** A lesson's captions in one language, or null when it has none. */
export async function captionsResponse(storage: StorageAdapter, row: typeof courseLessons.$inferSelect, lang: "en" | "es"): Promise<Response | null> {
  if (!row.captions.includes(lang)) return null;
  const file = await storage.get(`${row.fileKey}.${lang}.vtt`);
  if (!file) return null;
  return new Response(file.bytes as Uint8Array<ArrayBuffer>, {
    headers: { "Content-Type": "text/vtt; charset=utf-8", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export function parseAnswers(raw: unknown): number[] {
  const b = raw as { answers?: unknown } | null;
  if (!b || typeof b !== "object" || !Array.isArray(b.answers)) throw new Invalid("Send the answers as a list");
  if (b.answers.length > 10 || !b.answers.every((a) => Number.isInteger(a) && a >= 0 && a < 10)) throw new Invalid("Each answer is the number of a choice");
  return b.answers as number[];
}

/**
 * PORTAL-04, LMS-02: the person finished a lesson. Every answer must be right; the
 * questions answered wrong come back to try again. The last lesson finishes
 * the course. Returns null when the lesson or assignment is not theirs.
 */
export async function lessonDone(
  tx: Tx,
  who: Learner,
  enrollmentId: string,
  lessonId: string,
  answers: number[],
  auditRow: (detail: Record<string, unknown>, clientId: string | null) => typeof auditEvents.$inferInsert,
): Promise<{ passed: boolean; wrong: number[]; course: PortalCourse } | null> {
  const before = (await learnerCourses(tx, who)).find((x) => x.enrollmentId === enrollmentId);
  const lesson = before?.lessons.find((l) => l.id === lessonId);
  if (!before || !lesson) return null;
  if (lesson.state === "done") return { passed: true, wrong: [], course: before };
  if (lesson.state === "locked") throw new Invalid(`Finish lesson ${lesson.position - 1} first`);
  const [row] = await tx.select({ quiz: courseLessons.quiz }).from(courseLessons).where(eq(courseLessons.id, lessonId));
  const quiz = (row?.quiz ?? []) as QuizQuestion[];
  if (answers.length !== quiz.length) throw new Invalid(quiz.length === 1 ? "Answer the question" : `Answer all ${quiz.length} questions`);
  const wrong = quiz.flatMap((q, i) => (answers[i] === q.answer ? [] : [i]));
  if (wrong.length) return { passed: false, wrong, course: before };
  await tx.insert(lessonCompletions).values({ enrollmentId, lessonId });
  await tx.insert(auditEvents).values(auditRow({ lesson: lesson.position }, before.client?.id ?? null));
  const after = (await learnerCourses(tx, who)).find((x) => x.enrollmentId === enrollmentId)!;
  if (after.done === after.lessons.length && !after.completedOn) {
    await tx.update(courseEnrollments).set({ completedAt: sql`now()` }).where(eq(courseEnrollments.id, enrollmentId));
    await tx.insert(auditEvents).values(auditRow({ completed: true }, before.client?.id ?? null));
    return { passed: true, wrong: [], course: (await learnerCourses(tx, who)).find((x) => x.enrollmentId === enrollmentId)! };
  }
  return { passed: true, wrong: [], course: after };
}

// ---------------------------------------------------------------- staff

/** The staff member a course is for, apart from who assigned it. */
const learnerStaff = alias(staff, "learner_staff");

/** The course page. `office`: this person may give courses to staff, so the staff who can take it are listed. */
async function detailOf(tx: Tx, id: string, office: boolean): Promise<CourseDetail | null> {
  const [found] = await tx.select({ course: courses, loadedOn: day(courses.loadedAt) }).from(courses).where(and(eq(courses.id, id), isNull(courses.archivedAt)));
  if (!found) return null;
  const { course } = found;
  const lessons = await lessonsOf(tx, [id]);
  // Row-level security limits assignments and contacts to the clients this person sees,
  // and staff assignments to the office and the person each one is for.
  const rows = await tx
    .select({
      e: courseEnrollments,
      contact: { id: clientContacts.id, name: clientContacts.name, relationship: clientContacts.relationship },
      client: { id: clients.id, first: clients.firstName, preferred: clients.preferredName, last: clients.lastName },
      learner: { id: learnerStaff.id, name: learnerStaff.name, title: learnerStaff.title },
      by: staff.name,
      assignedOn: day(courseEnrollments.assignedAt),
      completedOn: day(courseEnrollments.completedAt),
    })
    .from(courseEnrollments)
    .leftJoin(clientContacts, eq(clientContacts.id, courseEnrollments.contactId))
    .leftJoin(clients, eq(clients.id, courseEnrollments.clientId))
    .leftJoin(learnerStaff, eq(learnerStaff.id, courseEnrollments.staffId))
    .leftJoin(staff, eq(staff.id, courseEnrollments.assignedBy))
    .where(and(eq(courseEnrollments.courseId, id), isNull(courseEnrollments.endedAt)))
    .orderBy(sql`${courseEnrollments.completedAt} is not null`, asc(courseEnrollments.assignedAt));
  const done = await doneOf(tx, rows.map((r) => r.e.id));
  const live = new Set(lessons.map((l) => l.id));
  const enrollments = rows.flatMap((r): CourseEnrollment[] => {
    const person: CoursePerson | null = r.contact
      ? { kind: "contact", ...r.contact }
      : r.learner
        ? { kind: "staff", id: r.learner.id, name: r.learner.name, title: r.learner.title || null }
        : null;
    if (!person) return [];
    return [
      {
        id: r.e.id,
        person,
        client: r.client ? { id: r.client.id, name: clientName(r.client.first, r.client.preferred, r.client.last) } : null,
        assignedOn: r.assignedOn!,
        assignedBy: r.by,
        done: [...(done.get(r.e.id)?.keys() ?? [])].filter((l) => live.has(l)).length,
        completedOn: r.completedOn,
      },
    ];
  });
  const taken = rows.flatMap((r) => (r.e.contactId ? [r.e.contactId] : []));
  const open = await tx
    .select({
      contactId: clientContacts.id,
      name: clientContacts.name,
      relationship: clientContacts.relationship,
      client: { id: clients.id, first: clients.firstName, preferred: clients.preferredName, last: clients.lastName },
    })
    .from(clientContacts)
    .innerJoin(clients, eq(clients.id, clientContacts.clientId))
    .where(
      and(
        isNull(clientContacts.archivedAt),
        isNotNull(clientContacts.userId),
        isNotNull(clientContacts.portalInvitedAt),
        taken.length ? notInArray(clientContacts.id, taken) : undefined,
      ),
    )
    .orderBy(asc(clients.lastName), asc(clients.firstName), asc(clientContacts.name));
  const assignable = open.map(
    (k): CourseAssignee => ({
      contactId: k.contactId,
      name: k.name,
      relationship: k.relationship,
      client: { id: k.client.id, name: clientName(k.client.first, k.client.preferred, k.client.last) },
    }),
  );
  // Staff who can sign in and do not have it yet.
  const busy = rows.flatMap((r) => (r.e.staffId ? [r.e.staffId] : []));
  const assignableStaff: StaffAssignee[] = office
    ? (
        await tx
          .select({ staffId: staff.id, name: staff.name, title: staff.title })
          .from(staff)
          .where(and(eq(staff.active, true), isNotNull(staff.userId), busy.length ? notInArray(staff.id, busy) : undefined))
          .orderBy(asc(staff.name))
      ).map((x) => ({ ...x, title: x.title || null }))
    : [];
  return {
    id: course.id,
    title: course.title,
    summary: summaryOf(course.summary),
    loadedOn: found.loadedOn!,
    lessons: lessons.map((l) => ({
      id: l.id,
      position: l.position,
      kind: l.kind,
      title: l.title,
      minutes: l.minutes,
      questions: (l.quiz as QuizQuestion[]).length,
      captions: l.captions,
    })),
    enrollments,
    assignable,
    assignableStaff,
  };
}

export function trainingRoutes(db: Db, opts: TrainingOptions) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  /** The office (no limited client scope) gives courses to staff. */
  const office = (c: Context<Env>) => clientScopeOf(c.var.roles ?? []) === "all";

  r.get("/courses", async (c) => {
    const body = await inTenant(c, async (tx): Promise<Courses> => {
      const rows = await tx.select().from(courses).where(isNull(courses.archivedAt)).orderBy(asc(sql`${courses.title} ->> 'en'`));
      const ids = rows.map((x) => x.id);
      const sizes = ids.length
        ? await tx
            .select({ courseId: courseLessons.courseId, n: count(), minutes: sum(courseLessons.minutes) })
            .from(courseLessons)
            .where(and(inArray(courseLessons.courseId, ids), isNull(courseLessons.archivedAt)))
            .groupBy(courseLessons.courseId)
        : [];
      const taken = ids.length
        ? await tx
            .select({ courseId: courseEnrollments.courseId, n: count(), finished: count(courseEnrollments.completedAt) })
            .from(courseEnrollments)
            .where(and(inArray(courseEnrollments.courseId, ids), isNull(courseEnrollments.endedAt)))
            .groupBy(courseEnrollments.courseId)
        : [];
      return {
        items: rows.map((x) => {
          const s = sizes.find((y) => y.courseId === x.id);
          const t = taken.find((y) => y.courseId === x.id);
          return {
            id: x.id,
            title: x.title,
            summary: summaryOf(x.summary),
            lessons: s?.n ?? 0,
            minutes: Number(s?.minutes ?? 0),
            assigned: t?.n ?? 0,
            finished: t?.finished ?? 0,
          };
        }),
      };
    });
    return c.json(body);
  });

  r.get("/courses/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_COURSE);
    const body = await inTenant(c, async (tx) => {
      const d = await detailOf(tx, id, office(c));
      if (d) await tx.insert(auditEvents).values(audit(c, "view", "course", id, null, { assigned: d.enrollments.length }));
      return d;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_COURSE);
  });

  // LMS-02: give the course to a contact who has the family portal (they get an email that names no
  // client), or, from the office, to a staff member (they get an email with a link to the staff app).
  r.post("/courses/:id/enrollments", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_COURSE);
    const raw = (await c.req.json().catch(() => null)) as { contactId?: unknown; staffId?: unknown } | null;
    const pick = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v : null);
    const staffId = pick(raw?.staffId);
    if (staffId) return assignStaff(c, id, staffId);
    const contactId = pick(raw?.contactId);
    if (!contactId) throw new Invalid("Choose who takes the course");
    const { link, agency } = await opts.portal(c);
    const result = await inTenant(c, async (tx) => {
      const [course] = await tx.select().from(courses).where(and(eq(courses.id, id), isNull(courses.archivedAt)));
      if (!course) return null;
      if (!(await lessonsOf(tx, [id])).length) throw new Invalid("This course has no lessons yet");
      const [k] = await tx.select().from(clientContacts).where(and(eq(clientContacts.id, contactId), isNull(clientContacts.archivedAt)));
      if (!k) throw new Invalid("That contact is not one of your clients' contacts");
      if (!k.userId || !k.portalInvitedAt || !k.email) throw new Invalid(`${k.name} can't use the family portal yet. Invite them from the client's Contacts first`);
      const [open] = await tx
        .select({ id: courseEnrollments.id })
        .from(courseEnrollments)
        .where(and(eq(courseEnrollments.courseId, id), eq(courseEnrollments.contactId, contactId), isNull(courseEnrollments.endedAt)));
      if (open) throw new Invalid(`${k.name} already has this course`);
      const [row] = await tx
        .insert(courseEnrollments)
        .values({ courseId: id, clientId: k.clientId, contactId, assignedBy: c.var.userId })
        .returning({ id: courseEnrollments.id });
      await tx.insert(auditEvents).values(audit(c, "create", "enrollment", row!.id, k.clientId, { course: id }));
      return { detail: (await detailOf(tx, id, office(c)))!, to: k.email, name: k.name, title: k.language === "es" && course.title.es ? course.title.es : course.title.en };
    });
    if (!result) return fail(c, 404, "NOT_FOUND", NO_COURSE);
    if (link) {
      await opts.email
        .send({
          to: result.to,
          fromName: agency,
          subject: `A course for you from ${agency}`,
          text: [
            `Hi ${result.name},`,
            "",
            `${agency} added a course for you in the family portal: ${result.title}. Each lesson is short. Watch it, then answer a few questions.`,
            "",
            `${link}/training`,
            "",
            "Sign in with this email address. We email you a code each time.",
          ].join("\n"),
        })
        .catch(() => process.stderr.write("api: a course email failed\n"));
    }
    return c.json(result.detail);
  });

  async function assignStaff(c: Context<Env>, id: string, staffId: string) {
    if (!office(c)) return fail(c, 403, "FORBIDDEN", "Only the office gives courses to staff");
    const { agency } = await opts.portal(c);
    const result = await inTenant(c, async (tx) => {
      const [course] = await tx.select().from(courses).where(and(eq(courses.id, id), isNull(courses.archivedAt)));
      if (!course) return null;
      if (!(await lessonsOf(tx, [id])).length) throw new Invalid("This course has no lessons yet");
      const [p] = await tx.select().from(staff).where(eq(staff.id, staffId));
      if (!p || !p.active) throw new Invalid("That person is not on your active staff");
      if (!p.userId) throw new Invalid(`${p.name} can't sign in yet. Invite them from Staff first`);
      const [open] = await tx
        .select({ id: courseEnrollments.id })
        .from(courseEnrollments)
        .where(and(eq(courseEnrollments.courseId, id), eq(courseEnrollments.staffId, staffId), isNull(courseEnrollments.endedAt)));
      if (open) throw new Invalid(`${p.name} already has this course`);
      const [row] = await tx.insert(courseEnrollments).values({ courseId: id, staffId, assignedBy: c.var.userId }).returning({ id: courseEnrollments.id });
      await tx.insert(auditEvents).values(audit(c, "create", "enrollment", row!.id, null, { course: id }));
      return { detail: (await detailOf(tx, id, true))!, to: p.email, name: p.name, title: course.title.en };
    });
    if (!result) return fail(c, 404, "NOT_FOUND", NO_COURSE);
    await opts.email
      .send({
        to: result.to,
        fromName: agency,
        subject: `A course for you from ${agency}`,
        text: [
          `Hi ${result.name},`,
          "",
          `${agency} added a course for you: ${result.title}. Each lesson is short. Watch it, then answer a few questions.`,
          "",
          `${opts.staffApp(c)}/my-training`,
        ].join("\n"),
      })
      .catch(() => process.stderr.write("api: a course email failed\n"));
    return c.json(result.detail);
  }

  // ---------------------------------------------------------------- my training (LMS-02)
  // A staff member's own courses, taken in the staff app. Open to every signed-in staff member.

  const me = (c: Context<Env>): Learner | null => (c.var.userId ? { staffId: c.var.userId } : null);

  r.get("/me/training", async (c) => {
    const who = me(c);
    if (!who) return fail(c, 401, "AUTH_REQUIRED", "Sign in required");
    const body = await inTenant(c, async (tx): Promise<MyTraining> => {
      const [t] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
      return { items: await learnerCourses(tx, who), today: t!.d };
    });
    return c.json(body);
  });

  r.get("/me/lessons/:id/file", async (c) => {
    const id = c.req.param("id");
    const who = me(c);
    if (!who || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_LESSON);
    const range = c.req.header("range") ?? "";
    const found = await inTenant(c, async (tx) => {
      const l = await openLesson(tx, who, id);
      if (l && firstPart(range)) await tx.insert(auditEvents).values(audit(c, "view", "course", l.row.courseId, null, { lesson: l.row.position }));
      return l;
    });
    if (!found) return fail(c, 404, "NOT_FOUND", NO_LESSON);
    return (await lessonFileResponse(opts.storage, found.row, range)) ?? fail(c, 404, "NOT_FOUND", "The lesson file is missing. Tell the office");
  });

  r.get("/me/lessons/:id/captions/:lang", async (c) => {
    const { id, lang } = c.req.param();
    const who = me(c);
    if (!who || !UUID.test(id) || (lang !== "en" && lang !== "es")) return fail(c, 404, "NOT_FOUND", NO_LESSON);
    const found = await inTenant(c, (tx) => openLesson(tx, who, id));
    return (found && (await captionsResponse(opts.storage, found.row, lang))) ?? fail(c, 404, "NOT_FOUND", NO_LESSON);
  });

  r.post("/me/training/:enrollmentId/lessons/:lessonId/done", async (c) => {
    const { enrollmentId, lessonId } = c.req.param();
    const who = me(c);
    if (!who || !UUID.test(enrollmentId) || !UUID.test(lessonId)) return fail(c, 404, "NOT_FOUND", NO_LESSON);
    const answers = parseAnswers(await c.req.json().catch(() => null));
    const body = await inTenant(c, (tx) =>
      lessonDone(tx, who, enrollmentId, lessonId, answers, (detail) => audit(c, "update", "enrollment", enrollmentId, null, detail)),
    );
    return body ? c.json(body satisfies PortalLessonResult) : fail(c, 404, "NOT_FOUND", NO_LESSON);
  });

  r.get("/me/training/:enrollmentId/certificate", async (c) => {
    const id = c.req.param("enrollmentId");
    const who = me(c);
    if (!who || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_CERTIFICATE);
    const { agency } = await opts.portal(c);
    const made = await inTenant(c, async (tx) => {
      const m = await certificateOf(tx, id, { agency, who });
      if (m) await tx.insert(auditEvents).values(audit(c, "export", "enrollment", id, null, { course: m.courseId, certificate: true }));
      return m;
    });
    return made ? certificateResponse(made) : fail(c, 404, "NOT_FOUND", NO_CERTIFICATE);
  });

  // LMS-03: a finished assignment's certificate, in the person's language.
  r.get("/courses/:id/enrollments/:enrollmentId/certificate", async (c) => {
    const { id, enrollmentId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(enrollmentId)) return fail(c, 404, "NOT_FOUND", NO_CERTIFICATE);
    const { agency } = await opts.portal(c);
    const made = await inTenant(c, async (tx) => {
      const m = await certificateOf(tx, enrollmentId, { agency });
      if (!m || m.courseId !== id) return null;
      await tx.insert(auditEvents).values(audit(c, "export", "enrollment", enrollmentId, m.clientId, { course: id, certificate: true }));
      return m;
    });
    return made ? certificateResponse(made) : fail(c, 404, "NOT_FOUND", NO_CERTIFICATE);
  });

  // The course stops showing in the person's portal or staff app. What they finished stays on record.
  r.post("/courses/:id/enrollments/:enrollmentId/end", async (c) => {
    const { id, enrollmentId } = c.req.param();
    if (!UUID.test(id) || !UUID.test(enrollmentId)) return fail(c, 404, "NOT_FOUND", NO_COURSE);
    const body = await inTenant(c, async (tx) => {
      const [e] = await tx
        .select()
        .from(courseEnrollments)
        .where(and(eq(courseEnrollments.id, enrollmentId), eq(courseEnrollments.courseId, id), isNull(courseEnrollments.endedAt)));
      if (!e) return null;
      await tx.update(courseEnrollments).set({ endedAt: sql`now()`, endedBy: c.var.userId }).where(eq(courseEnrollments.id, enrollmentId));
      await tx.insert(auditEvents).values(audit(c, "update", "enrollment", enrollmentId, e.clientId, { ended: true, course: id }));
      return detailOf(tx, id, office(c));
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "No assignment with that ID");
  });

  return r;
}
