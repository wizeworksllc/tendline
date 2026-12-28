// LMS-05 to LMS-09 (D-118): the office builds its own courses. Real Postgres, files in
// memory, synthetic people and words only.
import { createHash, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { claimVideo, clearUnusedCourseFiles, finishVideo, importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryEmail } from "@tendline/adapter-email";
import { memoryStorage } from "@tendline/adapter-storage";
import {
  COURSE_LIMITS,
  type ContentMedia,
  type CourseDetail,
  type CourseEditor,
  type CourseFileInfo,
  type CoursePreview,
  type CoursePublishPreview,
  type Courses,
  type LessonInput,
  type LessonSaved,
  type MyTraining,
  type QuizQuestion,
  type StoppedUpload,
  type VideoUpload,
} from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
let tenantId: string;
let otherTenant: string;
const HOST = "app.demo.localhost";
const OTHER = "app.tk.localhost";
type Who = "owner" | "ops" | "bcba" | "consultant";
const ids: Record<Who, string> = { owner: "", ops: "", bcba: "", consultant: "" };
let otherOwner: string;
const storage = memoryStorage();
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, storage, email: memoryEmail() });

const send = (host: string, staff: string, path: string, method: string, body?: unknown) =>
  app().request(`http://x/api/v1${path}`, {
    method,
    headers: { host, "x-tendline-dev-staff": staff, ...(body instanceof FormData || body === undefined ? {} : { "content-type": "application/json" }) },
    ...(body === undefined ? {} : { body: body instanceof FormData ? body : JSON.stringify(body) }),
  });
const as = (who: Who, path: string, method = "GET", body?: unknown) => send(HOST, ids[who], path, method, body);
const json = <T>(res: Response) => res.json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const form = (bytes: Uint8Array | string, name: string, type: string) => {
  const f = new FormData();
  f.set("file", new File([typeof bytes === "string" ? bytes : new Uint8Array(bytes)], name, { type }));
  return f;
};
const video = (size: number) => {
  const b = new Uint8Array(size);
  b.set(new TextEncoder().encode("ftypisom"), 4);
  return b;
};
/** What the browser says about a video: SHA-256 of its first megabyte. */
const fingerprint = (b: Uint8Array) => createHash("sha256").update(b.slice(0, COURSE_LIMITS.fingerprintBytes)).digest("hex");
const PDF = "%PDF-1.7\n1 0 obj << >> endobj\n%%EOF\n";
const VTT = "WEBVTT\n\n00:00.000 --> 00:02.000\nHello.\n";

const question = (right = 1): QuizQuestion => ({ question: { en: "What do you do first?" }, choices: [{ en: "Call out" }, { en: "Knock and wait" }, { en: "Go in" }], answer: right });
const words = (over: Partial<LessonInput> = {}): LessonInput => ({ title: { en: "Knocking first" }, summary: {}, minutes: null, body: {}, quiz: [], ...over });
const editor = async (id: string) => json<CourseEditor>(await as("ops", `/courses/${id}/draft`));

async function newCourse(title: string, who: Who = "ops"): Promise<string> {
  const res = await as(who, "/courses", "POST", { title, about: "Short and useful.", copyOf: null });
  expect(res.status).toBe(201);
  return (await json<{ id: string }>(res)).id;
}
async function addLesson(course: string, kind: string): Promise<string> {
  const res = await as("ops", `/courses/${course}/draft/lessons`, "POST", { kind });
  expect(res.status).toBe(201);
  return (await json<{ id: string }>(res)).id;
}
async function addPage(course: string, over: Partial<LessonInput> = {}): Promise<string> {
  const id = await addLesson(course, "page");
  const res = await as("ops", `/courses/${course}/draft/lessons/${id}`, "PUT", words({ body: { en: [{ kind: "text", text: "Knock, then wait for an answer." }] }, ...over }));
  expect(res.status).toBe(200);
  return id;
}
async function sendVideo(course: string, lesson: string, bytes: Uint8Array): Promise<string> {
  const up = await json<VideoUpload>(await as("ops", `/courses/${course}/draft/lessons/${lesson}/video`, "POST", { bytes: bytes.length, consent: true, fingerprint: fingerprint(bytes) }));
  for (let n = 1; n <= up.parts; n++) {
    const part = bytes.slice((n - 1) * up.partBytes, n * up.partBytes);
    expect((await as("ops", `/courses/${course}/draft/files/${up.id}/parts/${n}`, "POST", form(part, "part", "application/octet-stream"))).status).toBe(204);
  }
  expect((await as("ops", `/courses/${course}/draft/files/${up.id}/finish`, "POST")).status).toBe(200);
  return up.id;
}
/** What the worker does with the next video. */
async function makeReady(seconds: number): Promise<void> {
  const job = (await claimVideo(t.app.db, tenantId))!;
  await storage.put(job.blobKey, video(500), "video/mp4");
  await finishVideo(t.app.db, job, { ok: true, bytes: 500, seconds, width: 720, height: 1280 });
}

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({ ownerUrl: t.ownerUrl, tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  tenantId = (await resolveTenant(t.app.db, HOST))!.tenantId;
  otherTenant = (await resolveTenant(t.app.db, OTHER))!.tenantId;
  const person = async (tenant: string, name: string, role: string) => {
    const [user, email] = [randomUUID(), `${randomUUID().slice(0, 8)}@staff.example.test`];
    await t.owner.db.execute(sql`insert into auth."user" (id, name, email, email_verified) values (${user}, ${name}, ${email}, true)`);
    return withTenant(t.app.db, { tenantId: tenant }, async (tx) => {
      const [row] = await tx.execute<{ id: string }>(sql`insert into app.staff (name, email, roles, title, user_id) values (${name}, ${email}, ${`{${role}}`}::text[], 'Staff', ${user}) returning id`);
      return row!.id;
    });
  };
  ids.owner = await person(tenantId, "Olivia Reyes", "owner");
  ids.ops = await person(tenantId, "Oscar Lindgren", "operations");
  ids.bcba = await person(tenantId, "Bea Okafor", "bcba");
  ids.consultant = await person(tenantId, "Cole Tran", "consultant");
  otherOwner = await person(otherTenant, "Priya Nair", "owner");
});
afterAll(async () => {
  await t?.drop();
});

describe("LMS-05 building a course", () => {
  it("LMS-05 a new course is a draft only the office sees, with what is missing named", async () => {
    const id = await newCourse("Knocking and waiting");
    const page = await editor(id);
    expect(page).toMatchObject({ status: "draft", published: false, changed: false, title: { en: "Knocking and waiting" }, lessons: [], minutes: 0 });
    expect(page.gaps.filter((g) => g.must).map((g) => g.code)).toEqual(["no_lessons"]);
    const row = (await json<Courses>(await as("ops", "/courses"))).items.find((c) => c.id === id)!;
    expect(row).toMatchObject({ status: "draft", unfinished: 1, assigned: 0, changedBy: "Oscar Lindgren", byTendline: false });

    // Nobody else sees it: not in the list, not by its address, not to be given.
    const seen = await json<Courses>(await as("bcba", "/courses"));
    expect(seen.canBuild).toBe(false);
    expect(seen.items.map((c) => c.id)).not.toContain(id);
    expect((await as("bcba", `/courses/${id}/preview`)).status).toBe(404);
    expect((await as("ops", `/courses/${id}/enrollments`, "POST", { staffId: ids.consultant })).status).toBe(404);
    expect((await as("ops", `/courses/${id}/publish`, "POST")).status).toBe(409);
  });

  it("LMS-05 only the Owner and Operations build, and a BCBA when the agency turns it on", async () => {
    const asked = { title: "From a BCBA", about: null, copyOf: null };
    expect((await as("consultant", "/courses", "POST", asked)).status).toBe(403);
    expect(await message(await as("bcba", "/courses", "POST", asked))).toMatch(/Ask your Owner or Operations/);
    const allow = (on: boolean) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`insert into app.agency_settings (training_bcba_build) values (${on}) on conflict (tenant_id) do update set training_bcba_build = excluded.training_bcba_build`));
    await allow(true);
    expect((await as("bcba", "/courses", "POST", asked)).status).toBe(201);
    expect((await json<Courses>(await as("bcba", "/courses"))).canBuild).toBe(true);
    await allow(false);
  });

  it("LMS-05 lessons are put in order, taken out, and a course is copied with its files", async () => {
    const id = await newCourse("Three pages");
    const [a, b, c] = [await addPage(id, { title: { en: "One" } }), await addPage(id, { title: { en: "Two" } }), await addPage(id, { title: { en: "Three" } })];
    const move = async (lesson: string, by: number) => (await json<CourseEditor>(await as("ops", `/courses/${id}/draft/lessons/${lesson}/move`, "POST", { by }))).lessons.map((l) => l.id);
    expect(await move(c, -1)).toEqual([a, c, b]);
    // The first one stays first.
    expect(await move(a, -1)).toEqual([a, c, b]);
    expect((await json<CourseEditor>(await as("ops", `/courses/${id}/draft/lessons/${b}`, "DELETE"))).lessons.map((l) => l.id)).toEqual([a, c]);
    const doc = await addLesson(id, "document");
    expect((await as("ops", `/courses/${id}/draft/lessons/${doc}/document`, "POST", form(PDF, "safety plan.pdf", "application/pdf"))).status).toBe(201);

    const copy = await json<{ id: string }>(await as("ops", "/courses", "POST", { title: "A second one", about: null, copyOf: id }));
    const made = await editor(copy.id);
    expect(made.title).toEqual({ en: "A second one" });
    expect(made.lessons.map((l) => l.title.en)).toEqual(["One", "Three", ""]);
    expect(made.lessons.map((l) => l.id)).not.toContain(a);
    expect(made.lessons[2]!.fileInfo).toMatchObject({ kind: "document", state: "ready" });
    expect(await (await as("ops", `/courses/${copy.id}/draft/files/${made.lessons[2]!.file!}/content`)).text()).toBe(PDF);
  });

  it("LMS-05 says plainly what is wrong with a lesson's words", async () => {
    const id = await newCourse("Checks");
    const l = await addLesson(id, "page");
    const put = async (over: Partial<LessonInput>) => message(await as("ops", `/courses/${id}/draft/lessons/${l}`, "PUT", words(over)));
    expect(await put({ title: { en: " " } })).toMatch(/lesson name/i);
    expect(await put({ quiz: [{ ...question(), choices: [{ en: "Only one" }] }] })).toMatch(/Question 1 needs 2 to 5 choices/);
    expect(await put({ quiz: [question(7)] })).toMatch(/mark the right answer/);
    expect(await put({ quiz: Array.from({ length: 11 }, () => question()) })).toMatch(/at most 10 questions/);
    expect(await put({ body: { es: [{ kind: "text", text: "Hola" }] } })).toMatch(/English page first/);
    expect(await put({ body: { en: [{ kind: "image", mediaId: randomUUID(), width: 1, height: 1, alt: "A door" }] } })).toMatch(/not uploaded to this course/);
  });

  it("LMS-05 warns when a lesson holds the name of a client", async () => {
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.clients (first_name, last_name, dob, regional_center_id) values ('Marisol', 'Quintanar', '2015-01-01', (select id from app.regional_centers limit 1))`),
    );
    const id = await newCourse("A visit");
    const l = await addLesson(id, "page");
    const saved = await json<LessonSaved>(await as("ops", `/courses/${id}/draft/lessons/${l}`, "PUT", words({ body: { en: [{ kind: "text", text: "Marisol Quintanar likes a quiet room." }] } })));
    expect(saved.warnings.length).toBeGreaterThan(0);
  });

  it("TEN-02 LMS-05 another agency can neither see, change nor copy the course, nor open its files", async () => {
    const id = await newCourse("Ours alone");
    const l = await addLesson(id, "document");
    const file = await json<CourseFileInfo>(await as("ops", `/courses/${id}/draft/lessons/${l}/document`, "POST", form(PDF, "a.pdf", "application/pdf")));
    const them = (path: string, method = "GET", body?: unknown) => send(OTHER, otherOwner, path, method, body);
    expect((await json<Courses>(await them("/courses"))).items.map((c) => c.id)).not.toContain(id);
    const tries: Array<[string, string, unknown?]> = [
      [`/courses/${id}/draft`, "GET"],
      [`/courses/${id}/draft/files/${file.id}/content`, "GET"],
      [`/courses/${id}/draft/lessons`, "POST", { kind: "page" }],
      [`/courses/${id}/publish`, "POST"],
      ["/courses", "POST", { title: "Taken", about: null, copyOf: id }],
    ];
    for (const [path, method, body] of tries) expect((await them(path, method, body)).status, path).toBe(404);
  });
});

describe("LMS-06 a video lesson", () => {
  it("LMS-06 a video arrives in parts, is made ready, and plays; its length is the lesson's", async () => {
    const id = await newCourse("On video");
    const l = await addLesson(id, "video");
    const base = `/courses/${id}/draft`;
    expect(await message(await as("ops", `${base}/lessons/${l}/video`, "POST", { bytes: 100, consent: false, fingerprint: "0".repeat(64) }))).toMatch(/written consent/);
    expect(await message(await as("ops", `${base}/lessons/${l}/video`, "POST", { bytes: COURSE_LIMITS.videoBytes + 1, consent: true, fingerprint: "0".repeat(64) }))).toMatch(/1 GB or smaller/);

    const bytes = video(COURSE_LIMITS.partBytes + 700);
    const up = await json<VideoUpload>(await as("ops", `${base}/lessons/${l}/video`, "POST", { bytes: bytes.length, consent: true, fingerprint: fingerprint(bytes) }));
    expect(up.parts).toBe(2);
    const part = (n: number, b: Uint8Array) => as("ops", `${base}/files/${up.id}/parts/${n}`, "POST", form(b, "part", "application/octet-stream"));
    expect(await message(await part(1, new Uint8Array(COURSE_LIMITS.partBytes)))).toMatch(/not an MP4, MOV or WebM/);
    expect(await message(await part(2, bytes.slice(0, 5)))).toMatch(/did not arrive whole/);
    expect((await part(1, bytes.slice(0, up.partBytes))).status).toBe(204);
    // A part sent again is not counted twice.
    expect((await part(1, bytes.slice(0, up.partBytes))).status).toBe(204);
    expect((await editor(id)).gaps.find((g) => g.code === "uploading")).toMatchObject({ must: true, percent: 50, lessonId: l });
    expect((await as("ops", `${base}/files/${up.id}/finish`, "POST")).status).toBe(409);
    expect((await part(2, bytes.slice(up.partBytes))).status).toBe(204);
    expect(await json<CourseFileInfo>(await as("ops", `${base}/files/${up.id}/finish`, "POST"))).toMatchObject({ state: "waiting" });
    expect((await editor(id)).lessons[0]).toMatchObject({ readiness: "preparing" });

    const job = (await claimVideo(t.app.db, tenantId))!;
    expect(job).toMatchObject({ id: up.id, parts: 2, attempt: 1 });
    // Taken once: another worker finds nothing.
    expect(await claimVideo(t.app.db, tenantId)).toBeNull();
    await storage.put(job.blobKey, video(500), "video/mp4");
    await finishVideo(t.app.db, job, { ok: true, bytes: 500, seconds: 285, width: 720, height: 1280 });
    expect((await editor(id)).lessons[0]).toMatchObject({ length: 5, fileInfo: { state: "ready", seconds: 285 } });
    const played = await app().request(`http://x/api/v1${base}/files/${up.id}/content`, { headers: { host: HOST, "x-tendline-dev-staff": ids.ops, range: "bytes=0-99" } });
    expect(played.status).toBe(206);
    expect(played.headers.get("content-range")).toBe("bytes 0-99/500");
    expect((await played.arrayBuffer()).byteLength).toBe(100);
  });

  it("LMS-06 a new video that fails or is stopped leaves the one before it", async () => {
    const id = await newCourse("Second try");
    const l = await addLesson(id, "video");
    const first = await sendVideo(id, l, video(900));
    await makeReady(60);
    const second = await sendVideo(id, l, video(901));
    await finishVideo(t.app.db, (await claimVideo(t.app.db, tenantId))!, { ok: false, error: "not_a_video" });
    expect((await editor(id)).lessons[0]).toMatchObject({ file: second, readiness: "unfinished", fileInfo: { state: "failed", error: "not_a_video" } });
    expect((await as("ops", `/courses/${id}/draft/files/${second}`, "DELETE")).status).toBe(204);
    expect((await editor(id)).lessons[0]).toMatchObject({ file: first, fileInfo: { state: "ready" } });
  });

  it("LMS-06 an upload that stopped goes on from where it stopped, with the same video only", async () => {
    const id = await newCourse("Long video");
    const l = await addLesson(id, "video");
    const base = `/courses/${id}/draft`;
    const bytes = video(COURSE_LIMITS.partBytes * 2 + 300);
    const up = await json<VideoUpload>(await as("ops", `${base}/lessons/${l}/video`, "POST", { bytes: bytes.length, consent: true, fingerprint: fingerprint(bytes) }));
    expect(up).toMatchObject({ parts: 3, received: [] });
    const part = (n: number) => as("ops", `${base}/files/${up.id}/parts/${n}`, "POST", form(bytes.slice((n - 1) * up.partBytes, n * up.partBytes), "part", "application/octet-stream"));
    expect((await part(1)).status).toBe(204);
    expect((await part(3)).status).toBe(204);
    // The tab closed. The lesson keeps what arrived, and says until when.
    const info = (await editor(id)).lessons[0]!.fileInfo!;
    expect(info).toMatchObject({ id: up.id, state: "uploading", percent: 66 });
    expect(new Date(info.keepUntil!).getTime()).toBeGreaterThan(Date.now() + 6.9 * 86_400_000);

    // Another video is refused, and says so; nothing is lost.
    const other = video(bytes.length);
    other[100] = 1;
    const wrong = await as("ops", `${base}/files/${up.id}/resume`, "POST", { bytes: other.length, fingerprint: fingerprint(other) });
    expect(wrong.status).toBe(409);
    expect(((await wrong.json()) as { error: { code: string } }).error.code).toBe("NOT_SAME_VIDEO");
    expect((await as("ops", `${base}/files/${up.id}/resume`, "POST", { bytes: bytes.length + 1, fingerprint: fingerprint(bytes) })).status).toBe(409);

    // The same video goes on: only part 2 is left.
    const again = await json<VideoUpload>(await as("ops", `${base}/files/${up.id}/resume`, "POST", { bytes: bytes.length, fingerprint: fingerprint(bytes) }));
    expect(again).toEqual({ id: up.id, parts: 3, partBytes: up.partBytes, received: [1, 3] });
    expect((await part(2)).status).toBe(204);
    expect(await json<CourseFileInfo>(await as("ops", `${base}/files/${up.id}/finish`, "POST"))).toMatchObject({ state: "waiting", keepUntil: null });
    expect((await as("ops", `${base}/files/${up.id}/resume`, "POST", { bytes: bytes.length, fingerprint: fingerprint(bytes) })).status).toBe(409);
    await makeReady(90);
  });

  it("LMS-06 the person sees their own stopped uploads after sign-in; a week without a part ends one", async () => {
    const id = await newCourse("Stopped video");
    const l = await addLesson(id, "video");
    await as("ops", `/courses/${id}/draft/lessons/${l}`, "PUT", words({ title: { en: "Calm voice", es: "Voz tranquila" } }));
    const bytes = video(COURSE_LIMITS.partBytes + 10);
    const up = await json<VideoUpload>(await as("ops", `/courses/${id}/draft/lessons/${l}/video`, "POST", { bytes: bytes.length, consent: true, fingerprint: fingerprint(bytes) }));
    expect((await as("ops", `/courses/${id}/draft/files/${up.id}/parts/1`, "POST", form(bytes.slice(0, up.partBytes), "part", "application/octet-stream"))).status).toBe(204);
    const stopped = async (who: Who) => json<StoppedUpload[]>(await as(who, "/courses/uploads/stopped"));
    // A part arrived a moment ago: it may still be on its way in another tab.
    expect(await stopped("ops")).toEqual([]);
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.course_files set touched_at = now() - interval '10 minutes' where id = ${up.id}`));
    expect(await stopped("ops")).toEqual([
      { fileId: up.id, courseId: id, lessonId: l, course: { en: "Stopped video" }, lesson: { en: "Calm voice", es: "Voz tranquila" }, percent: 50, keepUntil: expect.any(String) },
    ]);
    // Only the person who sent it; someone who may not build gets a refusal.
    expect(await stopped("owner")).toEqual([]);
    expect((await as("consultant", "/courses/uploads/stopped")).status).toBe(403);

    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.course_files set touched_at = now() - interval '8 days' where id = ${up.id}`));
    await clearUnusedCourseFiles(t.app.db, tenantId);
    expect((await editor(id)).lessons[0]!.fileInfo).toMatchObject({ state: "failed", error: "stopped" });
    expect(await stopped("ops")).toEqual([]);
  });

  it("LMS-06 captions are taken as .vtt or .srt, in each language", async () => {
    const id = await newCourse("Captions");
    const l = await addLesson(id, "video");
    const cap = (lang: string, text: string, name: string) => as("ops", `/courses/${id}/draft/lessons/${l}/captions/${lang}`, "POST", form(text, name, "text/plain"));
    const srt = await json<CourseFileInfo>(await cap("en", "1\r\n00:00:00,000 --> 00:00:02,500\r\nHello.\r\n", "hello.srt"));
    const stored = await (await as("ops", `/courses/${id}/draft/files/${srt.id}/content`)).text();
    expect(stored).toContain("WEBVTT");
    expect(stored).toContain("00:00:00.000 --> 00:00:02.500");
    expect((await cap("es", VTT, "hola.vtt")).status).toBe(201);
    expect((await cap("es", "Just some words", "notes.txt")).status).toBe(400);
    expect((await cap("fr", VTT, "salut.vtt")).status).toBe(404);
    expect(Object.keys((await editor(id)).lessons[0]!.captions).sort()).toEqual(["en", "es"]);
    const after = await json<CourseEditor>(await as("ops", `/courses/${id}/draft/lessons/${l}/captions/es`, "DELETE"));
    expect(Object.keys(after.lessons[0]!.captions)).toEqual(["en"]);
  });

  it("LMS-06 files no course names are cleared a day later, and files in use are kept", async () => {
    const id = await newCourse("Old files");
    const l = await addLesson(id, "document");
    const upload = async () => (await json<CourseFileInfo>(await as("ops", `/courses/${id}/draft/lessons/${l}/document`, "POST", form(PDF, "a.pdf", "application/pdf")))).id;
    const [old, kept] = [await upload(), await upload()];
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      await tx.execute(sql`update app.course_files set created_at = now() - interval '2 days' where course_id = ${id}`);
      await tx.execute(sql`update app.course_drafts set updated_at = now() - interval '2 days' where course_id = ${id}`);
    });
    const gone = await clearUnusedCourseFiles(t.app.db, tenantId);
    expect(gone.map((g) => g.blobKey)).toEqual([expect.stringContaining(old)]);
    expect((await as("ops", `/courses/${id}/draft/files/${kept}/content`)).status).toBe(200);
    expect((await as("ops", `/courses/${id}/draft/files/${kept}`)).status).toBe(200);
    // The office reads the lesson as people will.
    expect((await as("ops", `/courses/${id}/preview/lessons/${l}/file`)).status).toBe(200);
    expect((await as("ops", `/courses/${id}/preview/lessons/${l}/captions/en`)).status).toBe(404);
  });
});

describe("LMS-08 publishing", () => {
  it("LMS-08 LMS-07 what is published is what people get, and later changes wait for the next time", async () => {
    const id = await newCourse("Home visits");
    const page = await addLesson(id, "page");
    const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: { r: 85, g: 119, b: 153 } } }).png().toBuffer();
    const pic = await json<ContentMedia>(await as("ops", `/courses/${id}/draft/lessons/${page}/media`, "POST", form(new Uint8Array(png), "door.png", "image/png")));
    const body: LessonInput["body"] = { en: [{ kind: "text", text: "Knock first." }, { kind: "image", mediaId: pic.id, width: 0, height: 0, alt: "A front door" }] };
    await as("ops", `/courses/${id}/draft/lessons/${page}`, "PUT", words({ body, quiz: [question()] }));
    const last = await addPage(id, { title: { en: "Leaving" } });
    expect(await json<CoursePublishPreview>(await as("ops", `/courses/${id}/draft/publish`))).toMatchObject({ first: true, taking: 0, finished: 0 });
    // The preview is for the office: every lesson open, no answer sent along.
    const preview = await json<CoursePreview>(await as("ops", `/courses/${id}/preview`));
    expect(preview).toMatchObject({ draft: true, lessons: [{ state: "open" }, { state: "open" }] });
    expect(JSON.stringify(preview)).not.toContain('"answer"');
    expect((await as("ops", `/courses/${id}/preview/lessons/${page}/media/${pic.id}`)).status).toBe(200);

    expect((await as("ops", `/courses/${id}/publish`, "POST")).status).toBe(204);
    expect((await as("ops", `/courses/${id}/publish`, "POST")).status).toBe(409);
    expect((await as("ops", `/courses/${id}/enrollments`, "POST", { staffId: ids.consultant })).status).toBe(200);

    const mine = async () => (await json<MyTraining>(await as("consultant", "/me/training"))).items.find((c) => c.title.en === "Home visits")!;
    const course = await mine();
    expect(course.lessons.map((l) => [l.id, l.kind, l.state])).toEqual([[page, "page", "open"], [last, "page", "locked"]]);
    expect(course.lessons[0]!.body?.en?.[1]).toMatchObject({ kind: "image", mediaId: pic.id, width: 40, height: 30 });
    expect((await as("consultant", `/me/lessons/${page}/media/${pic.id}`)).status).toBe(200);
    expect((await as("consultant", `/me/lessons/${page}/media/${randomUUID()}`)).status).toBe(404);

    // They do the first lesson; then the office changes the course.
    expect((await as("consultant", `/me/training/${course.enrollmentId}/lessons/${page}/done`, "POST", { answers: [1] })).status).toBe(200);
    await as("ops", `/courses/${id}/draft/lessons/${page}`, "PUT", words({ body, quiz: [question(0)] }));
    const added = await addPage(id, { title: { en: "Writing it down" } });
    expect((await mine()).lessons).toHaveLength(2);
    expect((await json<Courses>(await as("ops", "/courses"))).items.find((c) => c.id === id)).toMatchObject({ status: "changed", lessons: 2, assigned: 1 });
    expect(await json<CoursePublishPreview>(await as("ops", `/courses/${id}/draft/publish`))).toEqual({
      first: false,
      added: [{ en: "Writing it down" }],
      removed: [],
      changed: [],
      newQuestions: [{ en: "Knocking first" }],
      taking: 1,
      finished: 0,
    });

    expect((await as("ops", `/courses/${id}/publish`, "POST")).status).toBe(204);
    // The lesson they passed stays passed, whatever its questions are now.
    expect((await mine()).lessons.map((l) => [l.id, l.state])).toEqual([[page, "done"], [last, "open"], [added, "locked"]]);
  });

  it("LMS-08 a person who finished keeps the course finished when a lesson is added", async () => {
    const id = await newCourse("Short one");
    const only = await addPage(id);
    await as("ops", `/courses/${id}/publish`, "POST");
    await as("ops", `/courses/${id}/enrollments`, "POST", { staffId: ids.owner });
    const mine = async () => (await json<MyTraining>(await as("owner", "/me/training"))).items.find((c) => c.title.en === "Short one")!;
    expect((await as("owner", `/me/training/${(await mine()).enrollmentId}/lessons/${only}/done`, "POST", { answers: [] })).status).toBe(200);
    expect((await mine()).completedOn).not.toBeNull();
    await addPage(id, { title: { en: "Extra" } });
    await as("ops", `/courses/${id}/publish`, "POST");
    const after = await mine();
    expect(after.completedOn).not.toBeNull();
    expect(after.lessons.map((l) => l.state)).toEqual(["done", "open"]);
  });

  it("LMS-08 changes are dropped to go back to what people have; a retired course is given to nobody", async () => {
    const id = await newCourse("Going back");
    await addPage(id);
    expect((await as("ops", `/courses/${id}/draft`, "DELETE")).status).toBe(409);
    await as("ops", `/courses/${id}/publish`, "POST");
    await as("ops", `/courses/${id}/draft`, "PATCH", { title: { en: "Another name" }, summary: {} });
    expect((await editor(id)).changed).toBe(true);
    expect(await json<CourseEditor>(await as("ops", `/courses/${id}/draft`, "DELETE"))).toMatchObject({ changed: false, title: { en: "Going back" } });

    expect((await as("ops", `/courses/${id}/retire`, "POST")).status).toBe(204);
    expect((await as("ops", `/courses/${id}/enrollments`, "POST", { staffId: ids.consultant })).status).toBe(404);
    expect((await as("ops", `/courses/${id}/draft`, "PATCH", { title: { en: "X" }, summary: {} })).status).toBe(409);
    expect((await json<Courses>(await as("ops", "/courses"))).items.find((c) => c.id === id)).toMatchObject({ status: "retired" });
    expect((await as("ops", `/courses/${id}/restore`, "POST")).status).toBe(204);
    expect(await json<CourseDetail>(await as("ops", `/courses/${id}`))).toMatchObject({ canBuild: true, published: true, byTendline: false });
  });

  it("PLAT-02 LMS-05 the audit log says who changed a course, and holds none of its words", async () => {
    const rows = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`select * from app.audit_events where entity = 'course'`));
    expect(rows.length).toBeGreaterThan(10);
    const all = JSON.stringify(rows);
    for (const word of ["Knock", "Home visits", "Quintanar", "door.png"]) expect(all).not.toContain(word);
  });
});
