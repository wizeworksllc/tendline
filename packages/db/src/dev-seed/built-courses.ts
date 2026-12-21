// Local development only: courses made on the screens, not loaded from a folder.
// LMS-05: the agency has a draft with two things to finish. LMS-10: Tendline has one
// course every agency gets and one draft. Written pages only, so no file is needed.
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type { ContentBlock, CourseDoc, CourseDocLesson, Localized } from "@tendline/contracts";
import { withOperator } from "../tenant.ts";
import type { Db, Tx } from "../client.ts";
import { agencyCourses, platformCourses } from "../course-store.ts";
import { courseDrafts, courses, staff } from "../schema.ts";

const lesson = (kind: CourseDocLesson["kind"], title: CourseDocLesson["title"], more: Partial<CourseDocLesson> = {}): CourseDocLesson => ({
  id: randomUUID(),
  kind,
  title,
  summary: {},
  minutes: null,
  file: null,
  captions: {},
  body: {},
  quiz: [],
  ...more,
});
const page = (title: Localized, en: ContentBlock[], es: ContentBlock[], quiz: CourseDocLesson["quiz"] = []) => lesson("page", title, { body: { en, ...(es.length ? { es } : {}) }, quiz });
const text = (words: string): ContentBlock => ({ kind: "text", text: words });

/** One lesson finished in both languages, one with a video still to add, one with no words yet. */
const mornings = (): CourseDoc => ({
  title: { en: "Morning routines at home", es: "Rutinas de la mañana en casa" },
  summary: { en: "Small steps for a calmer start to the day.", es: "Pasos pequeños para empezar el día con más calma." },
  lessons: [
    page(
      { en: "Why mornings are hard", es: "Por qué cuestan las mañanas" },
      [text("A morning has many steps, and each one asks for a change."), text("**One step at a time** is easier than the whole morning at once.")],
      [text("Una mañana tiene muchos pasos, y cada uno pide un cambio."), text("**Un paso a la vez** es más fácil que toda la mañana junta.")],
      [
        {
          question: { en: "What makes a morning easier?", es: "¿Qué hace más fácil una mañana?" },
          choices: [
            { en: "One step at a time", es: "Un paso a la vez" },
            { en: "All the steps at once", es: "Todos los pasos juntos" },
          ],
          answer: 0,
        },
      ],
    ),
    lesson("video", { en: "Making a picture schedule" }),
    lesson("page", { en: "When the bus comes early" }),
  ],
});

/** LMS-05: the draft, once. A tester's own changes to it are kept. */
export async function seedCourseDraft(tx: Tx, tenantId: string): Promise<number> {
  const doc = mornings();
  const [had] = await tx.select({ id: courses.id }).from(courses).where(sql`${courses.title} ->> 'en' = ${doc.title.en}`);
  if (had) return 0;
  const [ops] = await tx.select({ id: staff.id }).from(staff).where(and(eq(staff.title, "Operations manager"), eq(staff.active, true)));
  await agencyCourses(tx, tenantId, ops?.id ?? null).create(randomUUID(), doc);
  return 1;
}

/** A course someone changed on the screens is theirs now: a new seed must not load the folder over it. */
export async function changedOnScreens(tx: Tx, key: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: courses.id })
    .from(courses)
    .leftJoin(courseDrafts, eq(courseDrafts.courseId, courses.id))
    .where(and(eq(courses.key, key), sql`(${courses.publishedBy} is not null or ${courses.archivedAt} is not null or ${courseDrafts.id} is not null)`));
  return !!row;
}

const started = (): CourseDoc => ({
  title: { en: "Get started in the app", es: "Empiece a usar la aplicación" },
  summary: { en: "How to use the calendar, notes and approvals.", es: "Cómo usar el calendario, las notas y las aprobaciones." },
  lessons: [
    page(
      { en: "Your day in the app", es: "Su día en la aplicación" },
      [text("**Today** is the first page. It shows what needs you now."), { kind: "list", items: ["Visits for today", "Notes to finish", "Things to approve"] }],
      [text("**Hoy** es la primera página. Muestra lo que necesita de usted ahora."), { kind: "list", items: ["Visitas de hoy", "Notas por terminar", "Cosas por aprobar"] }],
    ),
    page(
      { en: "Write a good note", es: "Escriba una buena nota" },
      [{ kind: "heading", text: "Say what you saw" }, text("Write what happened, not what you think it means."), text("Finish the note on the same day.")],
      [{ kind: "heading", text: "Diga lo que vio" }, text("Escriba lo que pasó, no lo que usted cree que significa."), text("Termine la nota el mismo día.")],
      [
        {
          question: { en: "When do you finish a note?", es: "¿Cuándo se termina una nota?" },
          choices: [
            { en: "At the end of the month", es: "Al final del mes" },
            { en: "On the same day", es: "El mismo día" },
          ],
          answer: 1,
        },
      ],
    ),
  ],
});
const privacy = (): CourseDoc => ({
  title: { en: "Privacy basics" },
  summary: { en: "What you may share, and with whom." },
  lessons: [page({ en: "What is private" }, [text("A person's name, health and address are private."), text("Share them only with people who need them for their work.")], [])],
});

/** LMS-10: Tendline's own courses, once. The worker brings the published one to each agency. */
export async function seedPlatformCourses(db: Db, operatorId: string): Promise<number> {
  return withOperator(db, operatorId, async (tx) => {
    const [had] = await tx.execute(sql`select id from platform.courses limit 1`);
    if (had) return 0;
    const store = platformCourses(tx, operatorId);
    const live = randomUUID();
    await store.create(live, started());
    await tx.execute(sql`
      update platform.courses set live = draft, draft = null, version = version + 1, published_at = now(), published_by = ${operatorId},
        all_agencies = true, staff_roles = '{operations,billing}'::text[] where id = ${live}`);
    await store.create(randomUUID(), privacy());
    return 2;
  });
}
