// LMS-05 to LMS-08 (D-118): what the course builder's routes work with. The office
// (/courses/:id/draft, the agency's own courses) and the console
// (/platform/courses/:id/draft, Tendline's courses) each give a host: who may build,
// where the course is kept, and what publishing does.
import { randomUUID } from "node:crypto";
import type { Context, Env as HonoEnv } from "hono";
import type { CourseStore, StoredCourse } from "@tendline/db";
import type { StorageAdapter } from "@tendline/adapter-storage";
import { CAPTION_LANGUAGES, type CaptionLanguage, type ContentWarning, type CourseDoc, type CourseDocLesson, type CourseEditor, type LessonKind } from "@tendline/contracts";
import { fileInfo, gapsOf, lengthOf, liveLessons, picturesOf, readinessOf, statusOf, type LiveLesson } from "@tendline/domain";
import { fail, UUID } from "./http.ts";

export const NO_COURSE = "No course with that ID";
export const NO_LESSON = "No lesson with that ID";
export const NO_FILE = "No file with that ID";

/** The course, lesson or file in the address is not there, or not this person's: 404. */
export class Missing extends Error {}
/** What was asked cannot be done to this course now: 409, with what to do. */
export class Refused extends Error {}

/** One transaction of the host, with the course's store and what the host adds. */
export interface Desk {
  store: CourseStore;
  /** Writes one row to the host's log. Counts and lesson numbers only. */
  log(courseId: string, action: "view" | "create" | "update", detail: Record<string, unknown>): Promise<void>;
  /** Words that look like a client's (CONTENT-07). The console has no clients to look in. */
  warn(texts: readonly string[]): Promise<ContentWarning[]>;
  /** A published course's lessons as learners have them. */
  live(course: StoredCourse): Promise<LiveLesson[]>;
  /** People taking the course now, and people who finished it. */
  people(courseId: string): Promise<{ taking: number; finished: number }>;
  /** Writes that the course was published, retired or put back. */
  settled(courseId: string, what: "published" | "retired" | "restored"): Promise<void>;
  /** Makes the draft what people see. */
  publish(course: StoredCourse, doc: CourseDoc, lessons: LiveLesson[]): Promise<void>;
}

export interface BuilderHost<E extends HonoEnv> {
  storage: StorageAdapter;
  /** The folder for new files: the agency's ID, or null for Tendline's. */
  owner(c: Context<E>): string | null;
  /** Runs one transaction for someone who may build courses; anyone else is refused. */
  build<T>(c: Context<E>, fn: (desk: Desk) => Promise<T>): Promise<T>;
  /** Runs one transaction for someone who may read courses. `builder`: they may build too, so they see drafts. */
  read<T>(c: Context<E>, fn: (desk: Desk, builder: boolean) => Promise<T>): Promise<T>;
}

/** Turns the errors above into answers. Anything else goes to the app's own handler. */
export async function answer(c: Context, fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof Missing) return fail(c, 404, "NOT_FOUND", e.message);
    if (e instanceof Refused) return fail(c, 409, "NOT_NOW", e.message);
    throw e;
  }
}

/** A part of the address, there on every route that asks for it. */
export const param = (c: Context, name: string): string => c.req.param(name) ?? "";
/** The captions language in the address. */
export function captionsIn(c: Context): CaptionLanguage {
  const lang = CAPTION_LANGUAGES.find((x) => x === param(c, "lang"));
  if (!lang) throw new Missing(NO_FILE);
  return lang;
}

export const emptyLesson = (kind: LessonKind): CourseDocLesson => ({ id: randomUUID(), kind, title: { en: "" }, summary: {}, minutes: null, file: null, captions: {}, body: {}, quiz: [] });

export async function courseOf(desk: Desk, id: string, lock = false): Promise<StoredCourse> {
  const course = UUID.test(id) ? await desk.store.load(id, lock) : null;
  if (!course) throw new Missing(NO_COURSE);
  return course;
}

/** What the builder shows: the draft, or what is live when nothing was changed since. */
export const writtenOf = (course: StoredCourse): CourseDoc => {
  const doc = course.draft ?? course.live;
  if (!doc) throw new Missing(NO_COURSE);
  return doc;
};

/** The course held for a change. A retired course is put back first; a Tendline course is never the agency's to change. */
export async function toChange(desk: Desk, id: string): Promise<{ course: StoredCourse; doc: CourseDoc }> {
  const course = await courseOf(desk, id, true);
  if (course.byTendline) throw new Refused("Tendline keeps this course up to date, so it can't be changed here");
  if (course.retired) throw new Refused("This course is retired. Put it back first");
  return { course, doc: writtenOf(course) };
}

export function lessonIn(doc: CourseDoc, lessonId: string): CourseDocLesson {
  const l = doc.lessons.find((x) => x.id === lessonId);
  if (!l) throw new Missing(NO_LESSON);
  return l;
}

/** Saves the draft with one lesson changed. */
export async function saveLesson(desk: Desk, course: StoredCourse, doc: CourseDoc, next: CourseDocLesson): Promise<void> {
  await desk.store.saveDraft(course, { ...doc, lessons: doc.lessons.map((l) => (l.id === next.id ? next : l)) });
}

export async function editorOf(desk: Desk, course: StoredCourse): Promise<CourseEditor> {
  const doc = writtenOf(course);
  const files = await desk.store.files(course.id);
  const known = new Map(files.map((f) => [f.id, f]));
  const lessons = doc.lessons.map((l) => {
    const file = l.file ? known.get(l.file) : undefined;
    return { ...l, length: lengthOf(l, file), readiness: readinessOf(l, file), fileInfo: file ? fileInfo(file) : null };
  });
  return {
    id: course.id,
    status: statusOf(course),
    published: !!course.live,
    changed: !!course.live && !!course.draft,
    title: doc.title,
    summary: doc.summary,
    lessons,
    minutes: lessons.reduce((n, l) => n + (l.length ?? 0), 0),
    gaps: gapsOf(doc, files),
  };
}

/** The lessons as a learner would see them: the draft for a builder, what is live for anyone else. */
export async function shownTo(desk: Desk, id: string, builder: boolean): Promise<{ course: StoredCourse; draft: boolean; doc: CourseDoc; lessons: LiveLesson[] }> {
  const course = await courseOf(desk, id);
  if (builder && course.draft) {
    const ready = (await desk.store.files(id)).filter((f) => f.state === "ready");
    return { course, draft: true, doc: course.draft, lessons: liveLessons(course.draft, ready) };
  }
  if (!course.live || (course.retired && !builder)) throw new Missing(NO_COURSE);
  return { course, draft: false, doc: course.live, lessons: await desk.live(course) };
}

/** A copied course names the same stored files through rows of its own. A video still on its way is left behind. */
export async function createCopy(desk: Desk, id: string, fromId: string, doc: CourseDoc, ids: Map<string, string>): Promise<void> {
  const ready = (await desk.store.files(fromId)).filter((f) => ids.has(f.id) && f.state === "ready");
  const kept = new Set(ready.map((f) => ids.get(f.id)));
  if (doc.lessons.some((l) => picturesOf(l.body).some((p) => !kept.has(p)))) throw new Refused("A picture in that course is missing. Fix it there before you copy it");
  const lessons = doc.lessons.map((l) => ({
    ...l,
    file: l.file && kept.has(l.file) ? l.file : null,
    captions: Object.fromEntries(Object.entries(l.captions).filter(([, f]) => kept.has(f))),
  }));
  await desk.store.create(id, { ...doc, lessons });
  for (const f of ready) {
    await desk.store.addFile(id, { id: ids.get(f.id)!, kind: f.kind, state: "ready", contentType: f.contentType, bytes: f.bytes, seconds: f.seconds, width: f.width, height: f.height, blobKey: f.blobKey });
  }
}
