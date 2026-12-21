// LMS-05 (D-118): what the builder's server actions ask the API, the same for the office
// ("/courses") and the console ("/platform/courses"). Server-only: each app's "use server"
// file calls these with its own way of reaching the API.
import type { ApiError, CourseEditor, CourseInput, CoursePreview, CoursePublishPreview, CourseWordsInput, LessonInput, LessonKind, LessonSaved } from "@tendline/contracts";
import type { BuilderActions, Done } from "./app";
import { draftPath, previewPath } from "./paths";

type Send = (path: string, init?: RequestInit) => Promise<Response>;

/** The API's own words for a refusal: a rule broken (400), a role missing (403), a record gone (404), or not now (409). */
const SAYS = new Set([400, 403, 404, 409, 429]);

export interface CourseCalls extends BuilderActions {
  editor: (courseId: string) => Promise<CourseEditor | null>;
  preview: (courseId: string) => Promise<CoursePreview | null>;
}

export function courseCalls(base: "/courses" | "/platform/courses", send: Send): CourseCalls {
  const at = (id: string, rest = "") => `${base}/${encodeURIComponent(id)}${rest}`;
  const lesson = (id: string, lessonId: string, rest = "") => at(id, `/draft/lessons/${encodeURIComponent(lessonId)}${rest}`);
  const call = async (path: string, method: string, body?: unknown): Promise<Done<Response>> => {
    const res = await send(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (SAYS.has(res.status)) return { ok: false, error: ((await res.json()) as ApiError).error.message };
    if (!res.ok) throw new Error(`${method} ${path} failed with ${res.status}`);
    return { ok: true, value: res };
  };
  const told = async <T>(path: string, method: string, body?: unknown): Promise<Done<T>> => {
    const done = await call(path, method, body);
    return done.ok ? { ok: true, value: (await done.value.json()) as T } : done;
  };
  const did = async (path: string, method: string, body?: unknown): Promise<string | null> => {
    const done = await call(path, method, body);
    return done.ok ? null : done.error;
  };
  /** A page's data. A course that is not there is null; anything else unexpected goes to the error page. */
  const read = async <T>(path: string): Promise<T | null> => {
    const res = await send(path);
    if (res.status === 404 || res.status === 403) return null;
    if (!res.ok) throw new Error(`GET ${path} failed with ${res.status}`);
    return (await res.json()) as T;
  };
  return {
    editor: (id) => read<CourseEditor>(at(id, "/draft")),
    preview: (id) => read<CoursePreview>(at(id, "/preview")),
    create: (input: CourseInput) => told<{ id: string }>(base, "POST", input),
    add: (id, kind: LessonKind) => told<{ id: string }>(at(id, "/draft/lessons"), "POST", { kind }),
    move: (id, lessonId, by) => did(lesson(id, lessonId, "/move"), "POST", { by }),
    remove: (id, lessonId) => did(lesson(id, lessonId), "DELETE"),
    words: (id, input: CourseWordsInput) => did(at(id, "/draft"), "PATCH", input),
    save: (id, lessonId, input: LessonInput) => told<LessonSaved>(lesson(id, lessonId), "PUT", input),
    look: (id) => told<CoursePublishPreview>(at(id, "/draft/publish"), "GET"),
    publish: (id) => did(at(id, "/publish"), "POST"),
    discard: (id) => did(at(id, "/draft"), "DELETE"),
    retire: (id) => did(at(id, "/retire"), "POST"),
    restore: (id) => did(at(id, "/restore"), "POST"),
  };
}

/** The headers a file keeps on its way through. */
const PASS = ["content-type", "content-length", "content-disposition", "content-range", "accept-ranges", "cache-control", "x-content-type-options", "content-security-policy"]; // slop-ok: response headers passed through

function onward(res: Response): Response {
  const headers = new Headers();
  for (const name of PASS) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(res.body, { status: res.status, headers });
}

const gone = () => new Response(null, { status: 404 });

/**
 * LMS-06: sends an upload, or a file being looked at, on to the API as it arrives. The API
 * checks who may do it. Range goes with it, which Safari needs to play a video.
 */
export async function sendDraftOn(req: Request, base: "/courses" | "/platform/courses", send: Send, courseId: string, path: string[]): Promise<Response> {
  const to = draftPath(courseId, path, req.method);
  if (!to) return gone();
  const range = req.headers.get("range");
  const init: RequestInit & { duplex: "half" } = {
    method: req.method,
    headers: { "content-type": req.headers.get("content-type") ?? "", ...(range ? { range } : {}) },
    ...(req.method === "POST" && req.body ? { body: req.body } : {}),
    // A streamed request body must say it is sent one way.
    duplex: "half",
  };
  return onward(await send(`${base}/${to}`, init));
}

/** LMS-06: the person's own video uploads that stopped, for the note after sign-in. Empty for anyone who may not build. */
export async function sendStoppedOn(base: "/courses" | "/platform/courses", send: Send): Promise<Response> {
  const res = await send(`${base}/uploads/stopped`);
  return Response.json(res.ok ? await res.json() : [], { headers: { "cache-control": "private, no-store" } });
}

/** LMS-08: a file of the preview: a video, a PDF, captions or a picture. */
export async function sendPreviewOn(req: Request, base: "/courses" | "/platform/courses", send: Send, courseId: string, path: string[]): Promise<Response> {
  const to = previewPath(courseId, path);
  if (!to) return gone();
  const range = req.headers.get("range");
  return onward(await send(`${base}/${to}`, { headers: { "content-type": "", ...(range ? { range } : {}) } }));
}
