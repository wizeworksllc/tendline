// LMS-10, LMS-11 (D-118): Tendline builds a course in the console and sends it to
// agencies. Synthetic agencies, operators and staff only.
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, syncPlatformCourses, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { memoryEmail } from "@tendline/adapter-email";
import { memoryStorage } from "@tendline/adapter-storage";
import type {
  CourseDetail,
  Courses,
  LessonInput,
  MyTraining,
  NotificationList,
  PlatformCourseCount,
  PlatformCourseDetail,
  PlatformCourseReach,
  PlatformCourses,
  PlatformCourseSent,
} from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const CONSOLE = "console.localhost";
const HOST = "app.demo.localhost";
const storage = memoryStorage();
const ops = { admin: "", support: "" };
const staff = { owner: "", consultant: "" };
let demo: string;
let tk: string;
let courseId: string;
let lessonId: string;

const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, consoleHost: CONSOLE, storage, email: memoryEmail() });
const send = (headers: Record<string, string>, path: string, method: string, body?: unknown) =>
  app().request(`http://x/api/v1${path}`, { method, headers: { ...headers, "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const op = (path: string, method = "GET", body?: unknown, who: keyof typeof ops = "admin") => send({ host: CONSOLE, "x-tendline-dev-operator": ops[who] }, `/platform/courses${path}`, method, body);
const as = (who: keyof typeof staff, path: string, method = "GET", body?: unknown) => send({ host: HOST, "x-tendline-dev-staff": staff[who] }, path, method, body);
const json = <T>(res: Response) => res.json() as Promise<T>;
const page = (title: string): LessonInput => ({ title: { en: title }, summary: {}, minutes: null, body: { en: [{ kind: "text", text: "Open Today first." }] }, quiz: [] });
const reach = (over: Partial<PlatformCourseReach>): PlatformCourseReach => ({ allAgencies: false, agencyIds: [], staffRoles: [], ...over });
const inDemo = async () => (await json<Courses>(await as("owner", "/courses"))).items.find((c) => c.title.en === "Your first day");
const training = async (who: keyof typeof staff) => (await json<MyTraining>(await as(who, "/me/training"))).items;

async function person(name: string, role: string, signsIn: boolean): Promise<string> {
  const email = `${randomUUID().slice(0, 8)}@staff.example.test`;
  const user = signsIn ? randomUUID() : null;
  if (user) await t.owner.db.execute(sql`insert into auth."user" (id, name, email, email_verified) values (${user}, ${name}, ${email}, true)`);
  return withTenant(t.app.db, { tenantId: demo }, async (tx) => {
    const [row] = await tx.execute<{ id: string }>(sql`insert into app.staff (name, email, roles, title, user_id) values (${name}, ${email}, ${`{${role}}`}::text[], 'Staff', ${user}) returning id`);
    return row!.id;
  });
}

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({ ownerUrl: t.ownerUrl, tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  demo = (await resolveTenant(t.app.db, HOST))!.tenantId;
  tk = (await resolveTenant(t.app.db, "app.tk.localhost"))!.tenantId;
  await t.owner.db.execute(sql`update platform.tenants set status = 'active' where id in (${demo}, ${tk})`);
  const operator = async (name: string, role: string) =>
    (await t.owner.db.execute<{ id: string }>(sql`insert into platform.operators (name, email, roles) values (${name}, ${`${randomUUID().slice(0, 8)}@ops.example.test`}, ${`{${role}}`}::text[]) returning id`))[0]!.id;
  ops.admin = await operator("Ada Whitlock", "platform_admin");
  ops.support = await operator("Pat Ibarra", "platform_support");
  staff.owner = await person("Olga Petrov", "owner", true);
  staff.consultant = await person("Cole Tran", "consultant", true);
  await person("Una Marsh", "consultant", false);

  courseId = (await json<{ id: string }>(await op("", "POST", { title: "Your first day", about: "Find your way around.", copyOf: null }))).id;
  lessonId = (await json<{ id: string }>(await op(`/${courseId}/draft/lessons`, "POST", { kind: "page" }))).id;
  expect((await op(`/${courseId}/draft/lessons/${lessonId}`, "PUT", page("Today"))).status).toBe(200);
});
afterAll(async () => {
  await t?.drop();
});

describe("LMS-10 a course from Tendline", () => {
  it("LMS-10 any operator reads courses; only a platform admin changes them, and no agency can ask", async () => {
    expect((await op("", "GET", undefined, "support")).status).toBe(200);
    expect((await op(`/${courseId}`, "GET", undefined, "support")).status).toBe(200);
    const writes: Array<[string, string, unknown?]> = [
      ["", "POST", { title: "X", about: null, copyOf: null }],
      [`/${courseId}/publish`, "POST"],
      [`/${courseId}/reach`, "PUT", reach({ allAgencies: true })],
      [`/${courseId}/draft`, "GET"],
    ];
    for (const [path, method, body] of writes) expect((await op(path, method, body, "support")).status, path).toBe(403);
    expect((await as("owner", "/platform/courses")).status).toBe(404);
  });

  it("LMS-10 a draft reaches no agency; publishing gives it to the staff chosen, each with a notice", async () => {
    const all = reach({ allAgencies: true, staffRoles: ["consultant"] });
    expect(await json<PlatformCourseSent>(await op(`/${courseId}/reach`, "PUT", all))).toMatchObject({ people: 0, late: 0 });
    expect(await inDemo()).toBeUndefined();
    // Only people who can sign in are counted.
    expect(await json<PlatformCourseCount>(await op(`/${courseId}/reach?all=1&roles=consultant`))).toMatchObject({ people: 1 });

    expect((await op(`/${courseId}/publish`, "POST")).status).toBe(204);
    expect(await inDemo()).toMatchObject({ byTendline: true, status: "live", changedBy: null, assigned: 1, lessons: 1 });
    const mine = await training("consultant");
    expect(mine.map((c) => c.title.en)).toEqual(["Your first day"]);
    const notice = (await json<NotificationList>(await as("consultant", "/me/notifications"))).items.find((n) => n.kind === "course_given")!;
    expect(notice).toMatchObject({ subject: "Your first day", href: `/my-training/${mine[0]!.enrollmentId}` });
    expect(await training("owner")).toEqual([]);
    // Nothing is given twice.
    expect(await syncPlatformCourses(t.app.db, demo)).toEqual({ people: 0 });
  });

  it("LMS-10 an agency gives it to more people, and cannot change, copy or retire it", async () => {
    const id = (await inDemo())!.id;
    expect(await json<CourseDetail>(await as("owner", `/courses/${id}`))).toMatchObject({ byTendline: true, canBuild: true });
    expect((await as("owner", `/courses/${id}/enrollments`, "POST", { staffId: staff.owner })).status).toBe(200);
    expect((await as("owner", `/courses/${id}/draft`)).status).toBe(404);
    expect((await as("owner", `/courses/${id}/draft/lessons`, "POST", { kind: "page" })).status).toBe(409);
    expect((await as("owner", `/courses/${id}/retire`, "POST")).status).toBe(409);
    expect((await as("owner", "/courses", "POST", { title: "Copy", about: null, copyOf: id })).status).toBe(409);
  });

  it("LMS-11 the console counts how far each agency is, and shows no person", async () => {
    const mine = (await training("consultant"))[0]!;
    expect((await as("consultant", `/me/training/${mine.enrollmentId}/lessons/${mine.lessons[0]!.id}/done`, "POST", { answers: [] })).status).toBe(200);
    const res = await op(`/${courseId}`, "GET", undefined, "support");
    const text = await res.clone().text();
    const detail = await json<PlatformCourseDetail>(res);
    expect(detail).toMatchObject({ published: true, assigned: 2, lessons: [{ id: lessonId, done: 1 }], reach: { allAgencies: true, staffRoles: ["consultant"] } });
    expect(detail.agencies.find((a) => a.tenant.id === demo)).toMatchObject({ sent: true, assigned: 2, finished: 1 });
    expect(detail.agencies.find((a) => a.tenant.id === tk)).toMatchObject({ sent: true, assigned: 0, finished: 0 });
    for (const name of ["Cole", "Olga", "Tran", "Petrov"]) expect(text).not.toContain(name);
    const row = (await json<PlatformCourses>(await op(""))).items.find((c) => c.id === courseId)!;
    expect(row).toMatchObject({ assigned: 2, finished: 1, status: "no_spanish", changedBy: "Ada Whitlock" });
  });

  it("LMS-10 a new version reaches agencies, and keeps what people did", async () => {
    const second = (await json<{ id: string }>(await op(`/${courseId}/draft/lessons`, "POST", { kind: "page" }))).id;
    await op(`/${courseId}/draft/lessons/${second}`, "PUT", page("Your visits"));
    expect((await inDemo())!.lessons).toBe(1);
    await op(`/${courseId}/publish`, "POST");
    const [owner] = await training("owner");
    expect(owner!.lessons.map((l) => [l.title.en, l.state])).toEqual([["Today", "open"], ["Your visits", "locked"]]);
    const [consultant] = await training("consultant");
    expect(consultant!.completedOn).not.toBeNull();
    expect(consultant!.lessons.map((l) => l.state)).toEqual(["done", "open"]);
  });

  it("LMS-10 a person who joins later gets it from the worker's next pass", async () => {
    await person("Noor Haddad", "consultant", true);
    expect(await syncPlatformCourses(t.app.db, demo)).toEqual({ people: 1 });
  });

  it("LMS-10 taken back, nobody new gets it and the record stays; sent again, it is as it was", async () => {
    const back = await json<PlatformCourseDetail>(await op(`/${courseId}/agencies/${demo}/take-back`, "POST"));
    expect(back.agencies.find((a) => a.tenant.id === demo)).toMatchObject({ sent: false, assigned: 0 });
    expect(await inDemo()).toMatchObject({ status: "retired" });
    const again = await json<PlatformCourseDetail>(await op(`/${courseId}/agencies/${demo}/send`, "POST"));
    expect(again.agencies.find((a) => a.tenant.id === demo)).toMatchObject({ sent: true, finished: 1 });
    expect((await op(`/${courseId}/agencies/${randomUUID()}/send`, "POST")).status).toBe(404);
  });

  it("LMS-10 one agency chosen by hand gets it, and a retired course goes from every agency", async () => {
    expect((await op(`/${courseId}/reach`, "PUT", reach({}))).status).toBe(400);
    await op(`/${courseId}/reach`, "PUT", reach({ agencyIds: [tk] }));
    expect(await inDemo()).toMatchObject({ status: "retired" });
    await op(`/${courseId}/reach`, "PUT", reach({ allAgencies: true }));
    expect(await inDemo()).toMatchObject({ status: "live" });
    expect((await op(`/${courseId}/retire`, "POST")).status).toBe(204);
    expect(await inDemo()).toMatchObject({ status: "retired" });
    expect((await op(`/${courseId}/restore`, "POST")).status).toBe(204);
    expect(await inDemo()).toMatchObject({ status: "live" });
  });

  it("TEN-06 LMS-10 the operator log has each sending, by course name", async () => {
    const rows = await t.owner.db.execute<{ action: string; detail: { course?: string } }>(sql`select action, detail from platform.operator_events where action like 'course%'`);
    expect(new Set(rows.map((r) => r.action))).toEqual(new Set(["course_edited", "course_published", "course_sent", "course_taken_back", "course_retired", "course_restored"]));
    expect(new Set(rows.map((r) => r.detail.course))).toEqual(new Set(["Your first day"]));
  });
});
