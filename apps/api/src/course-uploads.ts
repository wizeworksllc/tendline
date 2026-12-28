// LMS-06, LMS-07 (D-118): sending a course its files. A PDF, picture or captions file
// is one upload, and the lesson has it at once. A video is started, sent in parts and
// finished; then the worker (apps/worker/src/videos.ts) makes the copy people watch.
import { randomUUID } from "node:crypto";
import type { Context, Env as HonoEnv, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { CourseFileRow } from "@tendline/db";
import { courseFileKey, partKey } from "@tendline/adapter-storage";
import { COURSE_LIMITS as L, CONTENT_MEDIA_LIMITS, NOT_SAME_VIDEO, type ContentMedia, type CourseDocLesson, type CourseFileKind, type LessonKind, type StoppedUpload, type VideoUpload } from "@tendline/contracts";
import { fileInfo, keepUntil } from "@tendline/domain";
import { prepareMedia } from "./content-media.ts";
import { answer, captionsIn, courseOf, lessonIn, Missing, NO_FILE, param, Refused, saveLesson, toChange, type BuilderHost, type Desk } from "./course-desk.ts";
import { looksLikeVideo, streamFile, toVtt } from "./course-files.ts";
import { fail, UUID } from "./http.ts";
import { Invalid } from "./parse.ts";

/** The one file of a multipart upload. */
async function sentFile(c: Context, choose: string): Promise<File> {
  const form = await c.req.parseBody().catch(() => null);
  if (!(form?.file instanceof File) || form.file.size === 0) throw new Invalid(choose);
  return form.file;
}
const limit = (bytes: number, message: string) => bodyLimit({ maxSize: bytes + 64 * 1024, onError: (c) => fail(c, 400, "TOO_LARGE", message) });

function mustBe(l: CourseDocLesson, kind: LessonKind, message: string): void {
  if (l.kind !== kind) throw new Refused(message);
}

const FINGERPRINT = /^[0-9a-f]{64}$/;

/** A video's size and fingerprint, as the browser says them. */
function videoFacts(raw: unknown): { bytes: number; fingerprint: string } {
  const b = raw as { bytes?: unknown; fingerprint?: unknown } | null;
  const bytes = b?.bytes;
  if (typeof bytes !== "number" || !Number.isInteger(bytes) || bytes < 1) throw new Invalid("Choose a video to upload");
  if (bytes > L.videoBytes) throw new Invalid("A video must be 1 GB or smaller");
  if (typeof b?.fingerprint !== "string" || !FINGERPRINT.test(b.fingerprint)) throw new Invalid("Choose the video again");
  return { bytes, fingerprint: b.fingerprint };
}

function videoAsked(raw: unknown): { bytes: number; fingerprint: string } {
  const facts = videoFacts(raw);
  if ((raw as { consent?: unknown } | null)?.consent !== true) throw new Invalid("Say that no client is in this video, or that you have their written consent");
  return facts;
}

/** The video chosen to go on with is another file. */
class NotSame extends Error {}

/** LMS-06: a video upload of the person's own has had no part for this long: it stopped. */
const STOPPED_AFTER_SECONDS = 5 * 60;

async function fileOf(desk: Desk, courseId: string, fileId: string): Promise<CourseFileRow> {
  const f = UUID.test(fileId) ? await desk.store.file(courseId, fileId) : null;
  if (!f) throw new Missing(NO_FILE);
  return f;
}

/** A video on its way: the row, and the lesson that names it. */
async function startVideo(desk: Desk, courseId: string, lessonId: string, { bytes, fingerprint }: { bytes: number; fingerprint: string }): Promise<VideoUpload> {
  const { course, doc } = await toChange(desk, courseId);
  const l = lessonIn(doc, lessonId);
  mustBe(l, "video", "This lesson does not take a video");
  const old = l.file ? await desk.store.file(course.id, l.file) : null;
  if (old?.state === "waiting" || old?.state === "processing") throw new Refused("The video before this one is still being made ready. Wait a few minutes");
  const id = randomUUID();
  const parts = Math.ceil(bytes / L.partBytes);
  // A video that never got here is not worth going back to: the one before it is.
  const replaces = old && old.state !== "ready" ? old.replaces : (old?.id ?? null);
  await desk.store.addFile(course.id, { id, kind: "video", state: "uploading", contentType: null, bytes, parts, replaces, consent: true, fingerprint });
  await saveLesson(desk, course, doc, { ...l, file: id });
  await desk.log(course.id, "update", { lesson: doc.lessons.indexOf(l) + 1, file: "video", sizeBytes: bytes, consent: true });
  return { id, parts, partBytes: L.partBytes, received: [] };
}

/** LMS-06: goes on with an upload that stopped, when the person chose the same video again. */
async function resumeVideo(desk: Desk, courseId: string, fileId: string, { bytes, fingerprint }: { bytes: number; fingerprint: string }): Promise<VideoUpload> {
  const { course, doc } = await toChange(desk, courseId);
  const f = await fileOf(desk, course.id, fileId);
  if (f.kind !== "video" || f.state !== "uploading" || !f.parts || !doc.lessons.some((l) => l.file === f.id)) throw new Refused("This upload has ended. Start it again");
  if (f.bytes !== bytes || f.fingerprint !== fingerprint) throw new NotSame();
  await desk.store.touch(f.id);
  await desk.log(course.id, "update", { lesson: doc.lessons.findIndex((l) => l.file === f.id) + 1, file: "video", resumed: true });
  return { id: f.id, parts: f.parts, partBytes: L.partBytes, received: [...f.received].sort((a, b) => a - b) };
}

/** LMS-06: the person's own video uploads that stopped, with the lesson each is for. */
async function stoppedOf(desk: Desk): Promise<StoppedUpload[]> {
  const out: StoppedUpload[] = [];
  for (const f of await desk.store.stoppedUploads(STOPPED_AFTER_SECONDS)) {
    const course = await desk.store.load(f.courseId);
    const doc = course?.draft;
    const lesson = doc?.lessons.find((l) => l.file === f.id);
    if (!course || course.retired || !doc || !lesson) continue;
    out.push({
      fileId: f.id,
      courseId: course.id,
      lessonId: lesson.id,
      course: doc.title,
      lesson: lesson.title,
      percent: Math.min(99, Math.floor((f.received.length / f.parts) * 100)),
      keepUntil: keepUntil(f.touchedAt)!,
    });
  }
  return out;
}

/** Stops an upload, or clears one that failed. The lesson has the video it had before. */
async function stopVideo(desk: Desk, courseId: string, fileId: string): Promise<CourseFileRow> {
  const { course, doc } = await toChange(desk, courseId);
  const f = await fileOf(desk, course.id, fileId);
  if (f.kind !== "video" || (f.state !== "uploading" && f.state !== "failed")) throw new Refused("This video has already arrived");
  const l = doc.lessons.find((x) => x.file === f.id);
  if (l) await saveLesson(desk, course, doc, { ...l, file: f.replaces });
  await desk.store.removeFile(f.id);
  await desk.log(course.id, "update", { uploadStopped: true });
  return f;
}

/** Adds the upload routes to the builder's own. */
export function uploadRoutes<E extends HonoEnv>(r: Hono<E>, host: BuilderHost<E>): void {
  const { storage } = host;

  /** A small upload: stored before anything names it, so a row never points at nothing. */
  async function keep(
    c: Context<E>,
    kind: CourseFileKind,
    made: { bytes: Uint8Array; contentType: string; width?: number | null; height?: number | null },
    use: (lesson: CourseDocLesson, fileId: string) => CourseDocLesson,
  ): Promise<CourseFileRow> {
    return host.build(c, async (desk) => {
      const { course, doc } = await toChange(desk, param(c, "id"));
      const lesson = lessonIn(doc, param(c, "lessonId"));
      const id = randomUUID();
      const next = use(lesson, id);
      await storage.put(courseFileKey(host.owner(c), course.id, id), made.bytes, made.contentType);
      const row = await desk.store.addFile(course.id, { id, kind, state: "ready", contentType: made.contentType, bytes: made.bytes.byteLength, width: made.width ?? null, height: made.height ?? null });
      if (next !== lesson) await saveLesson(desk, course, doc, next);
      await desk.log(course.id, "update", { lesson: doc.lessons.indexOf(lesson) + 1, file: kind, sizeBytes: row.bytes });
      return row;
    });
  }

  r.use("/:id/draft/lessons/:lessonId/document", limit(L.documentBytes, "A PDF must be 20 MB or smaller"));
  r.post("/:id/draft/lessons/:lessonId/document", (c) =>
    answer(c, async () => {
      const made = await prepareMedia("file", await sentFile(c, "Choose a PDF to upload"));
      const row = await keep(c, "document", made, (l, file) => {
        mustBe(l, "document", "This lesson does not take a PDF");
        return { ...l, file };
      });
      return c.json(fileInfo(row), 201);
    }),
  );
  r.use("/:id/draft/lessons/:lessonId/media", limit(CONTENT_MEDIA_LIMITS.imageBytes, "A picture must be 8 MB or smaller"));
  r.post("/:id/draft/lessons/:lessonId/media", (c) =>
    answer(c, async () => {
      const made = await prepareMedia("image", await sentFile(c, "Choose a picture to upload"));
      const row = await keep(c, "image", made, (l) => {
        mustBe(l, "page", "Pictures go in a written page");
        // The page names the picture when it is saved.
        return l;
      });
      return c.json({ id: row.id, kind: "image", name: made.name, contentType: made.contentType, bytes: row.bytes, width: row.width, height: row.height } satisfies ContentMedia, 201);
    }),
  );
  r.use("/:id/draft/lessons/:lessonId/captions/:lang", limit(L.captionBytes, "A captions file must be 1 MB or smaller"));
  r.post("/:id/draft/lessons/:lessonId/captions/:lang", (c) =>
    answer(c, async () => {
      const lang = captionsIn(c);
      const file = await sentFile(c, "Choose a captions file to upload");
      const bytes = toVtt(new Uint8Array(await file.arrayBuffer()));
      const row = await keep(c, "captions", { bytes, contentType: "text/vtt" }, (l, id) => {
        mustBe(l, "video", "Captions go with a video");
        return { ...l, captions: { ...l.captions, [lang]: id } };
      });
      return c.json(fileInfo(row), 201);
    }),
  );

  r.post("/:id/draft/lessons/:lessonId/video", (c) =>
    answer(c, async () => {
      const asked = videoAsked(await c.req.json().catch(() => null));
      return c.json(await host.build(c, (desk) => startVideo(desk, param(c, "id"), param(c, "lessonId"), asked)), 201);
    }),
  );
  r.post("/:id/draft/files/:fileId/resume", (c) =>
    answer(c, async () => {
      const asked = videoFacts(await c.req.json().catch(() => null));
      try {
        return c.json(await host.build(c, (desk) => resumeVideo(desk, param(c, "id"), param(c, "fileId"), asked)));
      } catch (e) {
        if (e instanceof NotSame) return fail(c, 409, NOT_SAME_VIDEO, "This is not the video you started with. Choose that video, or start again with this one");
        throw e;
      }
    }),
  );
  r.get("/uploads/stopped", (c) => answer(c, async () => c.json(await host.build(c, stoppedOf))));
  const uploading = (c: Context<E>) =>
    host.build(c, async (desk) => {
      const f = await fileOf(desk, (await courseOf(desk, param(c, "id"))).id, param(c, "fileId"));
      if (f.state !== "uploading" || !f.parts) throw new Refused("This upload has ended. Start it again");
      return { ...f, parts: f.parts };
    });
  r.use("/:id/draft/files/:fileId/parts/:n", limit(L.partBytes, "A part of the video is too large"));
  r.post("/:id/draft/files/:fileId/parts/:n", (c) =>
    answer(c, async () => {
      const f = await uploading(c);
      const n = Number(param(c, "n"));
      if (!Number.isInteger(n) || n < 1 || n > f.parts) throw new Missing(NO_FILE);
      const bytes = new Uint8Array(await (await sentFile(c, "This part of the video is empty")).arrayBuffer());
      const whole = n === f.parts ? f.bytes - (n - 1) * L.partBytes : L.partBytes;
      if (bytes.byteLength !== whole) throw new Invalid("A part of the video did not arrive whole. Send it again");
      if (n === 1 && !looksLikeVideo(bytes)) throw new Invalid("This file is not an MP4, MOV or WebM video. Choose another file");
      await storage.put(partKey(f.blobKey, n), bytes, "application/octet-stream");
      await host.build(c, (desk) => desk.store.partArrived(f.id, n));
      return c.body(null, 204);
    }),
  );
  r.post("/:id/draft/files/:fileId/finish", (c) =>
    answer(c, async () => {
      const f = await uploading(c);
      if (f.received.length < f.parts) throw new Refused("Some of the video has not arrived yet");
      await host.build(c, async (desk) => {
        await desk.store.setState(f.id, "waiting");
        await desk.log(param(c, "id"), "update", { file: "video", arrived: true });
      });
      return c.json(fileInfo({ ...f, state: "waiting" }));
    }),
  );
  r.delete("/:id/draft/files/:fileId", (c) =>
    answer(c, async () => {
      const gone = await host.build(c, (desk) => stopVideo(desk, param(c, "id"), param(c, "fileId")));
      await Promise.all(gone.received.map((n) => storage.remove(partKey(gone.blobKey, n))));
      return c.body(null, 204);
    }),
  );

  const oneFile = (c: Context<E>) => host.build(c, async (desk) => fileOf(desk, (await courseOf(desk, param(c, "id"))).id, param(c, "fileId")));
  r.get("/:id/draft/files/:fileId", (c) => answer(c, async () => c.json(fileInfo(await oneFile(c)))));
  r.get("/:id/draft/files/:fileId/content", (c) =>
    answer(c, async () => {
      const f = await oneFile(c);
      if (f.state !== "ready" || !f.contentType) throw new Refused("This file is not ready yet");
      const sent = await streamFile(storage, { key: f.blobKey, contentType: f.contentType, size: f.bytes, name: f.kind }, c.req.header("range") ?? "");
      return sent ?? fail(c, 404, "NOT_FOUND", "The file is missing from storage");
    }),
  );
}
