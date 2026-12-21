// LMS-06, LMS-07 (D-117): sending a course its files. A PDF, picture or captions file
// is one upload, and the lesson has it at once. A video is started, sent in parts and
// finished; then the worker (apps/worker/src/videos.ts) makes the copy people watch.
import { randomUUID } from "node:crypto";
import type { Context, Env as HonoEnv, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { CourseFileRow } from "@tendline/db";
import { courseFileKey, partKey } from "@tendline/adapter-storage";
import { COURSE_LIMITS as L, CONTENT_MEDIA_LIMITS, type ContentMedia, type CourseDocLesson, type CourseFileKind, type LessonKind, type VideoUpload } from "@tendline/contracts";
import { fileInfo } from "@tendline/domain";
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

function videoAsked(raw: unknown): number {
  const b = raw as { bytes?: unknown; consent?: unknown } | null;
  const bytes = b?.bytes;
  if (typeof bytes !== "number" || !Number.isInteger(bytes) || bytes < 1) throw new Invalid("Choose a video to upload");
  if (bytes > L.videoBytes) throw new Invalid("A video must be 1 GB or smaller");
  if (b?.consent !== true) throw new Invalid("Say that no client is in this video, or that you have their written consent");
  return bytes;
}

async function fileOf(desk: Desk, courseId: string, fileId: string): Promise<CourseFileRow> {
  const f = UUID.test(fileId) ? await desk.store.file(courseId, fileId) : null;
  if (!f) throw new Missing(NO_FILE);
  return f;
}

/** A video on its way: the row, and the lesson that names it. */
async function startVideo(desk: Desk, courseId: string, lessonId: string, bytes: number): Promise<VideoUpload> {
  const { course, doc } = await toChange(desk, courseId);
  const l = lessonIn(doc, lessonId);
  mustBe(l, "video", "This lesson does not take a video");
  const old = l.file ? await desk.store.file(course.id, l.file) : null;
  if (old?.state === "waiting" || old?.state === "processing") throw new Refused("The video before this one is still being made ready. Wait a few minutes");
  const id = randomUUID();
  const parts = Math.ceil(bytes / L.partBytes);
  // A video that never got here is not worth going back to: the one before it is.
  const replaces = old && old.state !== "ready" ? old.replaces : (old?.id ?? null);
  await desk.store.addFile(course.id, { id, kind: "video", state: "uploading", contentType: null, bytes, parts, replaces, consent: true });
  await saveLesson(desk, course, doc, { ...l, file: id });
  await desk.log(course.id, "update", { lesson: doc.lessons.indexOf(l) + 1, file: "video", sizeBytes: bytes, consent: true });
  return { id, parts, partBytes: L.partBytes };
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
      const bytes = videoAsked(await c.req.json().catch(() => null));
      return c.json(await host.build(c, (desk) => startVideo(desk, param(c, "id"), param(c, "lessonId"), bytes)), 201);
    }),
  );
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
      await host.build(c, (desk) => desk.store.setState(f.id, "waiting"));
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
