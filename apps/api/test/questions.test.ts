// Questions to the office (CONTENT-10). Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { importTenants } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ContentDraft, NotificationList, OfficeQuestion, QuestionList, StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { guideTitle } from "../src/questions.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const send = (path: string, method: string, body?: object, who?: string) =>
  call(path, { method, headers: who ? { "x-tendline-dev-staff": who } : {}, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, who?: string) => (await call(path, { headers: who ? { "x-tendline-dev-staff": who } : {} })).json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;

let owner: string;
let ops: string;
let ana: string;
let ben: string;

const person = async (name: string, roles: string[]) =>
  ((await (await send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: "Staff", region: "North" })).json()) as StaffDetail).id;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  owner = await person("Odile Owner", ["owner"]);
  ops = await person("Omar Ops", ["operations"]);
  ana = await person("Ana Asker", ["consultant"]);
  ben = await person("Ben Bystander", ["consultant"]);
});
afterAll(async () => {
  await t?.drop();
});

describe("questions to the office (CONTENT-10)", () => {
  it("CONTENT-10 a staff member asks; the office is told without the words, and only the asker and the office see it", async () => {
    const res = await send("/questions", "POST", { question: "Do we get paid for the drive between two visits?" }, ana);
    expect(res.status).toBe(201);
    const q = (await res.json()) as OfficeQuestion;
    expect(q).toMatchObject({ askedBy: { id: ana, name: "Ana Asker" }, answer: "", answeredAt: null, guideId: null, can: { answer: false, guide: false } });

    for (const who of [owner, ops]) {
      const notices = await get<NotificationList>("/me/notifications", who);
      const n = notices.items.find((x) => x.kind === "question_asked")!;
      expect(n).toMatchObject({ href: `/library/questions/${q.id}`, subject: "Ana Asker" });
      expect(JSON.stringify(n)).not.toContain("drive");
    }
    expect((await get<NotificationList>("/me/notifications", ana)).items.filter((x) => x.kind === "question_asked")).toEqual([]);

    expect((await get<QuestionList>("/questions", ana)).items.map((x) => x.id)).toEqual([q.id]);
    expect((await get<QuestionList>("/questions", ben)).items).toEqual([]);
    expect((await call(`/questions/${q.id}`, { headers: { "x-tendline-dev-staff": ben } })).status).toBe(404);
    expect((await call("/questions?view=open", { headers: { "x-tendline-dev-staff": ben } })).status).toBe(403);
    const open = await get<QuestionList>("/questions?view=open", ops);
    expect(open.office).toBe(true);
    expect(open.items.map((x) => x.id)).toContain(q.id);
    expect(open.counts.open).toBeGreaterThanOrEqual(1);
  });

  it("CONTENT-10 only Owner and Operations answer; the asker gets one notice naming who answered", async () => {
    const q = (await (await send("/questions", "POST", { question: "Where do I find the mileage form?" }, ana)).json()) as OfficeQuestion;
    const refused = await send(`/questions/${q.id}/answer`, "POST", { answer: "In the library." }, ben);
    expect(refused.status).toBe(403);
    expect(await message(await send(`/questions/${q.id}/answer`, "POST", { answer: "  " }, ops))).toBe("Enter the answer");

    const answered = (await (await send(`/questions/${q.id}/answer`, "POST", { answer: "Mileage is on the visit itself; there is no form." }, ops)).json()) as OfficeQuestion;
    expect(answered).toMatchObject({ answeredBy: "Omar Ops", can: { answer: true, guide: true } });
    expect(answered.answeredAt).not.toBeNull();
    // A changed answer keeps one notice.
    await send(`/questions/${q.id}/answer`, "POST", { answer: "Mileage is saved on each visit. There is no form." }, owner);
    const mine = (await get<NotificationList>("/me/notifications", ana)).items.filter((x) => x.kind === "question_answered");
    expect(mine).toHaveLength(1);
    expect(JSON.stringify(mine[0])).not.toContain("Mileage");
    expect((await get<OfficeQuestion>(`/questions/${q.id}`, ana)).answer).toBe("Mileage is saved on each visit. There is no form.");
    expect((await get<QuestionList>("/questions?view=answered", owner)).items.map((x) => x.id)).toContain(q.id);
  });

  it("CONTENT-10 an answer becomes a draft library guide for staff, with no asker's name, once", async () => {
    const q = (await (await send("/questions", "POST", { question: "Can a family member sign the session note?" }, ana)).json()) as OfficeQuestion;
    expect(await message(await send(`/questions/${q.id}/guide`, "POST", {}, owner))).toBe("Answer the question first");
    await send(`/questions/${q.id}/answer`, "POST", { answer: "Yes: the parent or guardian who was there signs on your phone." }, owner);
    expect((await send(`/questions/${q.id}/guide`, "POST", {}, ana)).status).toBe(403);

    const res = await send(`/questions/${q.id}/guide`, "POST", {}, owner);
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: string };
    const edit = await get<ContentDraft>(`/content/${id}/edit`, owner);
    expect(edit).toMatchObject({ kind: "article", status: "draft", audience: ["owner", "operations", "billing", "bcba", "consultant", "crisis"] });
    expect(edit.title.en).toBe("Can a family member sign the session note?");
    expect(edit.body.en).toEqual([{ kind: "text", text: "Yes: the parent or guardian who was there signs on your phone." }]);
    expect(JSON.stringify(edit)).not.toContain("Ana");

    expect((await get<OfficeQuestion>(`/questions/${q.id}`, owner)).guideId).toBe(id);
    expect(await message(await send(`/questions/${q.id}/guide`, "POST", {}, owner))).toBe("This answer is a guide already");
  });

  it("CONTENT-10 a long question is cut at a word for the guide's title", () => {
    const long = `${"How should I write the note when ".repeat(6)}the visit ends early?`;
    const title = guideTitle(long);
    expect(title.length).toBeLessThanOrEqual(160);
    expect(title.endsWith("…")).toBe(true);
    expect(guideTitle("  Short   one? ")).toBe("Short one?");
  });
});
