// The rules of building a course (LMS-05 to LMS-08, D-118), with no database and no
// screens: what is missing before it can go out, what a lesson becomes when it is
// published, and what is different from the version people have.
import {
  CAPTION_LANGUAGES,
  COURSE_LIMITS,
  readMinutesOf,
  type CaptionLanguage,
  type ContentBlock,
  type CourseDoc,
  type CourseDocLesson,
  type CourseFileError,
  type CourseFileInfo,
  type CourseFileKind,
  type CourseFileState,
  type CourseGap,
  type CourseGapCode,
  type CoursePublishPreview,
  type CourseStatus,
  type LessonBody,
  type LessonKind,
  type LessonReadiness,
  type Localized,
  type QuizQuestion,
} from "@tendline/contracts";

/** What the server keeps about one file of a course. */
export interface CourseFileFacts {
  id: string;
  kind: CourseFileKind;
  state: CourseFileState;
  error: CourseFileError | null;
  contentType: string | null;
  bytes: number;
  seconds: number | null;
  width: number | null;
  height: number | null;
  blobKey: string;
  parts: number | null;
  received: number[];
  /** The video this one takes the place of. */
  replaces: string | null;
  /** When the last part of an upload arrived (0182). */
  touchedAt?: Date | string | null;
  /** SHA-256 of the video's first bytes, as the browser said when the upload started. */
  fingerprint?: string | null;
}

/** A lesson as learners' pages read it: the course_lessons columns. */
export interface LiveLesson {
  id: string;
  position: number;
  kind: LessonKind;
  title: Localized;
  summary: Partial<Localized>;
  minutes: number | null;
  fileKey: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  captions: CaptionLanguage[];
  captionKeys: Partial<Record<CaptionLanguage, string>>;
  mediaKeys: Record<string, string>;
  body: LessonBody | null;
  quiz: QuizQuestion[];
}

const byId = (files: readonly CourseFileFacts[]) => new Map(files.map((f) => [f.id, f]));
const blocksOf = (body: LessonBody): ContentBlock[] => CAPTION_LANGUAGES.flatMap((lang) => body[lang] ?? []);

/** The pictures a lesson's page shows, by ID. */
export const picturesOf = (body: LessonBody): string[] => [...new Set(blocksOf(body).flatMap((b) => (b.kind === "image" ? [b.mediaId] : [])))];

/** Every file a course names: what may not be cleared away. */
export function filesOf(doc: CourseDoc): Set<string> {
  return new Set(doc.lessons.flatMap((l) => [...(l.file ? [l.file] : []), ...Object.values(l.captions), ...picturesOf(l.body)]));
}

/** LMS-06: when an unfinished upload is cleared away: COURSE_LIMITS.keepDays after its last part. */
export function keepUntil(touched: Date | string | null | undefined): string | null {
  if (!touched) return null;
  return new Date(new Date(touched).getTime() + COURSE_LIMITS.keepDays * 86_400_000).toISOString();
}

export function fileInfo(f: CourseFileFacts): CourseFileInfo {
  const percent = f.state === "uploading" ? Math.floor((f.received.length / Math.max(1, f.parts ?? 1)) * 100) : 100;
  return { id: f.id, kind: f.kind, state: f.state, error: f.error, bytes: f.bytes, seconds: f.seconds, percent, hasOld: !!f.replaces, keepUntil: f.state === "uploading" ? keepUntil(f.touchedAt) : null };
}

/** A lesson's length in whole minutes: a video's own, a page's from its words, a PDF's as the person said. */
export function lengthOf(l: CourseDocLesson, file: CourseFileFacts | undefined): number | null {
  if (l.kind === "page") return l.body.en?.length ? readMinutesOf(l.body.en) : null;
  if (l.kind === "video" && file?.seconds != null) return Math.max(1, Math.ceil(file.seconds / 60));
  return l.minutes;
}

/** Why a lesson cannot go out yet, or null. */
function blocker(l: CourseDocLesson, file: CourseFileFacts | undefined): CourseGapCode | null {
  if (l.kind === "page") return l.body.en?.length ? null : "no_words";
  if (!file) return "no_file";
  if (file.state === "uploading") return "uploading";
  if (file.state === "waiting" || file.state === "processing") return "preparing";
  return file.state === "failed" ? "file_failed" : null;
}

export function readinessOf(l: CourseDocLesson, file: CourseFileFacts | undefined): LessonReadiness {
  const code = blocker(l, file);
  if (code === "uploading" || code === "preparing") return code;
  return code || !l.title.en ? "unfinished" : "ready";
}

/** Whether every word of a lesson is in Spanish too. Its captions are a gap of their own. */
export function lessonInSpanish(l: CourseDocLesson): boolean {
  return (
    !!l.title.es &&
    (!l.summary.en || !!l.summary.es) &&
    (l.kind !== "page" || !!l.body.es?.length) &&
    l.quiz.every((q) => !!q.question.es && q.choices.every((c) => !!c.es))
  );
}
const courseInSpanish = (doc: CourseDoc) => !!doc.title.es && (!doc.summary.en || !!doc.summary.es);

/** What is missing, the things that must be done first. */
export function gapsOf(doc: CourseDoc, files: readonly CourseFileFacts[]): CourseGap[] {
  const known = byId(files);
  const gap = (code: CourseGapCode, must: boolean, l: CourseDocLesson | null = null, more: Partial<CourseGap> = {}): CourseGap => ({
    code, must, lessonId: l?.id ?? null, position: l ? doc.lessons.indexOf(l) + 1 : null, percent: null, count: null, ...more,
  });
  const must: CourseGap[] = doc.lessons.length ? [] : [gap("no_lessons", true)];
  const later: CourseGap[] = [];
  for (const l of doc.lessons) {
    const file = l.file ? known.get(l.file) : undefined;
    const code = blocker(l, file);
    if (!l.title.en) must.push(gap("no_name", true, l));
    if (code) must.push(gap(code, true, l, code === "uploading" ? { percent: fileInfo(file!).percent } : {}));
    if (l.kind === "video" && file) {
      if (!Object.keys(l.captions).length) later.push(gap("no_captions", false, l));
      else if (!l.captions.es) later.push(gap("no_spanish_captions", false, l));
    }
  }
  if (!courseInSpanish(doc)) later.push(gap("no_spanish_name", false));
  const english = doc.lessons.filter((l) => l.title.en && !lessonInSpanish(l));
  if (english.length) later.push(gap("no_spanish_lessons", false, english[0]!, { count: english.length }));
  return [...must, ...later];
}

export function statusOf(c: { draft: CourseDoc | null; live: CourseDoc | null; retired: boolean }): CourseStatus {
  if (c.retired) return "retired";
  if (!c.live) return "draft";
  if (c.draft) return "changed";
  return courseInSpanish(c.live) && c.live.lessons.every(lessonInSpanish) ? "live" : "no_spanish";
}

/** The same value always gives the same text, whatever order its keys were stored in. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object") {
    const pairs = Object.entries(v).filter(([, x]) => x !== undefined && x !== null).sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${pairs.map(([k, x]) => `${JSON.stringify(k)}:${canonical(x)}`).join(",")}}`;
  }
  return JSON.stringify(v ?? null);
}

/** What learners get. Call it only when gapsOf has nothing that must be done. */
export function liveLessons(doc: CourseDoc, files: readonly CourseFileFacts[]): LiveLesson[] {
  const known = byId(files);
  const keys = (ids: Array<[string, string]>) => Object.fromEntries(ids.flatMap(([k, id]) => (known.has(id) ? [[k, known.get(id)!.blobKey]] : [])));
  return doc.lessons.map((l, i): LiveLesson => {
    const file = l.kind === "page" || !l.file ? undefined : known.get(l.file);
    const captionKeys: Partial<Record<CaptionLanguage, string>> = l.kind === "video" ? keys(Object.entries(l.captions)) : {};
    return {
      id: l.id,
      position: i + 1,
      kind: l.kind,
      title: l.title,
      summary: l.summary,
      minutes: lengthOf(l, file),
      fileKey: file?.blobKey ?? null,
      contentType: file?.contentType ?? null,
      sizeBytes: file?.bytes ?? null,
      captions: CAPTION_LANGUAGES.filter((lang) => captionKeys[lang]),
      captionKeys,
      mediaKeys: l.kind === "page" ? keys(picturesOf(l.body).map((id) => [id, id])) : {},
      body: l.kind === "page" ? l.body : null,
      quiz: l.quiz,
    };
  });
}

/** The live lessons as a draft to change: the reverse of liveLessons. A file is found by where it is stored. */
export function docOf(course: { title: Localized; summary: Partial<Localized> }, lessons: readonly LiveLesson[], files: readonly CourseFileFacts[]): CourseDoc {
  const byKey = new Map(files.map((f) => [f.blobKey, f]));
  return {
    title: course.title,
    summary: course.summary,
    lessons: lessons.map((l) => ({
      id: l.id,
      kind: l.kind,
      title: l.title,
      summary: l.summary,
      // A page's length comes from its words and a video's from the video, so they are not something a person wrote.
      minutes: l.kind === "page" || (l.fileKey && byKey.get(l.fileKey)?.seconds != null) ? null : l.minutes,
      file: (l.fileKey && byKey.get(l.fileKey)?.id) || null,
      captions: Object.fromEntries(Object.entries(l.captionKeys).flatMap(([lang, key]) => (byKey.has(key) ? [[lang, byKey.get(key)!.id]] : []))),
      body: l.body ?? {},
      quiz: l.quiz,
    })),
  };
}

/** What publishing `next` changes for people who have `live`. */
export function changesOf(live: CourseDoc | null, next: CourseDoc): Pick<CoursePublishPreview, "first" | "added" | "removed" | "changed" | "newQuestions"> {
  const before = new Map(live?.lessons.map((l) => [l.id, l]) ?? []);
  const kept = next.lessons.filter((l) => before.has(l.id));
  const names = (xs: CourseDocLesson[]) => xs.map((l): Localized => l.title);
  return {
    first: !live,
    added: names(next.lessons.filter((l) => !before.has(l.id))),
    removed: names(live?.lessons.filter((l) => !next.lessons.some((x) => x.id === l.id)) ?? []),
    changed: names(kept.filter((l) => canonical({ ...l, quiz: null }) !== canonical({ ...before.get(l.id)!, quiz: null }))),
    newQuestions: names(kept.filter((l) => canonical(l.quiz) !== canonical(before.get(l.id)!.quiz))),
  };
}

/** A copy with IDs of its own, and which file became which. `newId` makes one ID. */
export function copyOf(doc: CourseDoc, title: string, newId: () => string): { doc: CourseDoc; files: Map<string, string> } {
  const files = new Map([...filesOf(doc)].map((id) => [id, newId()]));
  const body = (b: LessonBody): LessonBody =>
    Object.fromEntries(Object.entries(b).map(([lang, blocks]) => [lang, blocks.map((x) => (x.kind === "image" ? { ...x, mediaId: files.get(x.mediaId)! } : x))]));
  const lessons = doc.lessons.map((l) => ({
    ...l,
    id: newId(),
    file: l.file && files.get(l.file)!,
    captions: Object.fromEntries(Object.entries(l.captions).map(([lang, id]) => [lang, files.get(id)!])),
    body: body(l.body),
  }));
  // The Spanish name was the first course's own, so it is written again.
  return { doc: { title: { en: title }, summary: doc.summary, lessons }, files };
}
