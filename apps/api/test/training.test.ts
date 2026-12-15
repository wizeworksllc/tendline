// Training courses (LMS-01, LMS-02, PORTAL-04): a course loaded from a
// folder, assigned by staff to a contact with the family portal (or to a
// staff member, who takes it in the staff app), taken lesson by lesson.
// Synthetic people and a made-up course only.
import { PDFDocument } from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { importTenants, loadCourse, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryEmail } from "@tendline/adapter-email";
import { memoryStorage } from "@tendline/adapter-storage";
import { createAuth, type Auth } from "@tendline/auth";
import type { ClientContacts, ClientDetail, CourseDetail, Courses, MyTraining, PortalHome, PortalLessonResult, PortalMe, PortalTraining, RegionalCenterSummary, StaffDetail, TrainingReport } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
let auth: Auth;
let folder: string;
const mail = memoryEmail();
const storage = memoryStorage();
const APP = "app.demo.localhost";
const PORTAL = "portal.demo.localhost";

/** One browser: keeps the cookies each answer sets, and sends them back. */
function browser() {
  const jar = new Map<string, string>();
  return {
    async call(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
      const headers: Record<string, string> = { host: PORTAL, origin: `http://${PORTAL}`, ...init.headers };
      if (jar.size) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
      if (init.body !== undefined) headers["content-type"] = "application/json";
      const res = await app().request(`http://${PORTAL}/api/v1${path}`, {
        method: init.method ?? (init.body === undefined ? "GET" : "POST"),
        headers,
        ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
      });
      for (const line of res.headers.getSetCookie()) {
        const [pair] = line.split(";");
        const [name, ...rest] = pair!.split("=");
        const value = rest.join("=");
        if (/max-age=0/i.test(line) || value === "") jar.delete(name!);
        else jar.set(name!, value);
      }
      return res;
    },
  };
}

const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, auth, email: mail, storage, portalOrigin: "http://{host}:3003" });
const staffCall = (path: string, method = "GET", body?: object) =>
  app().request(`http://${APP}/api/v1${path}`, { method, headers: { host: APP, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
const json = <T>(res: Response) => res.json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

/** A file that starts like an MP4: the loader reads the first bytes, not the name. */
const VIDEO = (() => {
  const b = new Uint8Array(1000);
  b.set(new TextEncoder().encode("ftypisom"), 4);
  for (let i = 12; i < b.length; i++) b[i] = i % 251;
  return b;
})();
const PDF = new TextEncoder().encode("%PDF-1.7\n1 0 obj << >> endobj\n%%EOF\n");

let courseId: string;
let rosaContact: string;
let omarContact: string;
let adrianId: string;
const rosa = browser();
const omar = browser();

async function signIn(who: ReturnType<typeof browser>, email: string) {
  await who.call("/auth/email-otp/send-verification-otp", { body: { email, type: "sign-in" } });
  const code = mail.sent.at(-1)!.subject.match(/(\d{6})/)![1]!;
  expect((await who.call("/auth/sign-in/email-otp", { body: { email, otp: code } })).status).toBe(200);
}

async function contactWithPortal(clientId: string, name: string, email: string): Promise<string> {
  const list = await json<ClientContacts>(await staffCall(`/clients/${clientId}/contacts`, "POST", { name, relationship: "guardian", email, contactBy: ["email"], language: "es" }));
  const id = list.items.find((k) => k.name === name)!.id;
  expect((await staffCall(`/clients/${clientId}/contacts/${id}/portal`, "POST")).status).toBe(200);
  return id;
}

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  auth = createAuth({
    db: t.app.db,
    email: mail,
    secret: "test-only-secret-that-is-long-enough-1234",
    allowedHosts: ["*.localhost"],
    hostOf: (h) => h.get("host") ?? "",
    trustProxyHeaders: false,
    secureCookies: false,
    rateLimit: false,
  });
  const tenantId = (await resolveTenant(t.app.db, APP))!.tenantId;

  folder = await mkdtemp(join(tmpdir(), "tendline-course-"));
  await writeFile(join(folder, "one.mp4"), VIDEO);
  await writeFile(join(folder, "one.en.vtt"), "WEBVTT\n\n00:00.000 --> 00:02.000\nHello.\n");
  await writeFile(join(folder, "two.mp4"), VIDEO);
  await writeFile(join(folder, "three.pdf"), PDF);
  const choice = (en: string) => ({ en, es: en });
  await writeFile(
    join(folder, "course.json"),
    JSON.stringify({
      title: { en: "Test course", es: "Curso de prueba" },
      summary: { en: "Three short lessons." },
      lessons: [
        { key: "one", title: { en: "One" }, minutes: 4, file: "one.mp4", captions: { en: "one.en.vtt" } },
        {
          key: "two",
          title: { en: "Two" },
          minutes: 5,
          file: "two.mp4",
          quiz: [
            { question: { en: "First?" }, choices: [choice("A"), choice("B")], answer: 0 },
            { question: { en: "Second?" }, choices: [choice("A"), choice("B"), choice("C")], answer: 2 },
          ],
        },
        { key: "three", title: { en: "Three" }, minutes: 2, file: "three.pdf" },
      ],
    }),
  );
  courseId = (await withTenant(t.app.db, { tenantId }, (tx) => loadCourse(tx, tenantId, "test-course", folder, (k, b, ct) => storage.put(k, b, ct)))).courseId;

  const centers = (await json<{ items: RegionalCenterSummary[] }>(await staffCall("/settings/regional-centers"))).items;
  const bcba = await json<StaffDetail>(await staffCall("/staff", "POST", { name: "Training Test BCBA", email: "training.bcba@demo.example.test", roles: ["bcba"], title: "BCBA" }));
  const client = async (first: string, last: string) =>
    json<ClientDetail>(await staffCall("/clients", "POST", { firstName: first, lastName: last, dob: "2013-04-01", regionalCenterId: centers[0]!.id, services: ["crisis"], bcbaId: bcba.id }));
  const adrian = await client("Adrian", "Sample");
  const bea = await client("Bea", "Other");
  adrianId = adrian.id;
  rosaContact = await contactWithPortal(adrian.id, "Rosa Sample", "rosa.training@example.test");
  omarContact = await contactWithPortal(bea.id, "Omar Other", "omar.training@example.test");
  await signIn(rosa, "rosa.training@example.test");
  await signIn(omar, "omar.training@example.test");
});
afterAll(async () => {
  await t?.drop();
  if (folder) await rm(folder, { recursive: true, force: true });
});

describe("course library (LMS-01, LMS-04)", () => {
  it("LMS-01 lists a loaded course with its lessons and minutes", async () => {
    const list = await json<Courses>(await staffCall("/courses"));
    expect(list.items).toEqual([expect.objectContaining({ id: courseId, title: { en: "Test course", es: "Curso de prueba" }, lessons: 3, minutes: 11, assigned: 0 })]);
    const d = await json<CourseDetail>(await staffCall(`/courses/${courseId}`));
    expect(d.lessons.map((l) => [l.kind, l.questions, l.captions])).toEqual([["video", 0, ["en"]], ["video", 2, []], ["document", 0, []]]);
    expect(d.assignable.map((k) => k.name).sort()).toEqual(["Omar Other", "Rosa Sample"]);
  });

  it("LMS-04 loading the folder again keeps the same lessons", async () => {
    const tenantId = (await resolveTenant(t.app.db, APP))!.tenantId;
    const again = await withTenant(t.app.db, { tenantId }, (tx) => loadCourse(tx, tenantId, "test-course", folder, (k, b, ct) => storage.put(k, b, ct)));
    expect(again).toEqual({ courseId, lessons: 3, archived: 0 });
  });
});

describe("assigning (LMS-02)", () => {
  it("LMS-02 assigns the course and emails the person without naming the client", async () => {
    const before = mail.sent.length;
    const d = await json<CourseDetail>(await staffCall(`/courses/${courseId}/enrollments`, "POST", { contactId: rosaContact }));
    expect(d.enrollments).toEqual([expect.objectContaining({ person: expect.objectContaining({ kind: "contact", name: "Rosa Sample" }), client: expect.objectContaining({ name: "Adrian Sample" }), done: 0 })]);
    expect(d.assignable.map((k) => k.contactId)).toEqual([omarContact]);
    const sent = mail.sent.slice(before);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe("rosa.training@example.test");
    // Her contact language is Spanish, so the course has its Spanish name.
    expect(sent[0]!.text).toContain("Curso de prueba");
    expect(sent[0]!.text).toContain("http://portal.demo.localhost:3003/training");
    expect(`${sent[0]!.subject} ${sent[0]!.text}`).not.toMatch(/Adrian/);
  });

  it("LMS-02 refuses the same course twice, and a contact without the portal", async () => {
    const twice = await staffCall(`/courses/${courseId}/enrollments`, "POST", { contactId: rosaContact });
    expect(twice.status).toBe(400);
    expect(await message(twice)).toMatch(/already has this course/);
    const list = await json<ClientContacts>(await staffCall(`/clients/${adrianId}/contacts`, "POST", { name: "No Portal", relationship: "family", email: "no.portal@example.test", contactBy: ["email"] }));
    const res = await staffCall(`/courses/${courseId}/enrollments`, "POST", { contactId: list.items.find((k) => k.name === "No Portal")!.id });
    expect(res.status).toBe(400);
    expect(await message(res)).toMatch(/can't use the family portal yet/);
  });
});

describe("taking the course in the portal (PORTAL-04)", () => {
  it("PORTAL-04 shows the course, lessons in order, and never the answers", async () => {
    expect((await json<PortalMe>(await rosa.call("/portal/me"))).training).toBe(true);
    expect((await json<PortalMe>(await omar.call("/portal/me"))).training).toBe(false);
    const home = await json<PortalHome>(await rosa.call("/portal/home"));
    expect(home.training).toHaveLength(1);
    const course = (await json<PortalTraining>(await rosa.call("/portal/training"))).items[0]!;
    expect(course.client?.name).toBe("Adrian Sample");
    expect(course.lessons.map((l) => l.state)).toEqual(["open", "locked", "locked"]);
    expect(JSON.stringify(course)).not.toContain('"answer"');
    expect((await json<PortalTraining>(await omar.call("/portal/training"))).items).toEqual([]);
  });

  it("PORTAL-04 serves the open lesson in parts, and not a locked one", async () => {
    const course = (await json<PortalTraining>(await rosa.call("/portal/training"))).items[0]!;
    const [one, two] = course.lessons;
    const part = await rosa.call(`/portal/lessons/${one!.id}/file`, { headers: { range: "bytes=0-99" } });
    expect(part.status).toBe(206);
    expect(part.headers.get("content-range")).toBe(`bytes 0-99/${VIDEO.byteLength}`);
    expect((await part.arrayBuffer()).byteLength).toBe(100);
    const tail = await rosa.call(`/portal/lessons/${one!.id}/file`, { headers: { range: "bytes=-10" } });
    expect(tail.headers.get("content-range")).toBe(`bytes 990-999/${VIDEO.byteLength}`);
    const whole = await rosa.call(`/portal/lessons/${one!.id}/file`);
    expect(whole.status).toBe(200);
    expect(whole.headers.get("accept-ranges")).toBe("bytes");
    expect((await rosa.call(`/portal/lessons/${one!.id}/file`, { headers: { range: "bytes=5000-" } })).status).toBe(416);
    const captions = await rosa.call(`/portal/lessons/${one!.id}/captions/en`);
    expect(captions.headers.get("content-type")).toMatch(/^text\/vtt/);
    expect(await captions.text()).toMatch(/^WEBVTT/);
    expect((await rosa.call(`/portal/lessons/${one!.id}/captions/es`)).status).toBe(404);
    expect((await rosa.call(`/portal/lessons/${two!.id}/file`)).status).toBe(404);
    // Someone the course is not assigned to gets nothing.
    expect((await omar.call(`/portal/lessons/${one!.id}/file`)).status).toBe(404);
  });

  it("PORTAL-04 opens lessons in order, checks every answer, and finishes the course", async () => {
    const course = (await json<PortalTraining>(await rosa.call("/portal/training"))).items[0]!;
    const [one, two, three] = course.lessons;
    const done = (lesson: string, answers: number[], who = rosa) => who.call(`/portal/training/${course.enrollmentId}/lessons/${lesson}/done`, { body: { answers } });

    const early = await done(two!.id, [0, 2]);
    expect(early.status).toBe(400);
    expect(await message(early)).toBe("Finish lesson 1 first");
    expect((await done(one!.id, [], omar)).status).toBe(404);

    const first = await json<PortalLessonResult>(await done(one!.id, []));
    expect(first.passed).toBe(true);
    expect(first.course.lessons.map((l) => l.state)).toEqual(["done", "open", "locked"]);

    const missing = await done(two!.id, [0]);
    expect(await message(missing)).toBe("Answer all 2 questions");
    const wrong = await json<PortalLessonResult>(await done(two!.id, [0, 1]));
    expect(wrong).toMatchObject({ passed: false, wrong: [1] });
    expect(wrong.course.done).toBe(1);
    const right = await json<PortalLessonResult>(await done(two!.id, [0, 2]));
    expect(right.passed).toBe(true);
    expect(right.course.completedOn).toBeNull();
    // LMS-03: no certificate before the last lesson.
    expect((await rosa.call(`/portal/training/${course.enrollmentId}/certificate`)).status).toBe(404);

    const last = await json<PortalLessonResult>(await done(three!.id, []));
    expect(last.course.done).toBe(3);
    expect(last.course.completedOn).not.toBeNull();
    // Done again is still done, and changes nothing.
    expect((await json<PortalLessonResult>(await done(one!.id, []))).passed).toBe(true);

    const d = await json<CourseDetail>(await staffCall(`/courses/${courseId}`));
    expect(d.enrollments[0]).toMatchObject({ done: 3, completedOn: last.course.completedOn });
    expect((await json<Courses>(await staffCall("/courses"))).items[0]).toMatchObject({ assigned: 1, finished: 1 });
  });

  it("LMS-03 gives the certificate to the person and to staff, and to no one else", async () => {
    const enrollmentId = (await json<PortalTraining>(await rosa.call("/portal/training"))).items[0]!.enrollmentId;
    // The portal page's language wins.
    const mine = await rosa.call(`/portal/training/${enrollmentId}/certificate?lang=en`);
    expect(mine.status).toBe(200);
    expect(mine.headers.get("content-type")).toBe("application/pdf");
    expect(mine.headers.get("content-disposition")).toMatch(/^inline; filename="certificate-[0-9a-f]{8}.pdf"$/);
    const doc = await PDFDocument.load(new Uint8Array(await mine.arrayBuffer()));
    expect(doc.getTitle()).toBe("Certificate of completion · Test course");

    expect((await omar.call(`/portal/training/${enrollmentId}/certificate`)).status).toBe(404);
    const office = await staffCall(`/courses/${courseId}/enrollments/${enrollmentId}/certificate`);
    expect(office.status).toBe(200);
    // Staff get it in the person's own language: Rosa's is Spanish.
    expect((await PDFDocument.load(new Uint8Array(await office.arrayBuffer()))).getTitle()).toBe("Certificado de finalización · Curso de prueba");
    expect((await staffCall(`/courses/${adrianId}/enrollments/${enrollmentId}/certificate`)).status).toBe(404);
  });

  it("LMS-02 ending an assignment takes the course out of the portal", async () => {
    const d = await json<CourseDetail>(await staffCall(`/courses/${courseId}`));
    const after = await json<CourseDetail>(await staffCall(`/courses/${courseId}/enrollments/${d.enrollments[0]!.id}/end`, "POST"));
    expect(after.enrollments).toEqual([]);
    expect(after.assignable.map((k) => k.name).sort()).toEqual(["Omar Other", "Rosa Sample"]);
    expect((await json<PortalTraining>(await rosa.call("/portal/training"))).items).toEqual([]);
    expect((await json<PortalMe>(await rosa.call("/portal/me"))).training).toBe(false);
  });
});

describe("staff training (LMS-02)", () => {
  let kim: StaffDetail;
  let bcbaId: string;
  const as = (id: string) => (path: string, method = "GET", body?: object) =>
    app().request(`http://${APP}/api/v1${path}`, {
      method,
      headers: { host: APP, "content-type": "application/json", "x-tendline-dev-staff": id },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

  beforeAll(async () => {
    kim = await json<StaffDetail>(await staffCall("/staff", "POST", { name: "Kim Learner", email: "kim.training@demo.example.test", roles: ["consultant"], title: "Behavior consultant" }));
    bcbaId = (await json<{ items: { id: string; name: string }[] }>(await staffCall("/staff"))).items.find((s) => s.name === "Training Test BCBA")!.id;
  });

  it("LMS-02 the office gives a course to a staff member who can sign in, and emails them", async () => {
    const early = await staffCall(`/courses/${courseId}/enrollments`, "POST", { staffId: kim.id });
    expect(early.status).toBe(400);
    expect(await message(early)).toMatch(/can't sign in yet/);
    expect((await staffCall(`/staff/${kim.id}/invite`, "POST")).status).toBe(200);
    expect((await json<CourseDetail>(await staffCall(`/courses/${courseId}`))).assignableStaff.map((s) => s.staffId)).toContain(kim.id);

    const before = mail.sent.length;
    const d = await json<CourseDetail>(await staffCall(`/courses/${courseId}/enrollments`, "POST", { staffId: kim.id }));
    expect(d.enrollments).toEqual([expect.objectContaining({ person: { kind: "staff", id: kim.id, name: "Kim Learner", title: "Behavior consultant" }, client: null, done: 0 })]);
    expect(d.assignableStaff.map((s) => s.staffId)).not.toContain(kim.id);
    const sent = mail.sent.slice(before);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe("kim.training@demo.example.test");
    expect(sent[0]!.text).toContain("http://app.demo.localhost:3003/my-training");
    const twice = await staffCall(`/courses/${courseId}/enrollments`, "POST", { staffId: kim.id });
    expect(await message(twice)).toMatch(/already has this course/);
  });

  it("LMS-02 only the office gives courses to staff, and a BCBA sees no staff assignment", async () => {
    const bcba = as(bcbaId);
    expect((await bcba(`/courses/${courseId}/enrollments`, "POST", { staffId: bcbaId })).status).toBe(403);
    const d = await json<CourseDetail>(await bcba(`/courses/${courseId}`));
    expect(d.enrollments.map((e) => e.person.kind)).not.toContain("staff");
    expect(d.assignableStaff).toEqual([]);
  });

  it("LMS-02 a staff member takes their own course and gets the certificate", async () => {
    const me = as(kim.id);
    const list = await json<MyTraining>(await me("/me/training"));
    expect(list.items).toHaveLength(1);
    const course = list.items[0]!;
    expect(course.client).toBeNull();
    expect(course.lessons.map((l) => l.state)).toEqual(["open", "locked", "locked"]);
    const [one, two, three] = course.lessons;
    // Nobody else opens Kim's lessons.
    expect((await json<MyTraining>(await as(bcbaId)("/me/training"))).items).toEqual([]);
    expect((await as(bcbaId)(`/me/lessons/${one!.id}/file`)).status).toBe(404);
    expect((await me(`/me/lessons/${two!.id}/file`)).status).toBe(404);
    expect((await me(`/me/lessons/${one!.id}/file`)).status).toBe(200);
    expect(await (await me(`/me/lessons/${one!.id}/captions/en`)).text()).toMatch(/^WEBVTT/);

    const done = (lesson: string, answers: number[]) => me(`/me/training/${course.enrollmentId}/lessons/${lesson}/done`, "POST", { answers });
    expect((await as(bcbaId)(`/me/training/${course.enrollmentId}/lessons/${one!.id}/done`, "POST", { answers: [] })).status).toBe(404);
    expect((await json<PortalLessonResult>(await done(one!.id, []))).passed).toBe(true);
    expect((await json<PortalLessonResult>(await done(two!.id, [0, 2]))).passed).toBe(true);
    expect((await me(`/me/training/${course.enrollmentId}/certificate`)).status).toBe(404);
    const last = await json<PortalLessonResult>(await done(three!.id, []));
    expect(last.course.completedOn).not.toBeNull();

    const cert = await me(`/me/training/${course.enrollmentId}/certificate`);
    expect(cert.status).toBe(200);
    expect((await PDFDocument.load(new Uint8Array(await cert.arrayBuffer()))).getTitle()).toBe("Certificate of completion · Test course");
    expect((await as(bcbaId)(`/me/training/${course.enrollmentId}/certificate`)).status).toBe(404);
    expect((await staffCall(`/courses/${courseId}/enrollments/${course.enrollmentId}/certificate`)).status).toBe(200);
  });

  it("LMS-02 the training report counts each course's people, and lists them with client initials", async () => {
    const r = await json<TrainingReport>(await staffCall("/reports/training"));
    // Rosa's assignment was taken back; Kim's is open and finished.
    expect(r.rows).toEqual([{ course: { id: courseId, title: "Test course" }, lessons: 3, assigned: 1, staff: 1, finished: 1, started: 0, notStarted: 0 }]);
    expect(r.course).toBeNull();
    expect(r.people).toEqual([]);

    // Omar gets the course too and does nothing yet: he shows first, as not started.
    await staffCall(`/courses/${courseId}/enrollments`, "POST", { contactId: omarContact });
    const one = await json<TrainingReport>(await staffCall(`/reports/training?course=${courseId}`));
    expect(one.rows[0]).toMatchObject({ assigned: 2, staff: 1, finished: 1, notStarted: 1 });
    expect(one.course).toEqual({ id: courseId, title: "Test course", lessons: 3 });
    expect(one.people.map((p) => [p.person.kind, p.person.name, p.done, Boolean(p.completedOn)])).toEqual([
      ["contact", "Omar Other", 0, false],
      ["staff", "Kim Learner", 3, true],
    ]);
    expect(one.people[0]!.person).toMatchObject({ client: "B.O." });
    expect(one.people[1]!.lastDoneOn).not.toBeNull();
    expect((await staffCall("/reports/training?course=nope")).status).toBe(200);
  });
});
