// LMS-05 to LMS-11 (D-118): where a course being written is kept. An agency's
// course is in its own tables (app.courses, app.course_drafts, app.course_files);
// a Tendline course is in platform.*. The builder's API, the worker and the sync
// all read and write a course through a CourseStore, so both are built the same way.
import { asc, eq, sql, type SQL } from "drizzle-orm";
import { courseFileKey } from "@tendline/adapter-storage";
import type { CourseDoc, CourseFileKind, CourseFileState, Localized } from "@tendline/contracts";
import { canonical, docOf, type CourseFileFacts, type LiveLesson } from "@tendline/domain";
import type { Tx } from "./client.ts";
import { courseDrafts, courseEnrollments, courseLessons, courses } from "./schema.ts";

export interface StoredCourse {
  id: string;
  /** Written and saved, not published. */
  draft: CourseDoc | null;
  /** What people have. Null: never published. */
  live: CourseDoc | null;
  retired: boolean;
  /** An agency's copy of a Tendline course: the agency cannot change it. */
  byTendline: boolean;
}

export interface NewCourseFile {
  id: string;
  kind: CourseFileKind;
  state: CourseFileState;
  contentType: string | null;
  bytes: number;
  width?: number | null;
  height?: number | null;
  parts?: number | null;
  replaces?: string | null;
  consent?: boolean;
  /** Set only for a copied course, whose files are the first course's. */
  blobKey?: string;
  /** A video's first megabyte, hashed by the browser (LMS-06). */
  fingerprint?: string | null;
  seconds?: number | null;
}

/** A file's row with the facts only the upload steps need. */
export type CourseFileRow = CourseFileFacts;

/** LMS-06: a video upload of the person's own with no part for a while: it stopped. */
export interface StoppedUploadRow {
  id: string;
  courseId: string;
  parts: number;
  received: number[];
  touchedAt: Date | string;
}

export interface CourseStore {
  /** The course, held against other savers until the transaction ends when `lock`. */
  load(id: string, lock?: boolean): Promise<StoredCourse | null>;
  create(id: string, doc: CourseDoc): Promise<void>;
  /** Saves what was written. A draft that says the same as the live course is no draft. */
  saveDraft(course: StoredCourse, doc: CourseDoc): Promise<void>;
  /** Goes back to what people have. Only for a published course. */
  dropDraft(id: string): Promise<void>;
  setRetired(id: string, retired: boolean): Promise<void>;
  files(courseId: string): Promise<CourseFileRow[]>;
  file(courseId: string, fileId: string): Promise<CourseFileRow | null>;
  addFile(courseId: string, f: NewCourseFile): Promise<CourseFileRow>;
  /** One more part of an upload is here. */
  partArrived(fileId: string, n: number): Promise<void>;
  /** The upload goes on: it counts from now for keepDays again. */
  touch(fileId: string): Promise<void>;
  /** The acting person's video uploads with no part for `idleSeconds`, newest first. */
  stoppedUploads(idleSeconds: number): Promise<StoppedUploadRow[]>;
  setState(fileId: string, state: CourseFileState): Promise<void>;
  removeFile(fileId: string): Promise<void>;
}

const FILE_COLUMNS = sql.raw(
  `id, kind, state, error, content_type as "contentType", size_bytes::float8 as bytes, seconds, width, height, blob_key as "blobKey", parts, received, replaces, touched_at as "touchedAt", fingerprint`,
);

/** The file half of a store: the same columns in app.course_files and platform.course_files. */
function fileStore(tx: Tx, table: SQL, tenantId: string | null, by: string | null) {
  const rows = (where: SQL) => tx.execute<CourseFileRow & Record<string, unknown>>(sql`select ${FILE_COLUMNS} from ${table} where ${where} order by created_at, id`);
  return {
    files: async (courseId: string) => [...(await rows(sql`course_id = ${courseId}`))],
    file: async (courseId: string, fileId: string) => (await rows(sql`course_id = ${courseId} and id = ${fileId}`))[0] ?? null,
    addFile: async (courseId: string, f: NewCourseFile) => {
      const [row] = await tx.execute<CourseFileRow & Record<string, unknown>>(sql`
        insert into ${table} (id, course_id, kind, state, content_type, size_bytes, seconds, width, height, blob_key, parts, replaces, consent_at, created_by, fingerprint)
        values (${f.id}, ${courseId}, ${f.kind}, ${f.state}, ${f.contentType}, ${f.bytes}, ${f.seconds ?? null}, ${f.width ?? null}, ${f.height ?? null},
          ${f.blobKey ?? courseFileKey(tenantId, courseId, f.id)}, ${f.parts ?? null}, ${f.replaces ?? null}, ${f.consent ? sql`now()` : null}, ${by}, ${f.fingerprint ?? null})
        returning ${FILE_COLUMNS}`);
      return row!;
    },
    partArrived: async (fileId: string, n: number) => {
      await tx.execute(sql`update ${table} set received = array_append(received, ${n}::int), touched_at = now() where id = ${fileId} and not (${n}::int = any(received))`);
    },
    touch: async (fileId: string) => {
      await tx.execute(sql`update ${table} set touched_at = now() where id = ${fileId}`);
    },
    stoppedUploads: async (idleSeconds: number) => {
      if (!by) return [];
      const found = await tx.execute<StoppedUploadRow & Record<string, unknown>>(sql`
        select id, course_id as "courseId", parts, received, touched_at as "touchedAt" from ${table}
        where created_by = ${by} and kind = 'video' and state = 'uploading' and parts is not null
          and touched_at < now() - make_interval(secs => ${idleSeconds})
        order by touched_at desc, id`);
      return [...found];
    },
    setState: async (fileId: string, state: CourseFileState) => {
      await tx.execute(sql`update ${table} set state = ${state} where id = ${fileId}`);
    },
    removeFile: async (fileId: string) => {
      await tx.execute(sql`delete from ${table} where id = ${fileId}`);
    },
  };
}

type LessonRow = typeof courseLessons.$inferSelect;
export const liveLessonOf = (l: LessonRow): LiveLesson => ({
  id: l.id,
  position: l.position,
  kind: l.kind,
  title: l.title,
  summary: l.summary,
  minutes: l.minutes,
  fileKey: l.fileKey,
  contentType: l.contentType,
  sizeBytes: l.sizeBytes,
  captions: l.captions,
  captionKeys: l.captionKeys,
  mediaKeys: l.mediaKeys,
  body: l.body,
  quiz: l.quiz,
});

/** An agency's courses, inside its own transaction. `by`: the staff member acting. */
export function agencyCourses(tx: Tx, tenantId: string, by: string | null): CourseStore {
  const files = fileStore(tx, sql`app.course_files`, tenantId, by);
  return {
    ...files,
    async load(id, lock = false) {
      const q = tx.select().from(courses).where(eq(courses.id, id));
      const [c] = await (lock ? q.for("update") : q);
      if (!c) return null;
      const [d] = await tx.select({ doc: courseDrafts.doc }).from(courseDrafts).where(eq(courseDrafts.courseId, id));
      let live: CourseDoc | null = null;
      if (c.publishedAt) {
        const rows = await tx.select().from(courseLessons).where(sql`${courseLessons.courseId} = ${id} and ${courseLessons.archivedAt} is null`).orderBy(asc(courseLessons.position));
        live = docOf(c, rows.map(liveLessonOf), await files.files(id));
      }
      return { id, draft: d?.doc ?? null, live, retired: !!c.archivedAt, byTendline: !!c.platformCourseId };
    },
    async create(id, doc) {
      // The key says the course was made on a screen; a course from a folder has the folder's name.
      await tx.insert(courses).values({ id, key: `c-${id}`, title: doc.title, summary: doc.summary, createdBy: by });
      await tx.insert(courseDrafts).values({ courseId: id, doc, updatedBy: by });
    },
    async saveDraft(course, doc) {
      if (course.live && canonical(doc) === canonical(course.live)) {
        await tx.delete(courseDrafts).where(eq(courseDrafts.courseId, course.id));
        return;
      }
      // The list reads a draft's name from the course until it is published.
      if (!course.live) await tx.update(courses).set({ title: doc.title, summary: doc.summary }).where(eq(courses.id, course.id));
      await tx
        .insert(courseDrafts)
        .values({ courseId: course.id, doc, updatedBy: by })
        .onConflictDoUpdate({ target: [courseDrafts.tenantId, courseDrafts.courseId], set: { doc, updatedAt: sql`now()`, updatedBy: by } });
    },
    async dropDraft(id) {
      await tx.delete(courseDrafts).where(eq(courseDrafts.courseId, id));
    },
    async setRetired(id, retired) {
      await tx.update(courses).set({ archivedAt: retired ? sql`now()` : null }).where(eq(courses.id, id));
    },
  };
}

/** Tendline's courses, inside an operator's transaction (withOperator). */
export function platformCourses(tx: Tx, by: string): CourseStore {
  const touched = sql`updated_at = now(), updated_by = ${by}`;
  return {
    ...fileStore(tx, sql`platform.course_files`, null, by),
    async load(id, lock = false) {
      const [c] = await tx.execute<{ draft: CourseDoc | null; live: CourseDoc | null; retired: boolean }>(
        sql`select draft, live, retired_at is not null as retired from platform.courses where id = ${id} ${lock ? sql`for update` : sql``}`,
      );
      return c ? { id, draft: c.draft, live: c.live, retired: c.retired, byTendline: false } : null;
    },
    async create(id, doc) {
      await tx.execute(sql`insert into platform.courses (id, draft, created_by, updated_by) values (${id}, ${JSON.stringify(doc)}::jsonb, ${by}, ${by})`);
    },
    async saveDraft(course, doc) {
      const same = course.live && canonical(doc) === canonical(course.live);
      await tx.execute(sql`update platform.courses set draft = ${same ? null : JSON.stringify(doc)}::jsonb, ${touched} where id = ${course.id}`);
    },
    async dropDraft(id) {
      await tx.execute(sql`update platform.courses set draft = null, ${touched} where id = ${id}`);
    },
    async setRetired(id, retired) {
      await tx.execute(sql`update platform.courses set retired_at = ${retired ? sql`now()` : null}, ${touched} where id = ${id}`);
    },
  };
}

/**
 * Makes these the course's live lessons. A lesson that stays keeps its row, and so
 * everyone's progress on it; one that is gone is archived. A Tendline course's lessons
 * have their own IDs in each agency, and are found by key (the platform lesson's ID).
 */
export async function applyLessons(tx: Tx, courseId: string, lessons: readonly LiveLesson[], findBy: "id" | "key"): Promise<void> {
  const rows = await tx.select({ id: courseLessons.id, key: courseLessons.key }).from(courseLessons).where(eq(courseLessons.courseId, courseId));
  const have = new Map(rows.map((r) => [r[findBy], r.id]));
  const kept = new Set<string>();
  for (const { id, ...values } of lessons) {
    const old = have.get(id);
    if (old) {
      await tx.update(courseLessons).set({ ...values, archivedAt: null }).where(eq(courseLessons.id, old));
      kept.add(old);
    } else {
      const [made] = await tx.insert(courseLessons).values({ ...(findBy === "id" ? { id } : {}), courseId, key: id, ...values }).returning({ id: courseLessons.id });
      kept.add(made!.id);
    }
  }
  for (const r of rows) {
    if (!kept.has(r.id)) await tx.update(courseLessons).set({ archivedAt: sql`coalesce(${courseLessons.archivedAt}, now())` }).where(eq(courseLessons.id, r.id));
  }
  await finishDone(tx, courseId);
}

/** Someone who had done every lesson but one that was just taken out has finished. */
async function finishDone(tx: Tx, courseId: string): Promise<void> {
  await tx
    .update(courseEnrollments)
    .set({ completedAt: sql`now()` })
    .where(sql`${courseEnrollments.courseId} = ${courseId} and ${courseEnrollments.completedAt} is null and ${courseEnrollments.endedAt} is null
      and exists (select 1 from app.course_lessons l where l.course_id = ${courseId} and l.archived_at is null)
      and not exists (
        select 1 from app.course_lessons l where l.course_id = ${courseId} and l.archived_at is null
          and not exists (select 1 from app.lesson_completions d where d.enrollment_id = ${courseEnrollments}.id and d.lesson_id = l.id))`);
}

/** LMS-08: an agency's draft becomes what people see. */
export async function publishAgencyCourse(tx: Tx, course: { id: string; title: Localized; summary: Partial<Localized> }, lessons: readonly LiveLesson[], by: string | null): Promise<void> {
  await tx
    .update(courses)
    .set({ title: course.title, summary: course.summary, loadedAt: sql`now()`, publishedAt: sql`coalesce(${courses.publishedAt}, now())`, publishedBy: by })
    .where(eq(courses.id, course.id));
  await applyLessons(tx, course.id, lessons, "id");
  await tx.delete(courseDrafts).where(eq(courseDrafts.courseId, course.id));
}
