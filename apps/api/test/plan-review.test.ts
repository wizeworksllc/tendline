// CLIENT-02: the optional supervisor review of a plan draft, before signatures.
// Synthetic people only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ClientDetail, PlanDetail, PlanList, PlanReviewers, PlansToReview, RegionalCenterSummary, StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const send = (path: string, method: string, body?: object, headers: Record<string, string> = {}) =>
  call(path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const get = async <T>(path: string, headers: Record<string, string> = {}) => (await call(path, { headers })).json() as Promise<T>;
const message = async (res: Response) => ((await res.json()) as { error: { message: string } }).error.message;
const as = (id: string) => ({ "x-tendline-dev-staff": id });

let tenantId: string;
let planId: string;
let writer: string;
let reviewer: string;
let consultant: string;
let otherBcba: string;

const person = async (name: string, roles: string[]) =>
  ((await (await send("/staff", "POST", { name, email: `${name.toLowerCase().replace(/ /g, ".")}@demo.example.test`, roles, title: roles[0] })).json()) as StaffDetail).id;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  const center = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items[0]!.id;
  writer = await person("Review Writer", ["bcba"]);
  reviewer = await person("Review Supervisor", ["owner"]);
  otherBcba = await person("Other Bcba", ["bcba"]);
  consultant = await person("Review Consultant", ["consultant"]);
  const clientId = ((await (
    await send("/clients", "POST", { firstName: "Review", lastName: "Fixture", dob: "2012-05-05", regionalCenterId: center, services: ["crisis"], uci: "7300001", bcbaId: writer })
  ).json()) as ClientDetail).id;
  planId = ((await (await send("/plans", "POST", { clientId, type: "crisis" }, as(writer))).json()) as PlanDetail).id;
});
afterAll(async () => {
  await t?.drop();
});

describe("supervisor review of a plan draft (CLIENT-02)", () => {
  it("CLIENT-02 refuses the writer themselves and someone who does not write plans", async () => {
    expect((await get<PlanDetail>(`/plans/${planId}`)).review).toBeNull();
    expect(await message(await send(`/plans/${planId}/review`, "POST", { reviewerId: writer }, as(writer)))).toBe("Choose someone else to review your draft");
    expect(await message(await send(`/plans/${planId}/review`, "POST", { reviewerId: consultant }, as(writer)))).toBe("Choose someone who writes plans");
    // PLAT-01: a BCBA who does not see this client is never offered and is refused.
    expect(await message(await send(`/plans/${planId}/review`, "POST", { reviewerId: otherBcba }, as(writer)))).toBe("Choose someone who can see this individual's record");
    const offered = (await get<PlanReviewers>(`/plans/${planId}/reviewers`, as(writer))).items.map((x) => x.id);
    expect(offered).toContain(reviewer);
    expect(offered).not.toContain(writer);
    expect(offered).not.toContain(otherBcba);
    expect(offered).not.toContain(consultant);
  });

  it("CLIENT-02 the reviewer finds the draft, sends it back with a note, and passes it when asked again", async () => {
    const asked = (await (await send(`/plans/${planId}/review`, "POST", { reviewerId: reviewer }, as(writer))).json()) as PlanDetail;
    expect(asked.review).toMatchObject({ state: "waiting", reviewer: { id: reviewer, name: "Review Supervisor" }, askedBy: { id: writer }, reviewedOn: null });
    expect((await get<PlansToReview>("/plans/to-review", as(reviewer))).items.map((p) => p.id)).toEqual([planId]);
    expect((await get<PlansToReview>("/plans/to-review", as(writer))).items).toEqual([]);
    // The Plans list: "Ready for your review, from …" for the reviewer; "With … for review" for everyone else.
    const row = async (who: string) => (await get<PlanList>("/plans?view=action", as(who))).items.find((p) => p.id === planId)!;
    expect((await row(reviewer)).reviewWaiting).toEqual({ forMe: true, reviewer: "Review Supervisor", from: "Review Writer", askedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    expect((await row(writer)).reviewWaiting).toMatchObject({ forMe: false, reviewer: "Review Supervisor" });

    expect(await message(await send(`/plans/${planId}/review/answer`, "POST", { reviewed: true }, as(writer)))).toBe("Only the person asked can review this draft");
    expect(await message(await send(`/plans/${planId}/review/answer`, "POST", { reviewed: false, note: " " }, as(reviewer)))).toBe("Enter what to change");
    const back = (await (await send(`/plans/${planId}/review/answer`, "POST", { reviewed: false, note: "Add the school as a trigger." }, as(reviewer))).json()) as PlanDetail;
    expect(back.review).toMatchObject({ state: "returned", note: "Add the school as a trigger." });
    expect((await get<PlansToReview>("/plans/to-review", as(reviewer))).items).toEqual([]);
    expect((await get<PlanList>("/plans?view=action", as(reviewer))).items.find((p) => p.id === planId)!.reviewWaiting).toBeNull();

    await send(`/plans/${planId}/review`, "POST", { reviewerId: reviewer }, as(writer));
    const passed = (await (await send(`/plans/${planId}/review/answer`, "POST", { reviewed: true }, as(reviewer))).json()) as PlanDetail;
    expect(passed.review?.state).toBe("reviewed");
    expect(passed.review?.reviewedOn).not.toBeNull();
  });

  it("CLIENT-02 a change after the review asks the reviewer again, and the request can be taken off", async () => {
    const edited = (await (await send(`/plans/${planId}`, "PATCH", { key: "triggers", value: ["School mornings"] }, as(writer))).json()) as PlanDetail;
    expect(edited.review?.state).toBe("waiting");
    expect((await get<PlansToReview>("/plans/to-review", as(reviewer))).items.map((p) => p.id)).toEqual([planId]);
    const off = (await (await send(`/plans/${planId}/review`, "DELETE", undefined, as(writer))).json()) as PlanDetail;
    expect(off.review).toBeNull();
    const [row] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from app.audit_events where entity_id = ${planId} and detail ? 'review'`),
    );
    expect(row!.n).toBe(5);
  });
});

describe("a BCBA's own plan work and staff signing their own line (CLIENT-02)", () => {
  it("CLIENT-02 a sent-back draft names who sent it back, and bcba=me reads the reader's caseload", async () => {
    await send(`/plans/${planId}/review`, "POST", { reviewerId: reviewer }, as(writer));
    await send(`/plans/${planId}/review/answer`, "POST", { reviewed: false, note: "Add the bus stop." }, as(reviewer));
    const mine = await get<PlanList>("/plans?view=drafts&bcba=me", as(writer));
    expect(mine.items.find((p) => p.id === planId)?.sentBack).toEqual({ reviewer: "Review Supervisor" });
    expect((await get<PlanList>("/plans?view=drafts&bcba=me", as(otherBcba))).items.find((p) => p.id === planId)).toBeUndefined();
    await send(`/plans/${planId}/review`, "POST", { reviewerId: reviewer }, as(writer));
    expect((await get<PlanList>("/plans?view=drafts&bcba=me", as(writer))).items.find((p) => p.id === planId)?.sentBack).toBeNull();
    await send(`/plans/${planId}/review`, "DELETE", undefined, as(writer));
  });

  it("CLIENT-02 an Owner named as clinical supervisor signs their own line in the app, and no one else's", async () => {
    const plan = await get<PlanDetail>(`/plans/${planId}`);
    for (const s of plan.sections.filter((x) => x.required)) {
      const value = s.kind === "text" ? "Calm voice." : s.kind === "steps" ? [{ title: "Give space", do: "Step back.", say: "" }] : s.kind === "rows" ? [{ label: "Elopement", detail: "Leaves the room" }] : ["The bus is late"];
      await send(`/plans/${planId}`, "PATCH", { key: s.key, value }, as(writer));
    }
    const signers = await send(`/plans/${planId}/signers`, "PUT", { signers: [{ role: "bcba", name: "Review Writer", staffId: writer }, { role: "supervisor", name: "Review Supervisor", staffId: reviewer }] }, as(writer));
    expect(((await signers.json()) as PlanDetail).signers.map((s) => s.role)).toEqual(["bcba", "supervisor"]);
    const sent = (await (await send(`/plans/${planId}/send`, "POST", {}, as(writer))).json()) as PlanDetail;
    expect(sent.status).toBe("signing");
    const [bcbaLine, ownerLine] = sent.signers;
    const today = sent.sentOn!;
    // The Owner has no right to record signatures: someone else's line is refused, and so is paper on their own.
    expect((await send(`/plans/${planId}/signers/${bcbaLine!.id}/sign`, "POST", { method: "in_app", signedOn: today }, as(reviewer))).status).toBe(403);
    expect((await send(`/plans/${planId}/signers/${ownerLine!.id}/sign`, "POST", { method: "paper", signedOn: today }, as(reviewer))).status).toBe(403);
    expect((await get<{ items: { id: string }[] }>("/plans/to-sign", as(reviewer))).items.map((p) => p.id)).toContain(planId);
    const signed = (await (await send(`/plans/${planId}/signers/${ownerLine!.id}/sign`, "POST", { method: "in_app", signedOn: today }, as(reviewer))).json()) as PlanDetail;
    expect(signed.signers.find((s) => s.id === ownerLine!.id)).toMatchObject({ signedOn: today, method: "in_app" });
  });
});
