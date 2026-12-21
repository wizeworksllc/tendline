// LMS-05, LMS-08 (D-117): building a course, for the office and the console alike
// (course-desk.ts says how they differ). What is written is a draft, which learners
// never see; publishing makes it what they have. Its files are in course-uploads.ts.
import { randomUUID } from "node:crypto";
import { Hono, type Context, type Env as HonoEnv } from "hono";
import type { StoredCourse } from "@tendline/db";
import {
  CAPTION_LANGUAGES,
  COURSE_LIMITS as L,
  LESSON_KINDS,
  type ContentBlock,
  type CourseDoc,
  type CourseEditor,
  type CoursePreview,
  type CoursePublishPreview,
  type LessonBody,
  type LessonInput,
  type LessonKind,
  type LessonSaved,
  type Localized,
} from "@tendline/contracts";
import { changesOf, copyOf, gapsOf, liveLessons, type CourseFileFacts, type LiveLesson } from "@tendline/domain";
import { wordsOf } from "./content.ts";
import { answer, captionsIn, courseOf, createCopy, editorOf, emptyLesson, lessonIn, Missing, NO_COURSE, NO_FILE, param, Refused, saveLesson, shownTo, toChange, type BuilderHost, type Desk } from "./course-desk.ts";
import { captionsResponse, lessonFileResponse, pictureResponse } from "./course-files.ts";
import { parseCourseInput, parseCourseWords, parseLessonInput } from "./course-input.ts";
import { uploadRoutes } from "./course-uploads.ts";
import { fail } from "./http.ts";
import { Invalid } from "./parse.ts";

/** Words stored as {} mean there are none. */
export const courseSummary = (s: Partial<Localized>): Localized | null => (s.en ? { en: s.en, ...(s.es ? { es: s.es } : {}) } : null);
const bodyOf = (c: Context): Promise<unknown> => c.req.json().catch(() => null);

/** The page with each picture's stored size filled in. Every picture must be one uploaded to this course. */
function withSizes(body: LessonBody, files: readonly CourseFileFacts[]): LessonBody {
  const sized = (b: ContentBlock): ContentBlock => {
    if (b.kind !== "image") return b;
    const p = files.find((f) => f.id === b.mediaId && f.kind === "image");
    if (!p?.width || !p.height) throw new Invalid("A picture was not uploaded to this course. Upload it again");
    return { ...b, width: p.width, height: p.height };
  };
  return Object.fromEntries(Object.entries(body).map(([lang, blocks]) => [lang, blocks.map(sized)]));
}

/** Every word a person typed in a lesson, in both languages. */
const saidIn = (l: LessonInput): string[] => [
  ...[l.title, l.summary, ...l.quiz.flatMap((q) => [q.question, ...q.choices])].flatMap((x) => [x.en ?? "", x.es ?? ""]),
  ...CAPTION_LANGUAGES.flatMap((lang) => wordsOf(l.body[lang] ?? [])),
];

const asLearner = (l: LiveLesson): CoursePreview["lessons"][number] => ({
  id: l.id,
  position: l.position,
  kind: l.kind,
  title: l.title,
  summary: courseSummary(l.summary),
  minutes: l.minutes,
  captions: l.captions,
  body: l.body,
  questions: l.quiz.map((q) => ({ question: q.question, choices: q.choices })),
  state: "open",
  doneOn: null,
});

export interface BuilderOptions<E extends HonoEnv> extends BuilderHost<E> {
  /** After publishing, retiring or putting back is saved: the console tells the agencies here. */
  after?: (c: Context<E>, courseId: string) => Promise<void>;
}

/** The builder's routes, to hang under /courses or /platform/courses. */
export function builderRoutes<E extends HonoEnv>(host: BuilderOptions<E>) {
  const r = new Hono<E>();
  /** One change to the draft, answered with the builder's page as it is after it. */
  const change = (c: Context<E>, detail: Record<string, unknown>, fn: (desk: Desk, course: StoredCourse, doc: CourseDoc) => Promise<void>) =>
    answer(c, async () => {
      const page = await host.build(c, async (desk): Promise<CourseEditor> => {
        const { course, doc } = await toChange(desk, param(c, "id"));
        await fn(desk, course, doc);
        await desk.log(course.id, "update", detail);
        return editorOf(desk, await courseOf(desk, course.id));
      });
      return c.json(page);
    });

  // -------------------------------------------------------------- the course

  r.post("/", (c) =>
    answer(c, async () => {
      const input = parseCourseInput(await bodyOf(c));
      const id = randomUUID();
      await host.build(c, async (desk) => {
        const about: Partial<Localized> = input.about ? { en: input.about } : {};
        if (!input.copyOf) await desk.store.create(id, { title: { en: input.title }, summary: about, lessons: [] });
        else {
          const from = await courseOf(desk, input.copyOf);
          if (from.byTendline) throw new Refused("A Tendline course can't be copied. Tendline keeps it up to date");
          const { doc, files } = copyOf((from.draft ?? from.live)!, input.title, randomUUID);
          await createCopy(desk, id, from.id, input.about ? { ...doc, summary: about } : doc, files);
        }
        await desk.log(id, "create", { copy: !!input.copyOf });
      });
      return c.json({ id }, 201);
    }),
  );

  r.get("/:id/draft", (c) =>
    answer(c, async () => {
      const page = await host.build(c, async (desk): Promise<CourseEditor> => {
        const course = await courseOf(desk, param(c, "id"));
        if (course.byTendline) throw new Missing(NO_COURSE);
        return editorOf(desk, course);
      });
      return c.json(page);
    }),
  );
  r.patch("/:id/draft", async (c) => {
    const input = parseCourseWords(await bodyOf(c));
    return change(c, { words: true }, (desk, course, doc) => desk.store.saveDraft(course, { ...doc, ...input }));
  });
  // Goes back to what people have now.
  r.delete("/:id/draft", (c) =>
    change(c, { discarded: true }, async (desk, course) => {
      if (!course.live) throw new Refused("This course was never published, so there is nothing to go back to");
      await desk.store.dropDraft(course.id);
    }),
  );

  // ------------------------------------------------------------- its lessons

  r.post("/:id/draft/lessons", (c) =>
    answer(c, async () => {
      const kind = ((await bodyOf(c)) as { kind?: unknown } | null)?.kind as LessonKind;
      if (!LESSON_KINDS.includes(kind)) throw new Invalid("Choose a video, a written page or a PDF");
      const made = emptyLesson(kind);
      await host.build(c, async (desk) => {
        const { course, doc } = await toChange(desk, param(c, "id"));
        if (doc.lessons.length >= L.lessons) throw new Invalid(`A course has at most ${L.lessons} lessons`);
        await desk.store.saveDraft(course, { ...doc, lessons: [...doc.lessons, made] });
        await desk.log(course.id, "update", { added: kind });
      });
      return c.json({ id: made.id }, 201);
    }),
  );
  r.put("/:id/draft/lessons/:lessonId", (c) =>
    answer(c, async () => {
      const raw = await bodyOf(c);
      const out = await host.build(c, async (desk): Promise<LessonSaved> => {
        const { course, doc } = await toChange(desk, param(c, "id"));
        const was = lessonIn(doc, param(c, "lessonId"));
        const input = parseLessonInput(was.kind, raw);
        // A video put in from a folder has its length in the lesson, not in the file.
        const next = { ...input, minutes: was.kind === "video" ? was.minutes : input.minutes, body: withSizes(input.body, await desk.store.files(course.id)) };
        await saveLesson(desk, course, doc, { ...was, ...next });
        await desk.log(course.id, "update", { lesson: doc.lessons.indexOf(was) + 1 });
        return { warnings: await desk.warn(saidIn(next)) };
      });
      return c.json(out);
    }),
  );
  r.delete("/:id/draft/lessons/:lessonId", (c) =>
    change(c, { removed: true }, async (desk, course, doc) => {
      const l = lessonIn(doc, param(c, "lessonId"));
      await desk.store.saveDraft(course, { ...doc, lessons: doc.lessons.filter((x) => x !== l) });
    }),
  );
  r.post("/:id/draft/lessons/:lessonId/move", async (c) => {
    const by = ((await bodyOf(c)) as { by?: unknown } | null)?.by;
    if (by !== 1 && by !== -1) throw new Invalid("Move the lesson up or down");
    return change(c, { order: true }, async (desk, course, doc) => {
      const from = doc.lessons.indexOf(lessonIn(doc, param(c, "lessonId")));
      const to = from + by;
      if (to < 0 || to >= doc.lessons.length) return;
      const lessons = [...doc.lessons];
      lessons.splice(to, 0, ...lessons.splice(from, 1));
      await desk.store.saveDraft(course, { ...doc, lessons });
    });
  });
  r.delete("/:id/draft/lessons/:lessonId/captions/:lang", (c) => {
    const lang = param(c, "lang");
    return change(c, { captionsRemoved: lang }, async (desk, course, doc) => {
      const l = lessonIn(doc, param(c, "lessonId"));
      await saveLesson(desk, course, doc, { ...l, captions: Object.fromEntries(Object.entries(l.captions).filter(([k]) => k !== lang)) });
    });
  });
  uploadRoutes(r, host);

  // -------------------------------------------------------------- going live

  r.get("/:id/draft/publish", (c) =>
    answer(c, async () => {
      const out = await host.build(c, async (desk): Promise<CoursePublishPreview> => {
        const { course, doc } = await toChange(desk, param(c, "id"));
        return { ...changesOf(course.live, doc), ...(await desk.people(course.id)) };
      });
      return c.json(out);
    }),
  );
  const settle = (c: Context<E>, what: "published" | "retired" | "restored", fn: (desk: Desk, course: StoredCourse) => Promise<void>) =>
    answer(c, async () => {
      const id = param(c, "id");
      await host.build(c, async (desk) => {
        const course = await courseOf(desk, id, true);
        if (course.byTendline) throw new Refused("Tendline keeps this course up to date, so it can't be changed here");
        await fn(desk, course);
        await desk.settled(id, what);
      });
      await host.after?.(c, id);
      return c.body(null, 204);
    });
  r.post("/:id/publish", (c) =>
    settle(c, "published", async (desk, course) => {
      if (course.retired) throw new Refused("This course is retired. Put it back first");
      if (!course.draft) throw new Refused("Nothing has changed since this course was published");
      const files = await desk.store.files(course.id);
      if (gapsOf(course.draft, files).some((g) => g.must)) throw new Refused("Some lessons are not finished. Finish them before you publish");
      await desk.publish(course, course.draft, liveLessons(course.draft, files));
    }),
  );
  r.post("/:id/retire", (c) => settle(c, "retired", (desk, course) => desk.store.setRetired(course.id, true)));
  r.post("/:id/restore", (c) => settle(c, "restored", (desk, course) => desk.store.setRetired(course.id, false)));

  // ------------------------------------------------- the course as people see it

  r.get("/:id/preview", (c) =>
    answer(c, async () => {
      const page = await host.read(c, async (desk, builder): Promise<CoursePreview> => {
        const { course, draft, doc, lessons } = await shownTo(desk, param(c, "id"), builder);
        await desk.log(course.id, "view", { preview: true });
        return { id: course.id, title: doc.title, summary: courseSummary(doc.summary), draft, byTendline: course.byTendline, lessons: lessons.map(asLearner), notReady: lessons.filter((l) => (l.kind === "page" ? !l.body?.en?.length : !l.fileKey)).map((l) => l.id) };
      });
      return c.json(page);
    }),
  );
  const previewed = (c: Context<E>, send: (l: LiveLesson) => Promise<Response | null>) =>
    answer(c, async () => {
      const { lessons } = await host.read(c, (desk, builder) => shownTo(desk, param(c, "id"), builder));
      const l = lessons.find((x) => x.id === param(c, "lessonId"));
      return (l && (await send(l))) ?? fail(c, 404, "NOT_FOUND", NO_FILE);
    });
  r.get("/:id/preview/lessons/:lessonId/file", (c) => previewed(c, (l) => lessonFileResponse(host.storage, l, c.req.header("range") ?? "")));
  r.get("/:id/preview/lessons/:lessonId/captions/:lang", (c) => previewed(c, (l) => captionsResponse(host.storage, l, captionsIn(c))));
  r.get("/:id/preview/lessons/:lessonId/media/:mediaId", (c) => previewed(c, (l) => pictureResponse(host.storage, l, param(c, "mediaId"))));

  return r;
}
