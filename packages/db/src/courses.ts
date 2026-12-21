// LMS-01, LMS-04: load a training course from a folder. The agency sends its
// course as files: course.json, then each lesson's video or PDF and its
// captions. Loading the same folder again updates the course in place, so a
// person's progress on a lesson that stays is kept. A lesson taken out of
// course.json is archived, never deleted.
//
// A lesson's length: for an MP4 video it comes from the video itself (rounded
// up to whole minutes), so the page never shows a length the video disagrees
// with. "minutes" in course.json is used for PDFs and WebM videos.
//
// course.json:
// {
//   "title": { "en": "Parent training", "es": "Capacitación para padres" },
//   "summary": { "en": "...", "es": "..." },
//   "lessons": [
//     { "key": "warning-signs", "title": {...}, "summary": {...}, "minutes": 6,
//       "file": "warning-signs.mp4", "captions": { "en": "warning-signs.en.vtt", "es": "warning-signs.es.vtt" },
//       "quiz": [{ "question": {...}, "choices": [{...}, {...}], "answer": 1 }] }
//   ]
// }
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { and, eq, isNull, notInArray, sql } from "drizzle-orm";
import { CAPTION_LANGUAGES, type CaptionLanguage, type Localized, type QuizQuestion } from "@tendline/contracts";
import type { Tx } from "./client.ts";
import { courseDrafts, courseFiles, courseLessons, courses } from "./schema.ts";

/** Stores bytes at a key: the storage adapter's put. */
export type PutCourseFile = (key: string, bytes: Uint8Array, contentType: string) => Promise<void>;

const KEY = /^[a-z0-9][a-z0-9-]{0,62}$/;
/** 2 GB: a long lesson video at a phone-friendly size is far smaller. */
const MAX_FILE = 2 * 1024 * 1024 * 1024;

class CourseError extends Error {}

function localized(v: unknown, where: string, optional = false): Localized | null {
  if (v === undefined && optional) return null;
  const o = v as Record<string, unknown> | null;
  if (!o || typeof o !== "object" || typeof o.en !== "string" || !o.en.trim()) throw new CourseError(`${where} needs English words: {"en": "..."}`);
  if (o.es !== undefined && (typeof o.es !== "string" || !o.es.trim())) throw new CourseError(`${where}: "es" must be words or left out`);
  if (o.en.length > 2000 || (typeof o.es === "string" && o.es.length > 2000)) throw new CourseError(`${where} is longer than 2,000 characters`);
  return { en: o.en.trim(), ...(typeof o.es === "string" ? { es: o.es.trim() } : {}) };
}

/** What a file is, from its first bytes: never from its name. */
function sniff(bytes: Uint8Array): "video/mp4" | "video/webm" | "application/pdf" | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(4, 8) === "ftyp") return "video/mp4";
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "video/webm";
  if (ascii(0, 5) === "%PDF-") return "application/pdf";
  return null;
}

/**
 * An MP4's length in seconds, from its movie header (moov > mvhd), or null when
 * the header is not found. Only box headers are read, never the media.
 */
export function mp4Seconds(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const type = (at: number) => String.fromCharCode(bytes[at + 4]!, bytes[at + 5]!, bytes[at + 6]!, bytes[at + 7]!);
  const walk = (from: number, to: number): number | null => {
    let at = from;
    while (at + 8 <= to) {
      let size = view.getUint32(at);
      let header = 8;
      if (size === 1) {
        if (at + 16 > to) return null;
        size = Number(view.getBigUint64(at + 8));
        header = 16;
      } else if (size === 0) size = to - at;
      if (size < header || at + size > to) return null;
      const t = type(at);
      if (t === "moov") return walk(at + header, at + size);
      if (t === "mvhd") {
        const body = at + header;
        const version = bytes[body]!;
        const timescale = view.getUint32(body + (version === 1 ? 20 : 12));
        const duration = version === 1 ? Number(view.getBigUint64(body + 24)) : view.getUint32(body + 16);
        return timescale > 0 ? duration / timescale : null;
      }
      at += size;
    }
    return null;
  };
  return walk(0, bytes.byteLength);
}

interface LessonFile {
  key: string;
  title: Localized;
  summary: Localized | null;
  minutes: number | null;
  file: string;
  captions: Partial<Record<CaptionLanguage, string>>;
  quiz: QuizQuestion[];
}

function parseLesson(v: unknown, i: number): LessonFile {
  const o = (v ?? {}) as Record<string, unknown>;
  const where = `Lesson ${i + 1}`;
  if (typeof o.key !== "string" || !KEY.test(o.key)) throw new CourseError(`${where} needs a "key" of lower-case letters, digits and dashes`);
  if (typeof o.file !== "string" || basename(o.file) !== o.file) throw new CourseError(`${where} needs a "file" in the course folder`);
  if (o.minutes !== undefined && (!Number.isInteger(o.minutes) || (o.minutes as number) < 1 || (o.minutes as number) > 240)) throw new CourseError(`${where}: "minutes" is a whole number from 1 to 240`);
  const captions: Partial<Record<CaptionLanguage, string>> = {};
  for (const [lang, file] of Object.entries((o.captions ?? {}) as Record<string, unknown>)) {
    if (!(CAPTION_LANGUAGES as readonly string[]).includes(lang)) throw new CourseError(`${where}: captions come in ${CAPTION_LANGUAGES.join(" and ")}`);
    if (typeof file !== "string" || basename(file) !== file) throw new CourseError(`${where}: each captions file must be in the course folder`);
    captions[lang as CaptionLanguage] = file;
  }
  const quiz = ((o.quiz ?? []) as unknown[]).map((q, n): QuizQuestion => {
    const qo = (q ?? {}) as Record<string, unknown>;
    const choices = Array.isArray(qo.choices) ? qo.choices.map((c, k) => localized(c, `${where}, question ${n + 1}, choice ${k + 1}`)!) : [];
    if (choices.length < 2 || choices.length > 5) throw new CourseError(`${where}, question ${n + 1} needs 2 to 5 choices`);
    if (!Number.isInteger(qo.answer) || (qo.answer as number) < 0 || (qo.answer as number) >= choices.length) throw new CourseError(`${where}, question ${n + 1}: "answer" is the number of the right choice, from 0`);
    return { question: localized(qo.question, `${where}, question ${n + 1}`)!, choices, answer: qo.answer as number };
  });
  if (quiz.length > 10) throw new CourseError(`${where} has more than 10 questions`);
  return {
    key: o.key,
    title: localized(o.title, `${where} title`)!,
    summary: localized(o.summary, `${where} summary`, true),
    minutes: (o.minutes as number | undefined) ?? null,
    file: o.file,
    captions,
    quiz,
  };
}

/** The stored files as rows of course_files (0179), so the course can be changed on the screens later. */
async function recordFiles(tx: Tx, courseId: string, files: Array<Pick<typeof courseFiles.$inferInsert, "kind" | "contentType" | "sizeBytes" | "seconds" | "blobKey">>): Promise<void> {
  for (const f of files) {
    const had = await tx.update(courseFiles).set(f).where(eq(courseFiles.blobKey, f.blobKey)).returning({ id: courseFiles.id });
    if (!had.length) await tx.insert(courseFiles).values({ courseId, state: "ready", ...f });
  }
}

/**
 * Loads the course in `folder` into the agency `tx` runs as, with `key` its
 * name. Every file is read and checked before anything is written.
 */
export async function loadCourse(tx: Tx, tenantId: string, key: string, folder: string, put: PutCourseFile): Promise<{ courseId: string; lessons: number; archived: number }> {
  if (!KEY.test(key)) throw new CourseError("The course folder's name must be lower-case letters, digits and dashes");
  const raw = JSON.parse(await readFile(join(folder, "course.json"), "utf8")) as Record<string, unknown>;
  const title = localized(raw.title, "The course title")!;
  const summary = localized(raw.summary, "The course summary", true);
  if (!Array.isArray(raw.lessons) || raw.lessons.length === 0 || raw.lessons.length > 100) throw new CourseError("A course has 1 to 100 lessons");
  const lessons = raw.lessons.map(parseLesson);
  if (new Set(lessons.map((l) => l.key)).size !== lessons.length) throw new CourseError("Two lessons have the same key");

  // Read and check every file first.
  const files = await Promise.all(
    lessons.map(async (l) => {
      const bytes = new Uint8Array(await readFile(join(folder, l.file)));
      const type = sniff(bytes);
      if (!type) throw new CourseError(`${l.file} is not an MP4 or WebM video or a PDF`);
      if (bytes.byteLength > MAX_FILE) throw new CourseError(`${l.file} is larger than 2 GB`);
      if (type === "application/pdf" && Object.keys(l.captions).length) throw new CourseError(`${l.file} is a PDF: captions are for videos`);
      const captions = await Promise.all(
        Object.entries(l.captions).map(async ([lang, name]) => {
          const text = await readFile(join(folder, name!));
          if (!text.subarray(0, 9).toString("utf8").trimStart().startsWith("WEBVTT")) throw new CourseError(`${name} is not a WebVTT captions file`);
          return { lang: lang as CaptionLanguage, bytes: new Uint8Array(text) };
        }),
      );
      const seconds = type === "video/mp4" ? mp4Seconds(bytes) : null;
      return { bytes, type, captions, minutes: seconds === null ? l.minutes : Math.max(1, Math.ceil(seconds / 60)) };
    }),
  );

  const [course] = await tx
    .insert(courses)
    .values({ key, title, summary: summary ?? {}, publishedAt: sql`now()` })
    .onConflictDoUpdate({ target: [courses.tenantId, courses.key], set: { title, summary: summary ?? {}, loadedAt: sql`now()`, publishedAt: sql`coalesce(${courses.publishedAt}, now())`, archivedAt: null } })
    .returning({ id: courses.id });
  const courseId = course!.id;
  // The folder is the course now: anything half written on the screens is dropped.
  await tx.delete(courseDrafts).where(eq(courseDrafts.courseId, courseId));
  const existing = new Map((await tx.select({ id: courseLessons.id, key: courseLessons.key }).from(courseLessons).where(eq(courseLessons.courseId, courseId))).map((r) => [r.key, r.id]));

  for (const [i, l] of lessons.entries()) {
    const f = files[i]!;
    const id = existing.get(l.key) ?? randomUUID();
    const fileKey = `tenants/${tenantId}/courses/${courseId}/lessons/${id}`;
    await put(fileKey, f.bytes, f.type);
    const captionKeys = Object.fromEntries(f.captions.map((c) => [c.lang, `${fileKey}.${c.lang}.vtt`]));
    for (const c of f.captions) await put(captionKeys[c.lang]!, c.bytes, "text/vtt");
    const values = {
      position: i + 1,
      kind: f.type === "application/pdf" ? ("document" as const) : ("video" as const),
      title: l.title,
      summary: l.summary ?? {},
      minutes: f.minutes,
      fileKey,
      contentType: f.type,
      sizeBytes: f.bytes.byteLength,
      captions: f.captions.map((c) => c.lang).sort(),
      captionKeys,
      mediaKeys: {},
      body: null,
      quiz: l.quiz,
      archivedAt: null,
    };
    if (existing.has(l.key)) await tx.update(courseLessons).set(values).where(eq(courseLessons.id, id));
    else await tx.insert(courseLessons).values({ id, courseId, key: l.key, ...values });
    await recordFiles(tx, courseId, [
      { kind: values.kind, contentType: f.type, sizeBytes: f.bytes.byteLength, seconds: f.type === "video/mp4" && f.minutes ? f.minutes * 60 : null, blobKey: fileKey },
      ...f.captions.map((c) => ({ kind: "captions" as const, contentType: "text/vtt", sizeBytes: c.bytes.byteLength, seconds: null, blobKey: captionKeys[c.lang]! })),
    ]);
  }
  const archived = await tx
    .update(courseLessons)
    .set({ archivedAt: sql`now()` })
    .where(and(eq(courseLessons.courseId, courseId), isNull(courseLessons.archivedAt), notInArray(courseLessons.key, lessons.map((l) => l.key))))
    .returning({ id: courseLessons.id });
  return { courseId, lessons: lessons.length, archived: archived.length };
}

export { CourseError };
