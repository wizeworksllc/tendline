import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { importTenants, resolveTenant, withTenant, type Tx } from "@tendline/db";
import { sql } from "drizzle-orm";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { fileURLToPath } from "node:url";
import type { ApiError, VisitPage, CenterPage, ClientCardSheet, ClientContacts, CustomerDetail, PrivateInvoiceDetail, PrivatePayOverview, PrivateReminderPreview, PayPeriodDetail, PayrollOverview, Impact, SyncItemResult, MyDay, MyVisit, VisitBehavior, IndividualNotePage, Branding, ClientDetail, ClientList, CredentialType, NavCounts, StaffDetail, StaffList, RegionalCenter, RegionalCenterDetail, RegionalCenterSummary, SearchIndex, VisitDetail, ServiceLogLocationChoice, ServiceLogTemplatesPage, VisitList, VisitOptions, VisitWeek, VisitMap, ApprovalList, ServiceLogAttention, ServiceLogPeople, PlanDetail, PlanList, PlanTemplate, CrisisCall, CrisisCallList, CrisisClient, CrisisClientRow, OnCallWeek, ReferralDetail, ReferralList, BillingHome, BillingOverview, Worksheet, HoursReport, NotesOverdueReport, ReferralsReport, AuthorizationsReport, BillingReport, CredentialsReport, HolidaysPage, AgencyRules, AuditLog, GeneralSettings, WebsiteSettings, MileagePage, VerificationPage, BrandingSettings, NoteTemplatesPage, DataExportRecord, NotificationList, RetentionPage, PayrollFilePage, MyClient, MyClientList, MyClientRow, MyClientVisits, KnownCoordinator, SamePerson, VendorServiceList } from "@tendline/contracts";
import { SUBMIT_OVERDUE_HOURS } from "@tendline/contracts";
import { respondBy, unitsFor } from "@tendline/domain";
import { createApp } from "../src/app.ts";
import { leaveBy } from "../src/my-day.ts";
import { billingHolds } from "../src/billing.ts";
import { memoryEmail } from "@tendline/adapter-email";
import { testModel, type ModelAdapter } from "@tendline/adapter-model";
import { testPayroll, type PayrollPusher } from "@tendline/adapter-payroll";
import { TEST_TELEPHONY_HEADER, testTelephony } from "@tendline/adapter-telephony";
import type { PhoneCall, PhoneCallList } from "@tendline/contracts";
import type { AiStatus, NoteCheck, ReferralDraft, VoiceNoteResult } from "@tendline/contracts";
import { memoryStorage } from "@tendline/adapter-storage";

describe("general settings (PLAT-07)", () => {
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const send = (body: unknown, host = "app.demo.localhost") => call(app(), "/settings/general", host, { method: "PATCH", body: JSON.stringify(body) });
  const read = async (host = "app.demo.localhost") => json<GeneralSettings>(await call(app(), "/settings/general", host));

  it("PLAT-07 keeps the agency's legal name, main phone, mailing address and referral email, one field at a time", async () => {
    expect(await read()).toEqual({ profile: { legalName: null, mainPhone: null, referralEmail: null, mailingAddress: null }, timeZone: "America/Los_Angeles" });
    const saved = await send({ legalName: "Demo Agency, Inc.", referralEmail: "Intake@Demo.example.test" });
    expect(saved.status).toBe(200);
    expect((await json<GeneralSettings>(saved)).profile).toEqual({ legalName: "Demo Agency, Inc.", mainPhone: null, referralEmail: "intake@demo.example.test", mailingAddress: null });
    expect((await json<GeneralSettings>(await send({ mainPhone: "(559) 555-0144" }))).profile.legalName).toBe("Demo Agency, Inc.");
    expect((await json<GeneralSettings>(await send({ mailingAddress: " 100 Example Way, Fresno, CA 93721 " }))).profile.mailingAddress).toBe("100 Example Way, Fresno, CA 93721");
    expect((await json<GeneralSettings>(await send({ legalName: "  " }))).profile.legalName).toBeNull();
  });

  it("PLAT-07 refuses a bad referral email and an empty change", async () => {
    const bad = await send({ referralEmail: "intake@demo" });
    expect(bad.status).toBe(400);
    expect((await json<{ error: { message: string } }>(bad)).error.message).toBe("Referral email is not an email address");
    expect((await send({})).status).toBe(400);
    expect((await send({ legalName: "x".repeat(201) })).status).toBe(400);
    expect((await send({ mailingAddress: "x".repeat(201) })).status).toBe(400);
  });

  it("PLAT-07 audits which details changed, and another agency keeps its own", async () => {
    const tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
    const [row] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: { fields: string[] } }>(sql`select detail from app.audit_events where entity = 'agency_settings' and detail ? 'fields' order by at desc limit 1`),
    );
    expect(row!.detail).toEqual({ fields: ["legalName"] });
    expect((await read("app.tk.localhost")).profile.mainPhone).toBeNull();
  });
});

describe("website settings (WEB-07)", () => {
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const send = (body: unknown, host = "app.demo.localhost") => call(app(), "/settings/website", host, { method: "PATCH", body: JSON.stringify(body) });
  const read = async (host = "app.demo.localhost") => json<WebsiteSettings>(await call(app(), "/settings/website", host));
  const message = async (res: Response) => (await json<{ error: { message: string } }>(res)).error.message;

  it("WEB-07 keeps the footer's public email, phone hours, tagline and BCBA certificate, one field at a time", async () => {
    expect({ ...(await read()), blocks: [], services: [], about: null, testimonials: [] }).toEqual({ publicEmail: null, phoneHours: null, tagline: null, bcbaCertificate: null, images: [], team: [], blocks: [], roles: [], serviceZips: [], services: [], about: null, testimonials: [] });
    const saved = await send({ publicEmail: "Hello@Demo.example.test", phoneHours: { en: " Weekdays 8 AM to 5 PM ", es: "Entre semana, de 8 a 5" } });
    expect(saved.status).toBe(200);
    expect({ ...(await json<WebsiteSettings>(saved)), blocks: [], services: [], about: null, testimonials: [] }).toEqual({
      publicEmail: "hello@demo.example.test",
      phoneHours: { en: "Weekdays 8 AM to 5 PM", es: "Entre semana, de 8 a 5" },
      tagline: null,
      bcbaCertificate: null,
      images: [],
      team: [],
      blocks: [],
      roles: [],
      serviceZips: [],
      services: [],
      about: null,
      testimonials: [],
    });
    const next = await json<WebsiteSettings>(await send({ bcbaCertificate: "1-23-45678" }));
    expect(next.publicEmail).toBe("hello@demo.example.test");
    expect(next.bcbaCertificate).toBe("1-23-45678");
    expect((await json<WebsiteSettings>(await send({ phoneHours: { en: "", es: " " } }))).phoneHours).toBeNull();
  });

  it("WEB-07 refuses words in one language only, a bad email and an empty change", async () => {
    const oneLanguage = await send({ tagline: { en: "Behavior services in the Central Valley.", es: "" } });
    expect(oneLanguage.status).toBe(400);
    expect(await message(oneLanguage)).toBe("Enter the tagline in English and in Spanish, or clear both");
    expect(await message(await send({ tagline: "Behavior services" }))).toBe("Send the tagline as { en, es }");
    expect(await message(await send({ publicEmail: "hello@demo" }))).toBe("Public email is not an email address");
    expect((await send({})).status).toBe(400);
    expect((await send({ bcbaCertificate: "x".repeat(21) })).status).toBe(400);
  });

  it("WEB-07 another agency keeps its own footer details", async () => {
    expect((await read("app.tk.localhost")).publicEmail).toBeNull();
  });
});

describe("branding settings (TEN-03)", () => {
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const domains = async (host: string) => (await json<BrandingSettings>(await call(app(), "/settings/branding", host))).domains;

  it("TEN-03 lists only the agency's own web addresses, with what each serves", async () => {
    const tk = await domains("app.tk.localhost");
    expect(tk).toContainEqual({ host: "app.tk.localhost", kind: "app", primary: expect.any(Boolean), verified: true });
    expect(tk.every((d) => d.host.endsWith("tk.localhost"))).toBe(true);
    const demo = await domains("app.demo.localhost");
    expect(demo.map((d) => d.host)).toContain("app.demo.localhost");
    expect(demo.some((d) => d.host.endsWith("tk.localhost"))).toBe(false);
  });
});

describe("mileage settings (EXP-01, EXP-02, EXP-04, PLAT-07)", () => {
  const host = "app.demo.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const send = (path: string, method: string, body?: unknown, as = host) =>
    call(app(), path, as, body === undefined ? { method } : { method, body: JSON.stringify(body) });
  const page = async (as = host) => json<MileagePage>(await call(app(), "/settings/mileage", as));
  const error = async (res: Response) => (await json<{ error: { message: string } }>(res)).error.message;
  const shift = (day: string, years: number) => `${Number(day.slice(0, 4)) + years}${day.slice(4)}`;

  it("EXP-04 sets a first rate on any day, then adds later rates after today only", async () => {
    const empty = await page();
    expect(empty.rates).toEqual([]);
    expect(empty.currentRateId).toBeNull();
    const lastYear = shift(empty.today, -1);
    const first = await send("/settings/mileage/rates", "POST", { rateMills: 700, effectiveFrom: lastYear });
    expect(first.status).toBe(201);
    const set = await json<MileagePage>(first);
    expect(set.currentRateId).toBe(set.rates[0]!.id);

    const back = await send("/settings/mileage/rates", "POST", { rateMills: 680, effectiveFrom: set.today });
    expect(back.status).toBe(400);
    expect(await error(back)).toMatch(/starts after today/);
    const next = await json<MileagePage>(await send("/settings/mileage/rates", "POST", { rateMills: 725, effectiveFrom: shift(set.today, 1) }));
    expect(next.rates.map((r) => r.rateMills)).toEqual([725, 700]);
    expect(next.currentRateId).toBe(next.rates[1]!.id);
    expect((await send("/settings/mileage/rates", "POST", { rateMills: 730, effectiveFrom: shift(set.today, 1) })).status).toBe(400);
    expect((await send("/settings/mileage/rates", "POST", { rateMills: 0, effectiveFrom: shift(set.today, 2) })).status).toBe(400);
  });

  it("EXP-04 removes a rate that has not started and keeps one that has", async () => {
    const before = await page();
    const future = before.rates.find((r) => r.effectiveFrom > before.today)!;
    const started = before.rates.find((r) => r.id === before.currentRateId)!;
    const kept = await send(`/settings/mileage/rates/${started.id}`, "DELETE");
    expect(kept.status).toBe(400);
    expect(await error(kept)).toMatch(/has started/);
    expect((await json<MileagePage>(await send(`/settings/mileage/rates/${future.id}`, "DELETE"))).rates.map((r) => r.id)).toEqual([started.id]);
  });

  it("EXP-01 EXP-02 changes where the first trip starts, the commute rule and the edit that flags a visit", async () => {
    expect((await page()).rules).toMatchObject({ mileageStart: "home", mileageDeductCommute: true, mileageFlagPercent: 10 });
    const saved = await send("/settings/rules", "PATCH", { mileageStart: "first_visit", mileageDeductCommute: false, mileageFlagPercent: 15 });
    expect(saved.status).toBe(200);
    expect((await page()).rules).toMatchObject({ mileageStart: "first_visit", mileageDeductCommute: false, mileageFlagPercent: 15 });
    for (const bad of [{ mileageStart: "office" }, { mileageFlagPercent: 0 }, { mileageFlagPercent: 101 }, { mileageFlagPercent: 2.5 }, { mileageDeductCommute: "yes" }]) {
      expect((await send("/settings/rules", "PATCH", bad)).status).toBe(400);
    }
  });

  it("EXP-04 does not show or remove another agency's rates", async () => {
    const demo = (await page()).rates[0]!;
    expect((await page("app.tk.localhost")).rates.map((r) => r.id)).not.toContain(demo.id);
    expect((await send(`/settings/mileage/rates/${demo.id}`, "DELETE", undefined, "app.tk.localhost")).status).toBe(404);
  });
});

describe("visit verification settings (VISIT-02, APPR-01, PLAT-07)", () => {
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const page = async (host = "app.demo.localhost") => json<VerificationPage>(await call(app(), "/settings/verification", host));
  const rules = (body: unknown, host = "app.demo.localhost") => call(app(), "/settings/rules", host, { method: "PATCH", body: JSON.stringify(body) });

  it("VISIT-02 APPR-01 starts from the documented limits and changes them within their ranges", async () => {
    expect((await page()).rules).toMatchObject({
      checkInRadiusMeters: 150, gpsAccuracyMeters: 100, scheduleWindowMinutes: 60, clockSkewMinutes: 5, autoApprove: true, reviewFirstVisits: 0, submitOverdueHours: 24,
    });
    expect((await rules({ checkInRadiusMeters: 200, clockSkewMinutes: 3, autoApprove: false, reviewFirstVisits: 3 })).status).toBe(200);
    expect((await page()).rules).toMatchObject({ checkInRadiusMeters: 200, gpsAccuracyMeters: 100, clockSkewMinutes: 3, autoApprove: false, reviewFirstVisits: 3 });
    const far = await rules({ checkInRadiusMeters: 2000 });
    expect(far.status).toBe(400);
    expect((await json<{ error: { message: string } }>(far)).error.message).toBe("The check-in radius (meters) must be a whole number from 25 to 1,000");
    for (const bad of [{ gpsAccuracyMeters: 5 }, { scheduleWindowMinutes: 30.5 }, { reviewFirstVisits: -1 }, { autoApprove: 1 }]) {
      expect((await rules(bad)).status).toBe(400);
    }
    expect((await page("app.tk.localhost")).rules.checkInRadiusMeters).toBe(150);
  });

  it("APPR-01 counts last month's approved visits and how many were approved automatically", async () => {
    const { lastMonth } = await page();
    expect(lastMonth.month).toMatch(/^\d{4}-\d{2}$/);
    expect(lastMonth.automatic).toBeLessThanOrEqual(lastMonth.approved);
  });
});

describe("note templates (VISIT-07, PLAT-07)", () => {
  const host = "app.demo.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const send = (path: string, method: string, body: unknown, as = host) => call(app(), path, as, { method, body: JSON.stringify(body) });
  const list = async (as = host) => (await json<NoteTemplatesPage>(await call(app(), "/settings/note-templates", as))).templates;
  const error = async (res: Response) => (await json<{ error: { message: string } }>(res)).error.message;
  const narrative = { key: "narrative", label: "Narrative", kind: "long_text", required: true };

  it("VISIT-07 lists each agency's templates from its own settings file, in the services' order", async () => {
    expect((await list()).map((x) => [x.service, x.version])).toEqual([["fbs", 1]]);
    expect((await list("app.tk.localhost")).map((x) => x.service)).toEqual(["crisis", "fbs", "training"]);
  });

  it("VISIT-07 adds a service's first template, once", async () => {
    const made = await send("/settings/note-templates", "POST", { service: "crisis", name: "  Crisis note ", fields: [narrative] });
    expect(made.status).toBe(201);
    const crisis = (await json<NoteTemplatesPage>(made)).templates.find((x) => x.service === "crisis")!;
    expect(crisis).toMatchObject({ name: "Crisis note", version: 1, fields: [narrative] });
    const again = await send("/settings/note-templates", "POST", { service: "crisis", name: "Second", fields: [narrative] });
    expect(again.status).toBe(400);
    expect(await error(again)).toMatch(/already has a template/);
    expect((await send("/settings/note-templates", "POST", { service: "swimming", name: "X", fields: [narrative] })).status).toBe(400);
  });

  it("VISIT-07 saves a change as the next version, and refuses a save that changes nothing", async () => {
    const choice = { key: "mood", label: "Mood", kind: "choice", required: false, options: ["Calm", "Upset"] };
    const saved = await send("/settings/note-templates/crisis", "PUT", { name: "Crisis note", fields: [narrative, choice] });
    expect(saved.status).toBe(200);
    expect((await json<NoteTemplatesPage>(saved)).templates.find((x) => x.service === "crisis")).toMatchObject({ version: 2, fields: [narrative, choice] });
    // The same fields, with the keys in another order: still nothing changed.
    const same = await send("/settings/note-templates/crisis", "PUT", { name: "Crisis note", fields: [narrative, { required: false, options: ["Calm", "Upset"], kind: "choice", label: "Mood", key: "mood" }] });
    expect(same.status).toBe(400);
    expect(await error(same)).toBe("Nothing changed, so no new version was saved");
    expect((await send("/settings/note-templates/training", "PUT", { name: "Training", fields: [narrative] })).status).toBe(404);
  });

  it("VISIT-07 names the field to fix when the fields are bad", async () => {
    const put = (fields: unknown[]) => send("/settings/note-templates/crisis", "PUT", { name: "Crisis note", fields });
    expect(await error(await put([]))).toBe("Add at least one field");
    expect(await error(await put([narrative, { key: "mood", label: "Mood", kind: "choice", required: false, options: ["Calm"] }]))).toBe("Mood: a choice needs at least 2 options");
    expect(await error(await put([narrative, { ...narrative, key: "narrative_2" }]))).toBe('Two fields are called "Narrative"');
    expect(await error(await put([{ ...narrative, kind: "drawing" }]))).toBe("Field 1 (Narrative) needs a kind");
  });

  it("VISIT-07 keeps every version: the database refuses to change or remove one", async () => {
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    await expect(withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.note_templates set name = 'Changed' where version = 1`))).rejects.toThrow();
    await expect(withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`delete from app.note_templates where version = 1`))).rejects.toThrow();
    expect((await list()).find((x) => x.service === "crisis")!.version).toBe(2);
  });

  it("VISIT-07 does not show or change another agency's templates", async () => {
    expect((await list("app.tk.localhost")).find((x) => x.service === "crisis")!.name).not.toBe("Crisis note");
    const tkTraining = await send("/settings/note-templates/training", "PUT", { name: "Taken over", fields: [narrative] });
    expect(tkTraining.status).toBe(404);
  });
});

describe("audit log (PLAT-03)", () => {
  const host = "app.demo.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const get = (q: string, as = host) => call(app(), `/settings/audit${q}`, as);
  const log = async (q = "", as = host) => json<AuditLog>(await get(q, as));
  const reads = async (tenantId: string, action: "view" | "export") =>
    withTenant(t.app.db, { tenantId }, async (tx) => {
      const [r] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.audit_events where entity = 'audit_log' and action = ${action}`);
      return r!.n;
    });

  let tenantId: string;
  let staffId: string;
  let clientId: string;
  beforeAll(async () => {
    tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [rc] = await tx.execute<{ id: string }>(sql`insert into app.regional_centers (name) values ('Audit Regional Center (fictional)') returning id`);
      const [k] = await tx.execute<{ id: string }>(
        sql`insert into app.clients (first_name, last_name, dob, regional_center_id, services) values ('Zelda', 'Quorn', '2014-02-02', ${rc!.id}, array['fbs']) returning id`,
      );
      const [s] = await tx.execute<{ id: string }>(
        sql`insert into app.staff (name, email, roles, title) values ('Audit Tester', 'audit1@demo.example.test', array['bcba'], 'BCBA') returning id`,
      );
      clientId = k!.id;
      staffId = s!.id;
      await tx.execute(sql`insert into app.audit_events (at, actor_type, actor_id, action, entity, entity_id, client_id, detail) values
        (now() - interval '3 hours', 'staff', ${staffId}, 'sign_in', 'session', null, null, '{}'),
        (now() - interval '2 hours', 'staff', ${staffId}, 'view', 'client', ${clientId}, ${clientId}, '{}'),
        (now() - interval '1 hour', 'staff', ${staffId}, 'export', 'invoice', null, null, '{"list": "billing"}'),
        (now() - interval '20 days', 'platform', null, 'break_glass', 'session', null, null, '{"reason": "Billing export error"}')`);
    });
  });

  it("PLAT-03 lists entries newest first by view, person and client, with client initials only", async () => {
    const mine = await get(`?staff=${staffId}`);
    const text = await mine.clone().text();
    expect(text).not.toMatch(/Zelda|Quorn/);
    const body = await json<AuditLog>(mine);
    expect(body.items.map((e) => e.action)).toEqual(["export", "view", "sign_in"]);
    expect(body.counts).toMatchObject({ all: 3, view: 1, change: 0, export: 1, sign_in: 1, break_glass: 0 });
    expect(body.staff).toEqual({ id: staffId, name: "Audit Tester" });
    expect(body.people).toContainEqual({ id: staffId, name: "Audit Tester" });
    expect(body.items[1]).toMatchObject({ actor: { id: staffId, name: "Audit Tester" }, source: "staff", entity: "client", client: { id: clientId, initials: "Z.Q." } });

    // D-159: a column sorts both ways; an unknown sort is the newest first.
    const by = async (sort: string) => (await log(`?staff=${staffId}&sort=${sort}`)).items.map((e) => e.action);
    expect(await by("action")).toEqual(["export", "sign_in", "view"]);
    expect(await by("-action")).toEqual(["view", "sign_in", "export"]);
    expect(await by("secret")).toEqual(["export", "view", "sign_in"]);

    const exports = await log(`?staff=${staffId}&view=export`);
    expect(exports.items.map((e) => e.entity)).toEqual(["invoice"]);
    expect(exports.total).toBe(1);

    const one = await log(`?client=${clientId}`);
    expect(one.client).toEqual({ id: clientId, initials: "Z.Q." });
    expect(one.items.length).toBeGreaterThan(0);
    expect(one.items.every((e) => e.client?.id === clientId)).toBe(true);
  });

  it("PLAT-03 keeps break-glass access in view for 30 days, whatever the period", async () => {
    const week = await log("?days=7&view=break_glass");
    expect(week.items).toEqual([]);
    expect(week.breakGlass).toMatchObject({ days: 30, count: 1 });
    const month = await log("?days=30&view=break_glass");
    expect(month.items).toHaveLength(1);
    expect(month.items[0]).toMatchObject({ actor: null, source: "console", detail: { reason: "Billing export error" } });
  });

  it("PLAT-03 records reading the log once per person every 10 minutes, and every export", async () => {
    const tk = (await resolveTenant(t.app.db, "app.tk.localhost"))!.tenantId;
    const before = await reads(tk, "view");
    await log("", "app.tk.localhost");
    await log("?view=change&page=2", "app.tk.localhost");
    expect(await reads(tk, "view")).toBe(before + 1);
    const exported = await reads(tk, "export");
    await log("?export=csv", "app.tk.localhost");
    await log("?export=csv", "app.tk.localhost");
    expect(await reads(tk, "export")).toBe(exported + 2);
  });

  it("PLAT-03 does not show another agency's entries", async () => {
    const other = await log(`?staff=${staffId}&days=90`, "app.tk.localhost");
    expect(other.items).toEqual([]);
    expect(other.staff).toBeNull();
    expect(other.people.map((p) => p.id)).not.toContain(staffId);
    const client = await log(`?client=${clientId}&days=90`, "app.tk.localhost");
    expect(client.items).toEqual([]);
    expect(client.client).toBeNull();
    expect((await log("?days=90&view=break_glass", "app.tk.localhost")).breakGlass.count).toBe(0);
  });
});

let t: TestDatabase;
beforeAll(async () => {
  t = await createTestDatabase();
  const ownerUrl = t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner");
  await importTenants({
    ownerUrl,
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  // PLAT-07: these tests book visits days ahead, and a coming holiday from tenants/ would ask first on some days of the year.
  for (const { id } of await t.owner.db.execute<{ id: string }>(sql`select id from platform.tenants`)) {
    await withTenant(t.app.db, { tenantId: id }, (tx) => tx.execute(sql`delete from app.holidays where day > current_date`));
  }
});
afterAll(async () => { await t?.drop(); });

const call = (app: ReturnType<typeof createApp>, path: string, host: string, init?: RequestInit) =>
  app.request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });

const json = <T>(res: Response) => res.json() as Promise<T>;
const names = async (res: Response) => (await json<{ items: RegionalCenter[] }>(res)).items.map((r) => r.name);

describe("branding (TEN-03)", () => {
  it("paints each agency from its own host", async () => {
    const app = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: false });
    const tk = await json<Branding>(await call(app, "/branding", "app.tk.localhost:3000"));
    const demo = await json<Branding>(await call(app, "/branding", "app.demo.localhost"));
    expect(tk.displayName).toBe("T&K Innovators");
    expect(demo.displayName).toBe("Harbor Behavioral (Demo)");
    expect(tk.theme.tokens?.["--color-primary"]).not.toBe(demo.theme.tokens?.["--color-primary"]);
  });

  it("TEN-06 says a suspended agency is paused, with its name only, and an unknown host stays unknown", async () => {
    const app = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: false });
    const setStatus = (status: string) => t.owner.db.execute(sql`update platform.tenants set status = ${status} where slug = 'tk'`);
    await setStatus("suspended");
    try {
      const res = await call(app, "/branding", "app.tk.localhost:3000");
      expect(res.status).toBe(423);
      const body = await json<{ error: { code: string }; paused: Record<string, string> }>(res);
      expect(body.error.code).toBe("AGENCY_PAUSED");
      expect(body.paused).toEqual({ displayName: "T&K Innovators", defaultLanguage: expect.any(String) });
      // Nothing else answers for it.
      expect((await call(app, "/settings/regional-centers", "app.tk.localhost:3000")).status).toBe(404);
      await setStatus("closed");
      expect((await call(app, "/branding", "app.tk.localhost:3000")).status).toBe(404);
    } finally {
      await setStatus("active");
    }
    expect((await call(app, "/branding", "app.tk.localhost:3000")).status).toBe(200);
  });

  it("answers 404 for an unknown host", async () => {
    const app = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
    expect((await call(app, "/branding", "evil.example")).status).toBe(404);
    expect((await call(app, "/settings/regional-centers", "evil.example")).status).toBe(404);
  });

  it("ignores X-Forwarded-Host unless told to trust it", async () => {
    const app = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: false });
    const res = await call(app, "/branding", "evil.example", { headers: { "x-forwarded-host": "app.tk.localhost" } });
    expect(res.status).toBe(404);
  });
});

describe("tenant data", () => {
  it("requires sign-in unless dev mode is on", async () => {
    const app = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: false });
    expect((await call(app, "/settings/regional-centers", "app.tk.localhost")).status).toBe(401);
  });

  it("each agency sees and adds only its own Regional Centers", async () => {
    const app = createApp({ db: t.app.db, trustForwardedHost: true, devNoAuth: true });
    const added = await call(app, "/settings/regional-centers", "127.0.0.1", {
      method: "POST",
      headers: { "x-forwarded-host": "app.demo.localhost" },
      body: JSON.stringify({ name: "Seaside Regional Center (fictional)" }),
    });
    expect(added.status).toBe(201);
    const tk = await names(await call(app, "/settings/regional-centers", "app.tk.localhost"));
    const demo = await names(await call(app, "/settings/regional-centers", "app.demo.localhost"));
    expect(tk).toContain("Central Valley Regional Center");
    expect(tk).not.toContain("Seaside Regional Center (fictional)");
    expect(demo).toContain("Seaside Regional Center (fictional)");
    expect(demo).not.toContain("Central Valley Regional Center");
  });

  it("rejects a bad name", async () => {
    const app = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
    const res = await call(app, "/settings/regional-centers", "app.tk.localhost", {
      method: "POST",
      body: JSON.stringify({ name: "x" }),
    });
    expect(res.status).toBe(400);
  });

  it("PLAT-07 edits a Regional Center and keeps names unique per agency", async () => {
    const app = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
    const host = "app.tk.localhost";
    const list = await json<{ items: RegionalCenter[] }>(await call(app, "/settings/regional-centers", host));
    const kern = list.items.find((r) => r.name === "Kern Regional Center");
    expect(kern).toBeDefined();
    const path = `/settings/regional-centers/${kern?.id}`;

    const edited = await call(app, path, host, {
      method: "PATCH",
      body: JSON.stringify({ ebillingNotes: "Upload by the 5th", active: false }),
    });
    expect(edited.status).toBe(200);
    const read = await json<RegionalCenter>(await call(app, path, host));
    expect(read.ebillingNotes).toBe("Upload by the 5th");
    expect(read.active).toBe(false);
    expect(read.name).toBe("Kern Regional Center");

    const clash = await call(app, path, host, {
      method: "PATCH",
      body: JSON.stringify({ name: "Central Valley Regional Center" }),
    });
    expect(clash.status).toBe(400);
  });

  it("PLAT-07 does not show or edit another agency's Regional Center", async () => {
    const app = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
    const tk = await json<{ items: RegionalCenter[] }>(await call(app, "/settings/regional-centers", "app.tk.localhost"));
    const path = `/settings/regional-centers/${tk.items[0]?.id}`;
    expect((await call(app, path, "app.demo.localhost")).status).toBe(404);
    const edit = await call(app, path, "app.demo.localhost", { method: "PATCH", body: JSON.stringify({ name: "Taken over" }) });
    expect(edit.status).toBe(404);
    expect((await call(app, "/settings/regional-centers/not-a-uuid", "app.tk.localhost")).status).toBe(404);
  });
});

describe("vendored services and rates (PLAT-07)", () => {
  const host = "app.demo.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const centers = async () =>
    (await json<{ items: RegionalCenterSummary[] }>(await call(app(), "/settings/regional-centers", host))).items;
  const centerNamed = async (name: string) => (await centers()).find((c) => c.name === name)!;
  const detail = async (id: string) => json<RegionalCenterDetail>(await call(app(), `/settings/regional-centers/${id}`, host));

  it("PLAT-07 imports counties, services and the worksheet check from the settings files", async () => {
    const bay = await centerNamed("Bayside Regional Center (fictional)");
    expect(bay.counties).toEqual(["Fresno", "Kings", "Madera", "Tulare"]);
    expect(bay.serviceCount).toBe(3);
    // VISIT-07: the kinds its services need a note template for.
    expect(bay.serviceKinds.length).toBeGreaterThan(0);
    expect(bay.layoutCheckedOn).toBe("2026-11-18");
    expect((await centerNamed("Eastside Regional Center (fictional)")).invoiceMethod).toBe("paper");
  });

  it("PLAT-07 shows the rate in effect today and the next rate, keeping past rates", async () => {
    const bay = await centerNamed("Bayside Regional Center (fictional)");
    const fbs = (await detail(bay.id)).services.find((s) => s.name === "Focus Based Services")!;
    const today = new Date().toISOString().slice(0, 10);
    const started = fbs.rates.filter((r) => r.effectiveFrom <= today);
    expect(fbs.currentRate?.effectiveFrom).toBe(started[0]?.effectiveFrom);
    expect(fbs.rates.map((r) => r.effectiveFrom)).toEqual(["2027-07-01", "2026-07-01", "2025-07-01"]);
    expect(fbs.subCode).toBe("01");
    if (today < "2027-07-01") expect(fbs.nextRate?.rateCents).toBe(9910);
  });

  it("PLAT-07 adds a vendored service with its first rate", async () => {
    const east = await centerNamed("Eastside Regional Center (fictional)");
    const res = await call(app(), `/settings/regional-centers/${east.id}/services`, host, {
      method: "POST",
      body: JSON.stringify({
        name: "Crisis behavior consultation",
        kind: "crisis",
        vendorNumber: "PX4021",
        serviceCode: "620",
        unit: "15min",
        rateCents: 2900,
        effectiveFrom: "2026-07-01",
      }),
    });
    expect(res.status).toBe(201);
    const crisis = (await json<RegionalCenterDetail>(res)).services.find((s) => s.vendorNumber === "PX4021");
    expect(crisis?.currentRate?.rateCents).toBe(2900);
    expect(crisis?.subCode).toBeNull();
    expect(crisis?.kind).toBe("crisis");
    expect((await centerNamed("Eastside Regional Center (fictional)")).serviceCount).toBe(2);
  });

  it("PLAT-07 D-147 lists every service at every center with who pays for it, and only this agency's", async () => {
    const list = async (at: string) => (await json<VendorServiceList>(await call(app(), "/settings/vendor-services", at))).items;
    const all = await list(host);
    const each = await Promise.all((await centers()).map((c) => detail(c.id)));
    // The same services, codes and rates as each center's own page.
    expect(new Map(all.map(({ center, ...s }) => [s.id, { ...s, at: center.name }]))).toEqual(new Map(each.flatMap((c) => c.services.map((s) => [s.id, { ...s, at: c.name }]))));
    expect(new Set(all.map((s) => s.center.id)).size).toBeGreaterThan(1);
    const theirs = new Set((await list("app.tk.localhost")).map((s) => s.id));
    expect(all.some((s) => theirs.has(s.id))).toBe(false);
  });

  it("PLAT-07 rejects a service with a bad unit or date, or a code already on that vendor number", async () => {
    const east = await centerNamed("Eastside Regional Center (fictional)");
    const post = (body: object) =>
      call(app(), `/settings/regional-centers/${east.id}/services`, host, { method: "POST", body: JSON.stringify(body) });
    const good = { name: "FBS", kind: "fbs", vendorNumber: "PX4020", serviceCode: "615", subCode: "01", unit: "hour", rateCents: 100, effectiveFrom: "2026-07-01" };
    expect((await post({ ...good, unit: "week" })).status).toBe(400);
    expect((await post({ ...good, kind: undefined })).status).toBe(400);
    expect((await post({ ...good, kind: "swimming" })).status).toBe(400);
    expect((await post({ ...good, effectiveFrom: "2026-02-30" })).status).toBe(400);
    expect((await post({ ...good, rateCents: 0 })).status).toBe(400);
    const dup = await post(good);
    expect(dup.status).toBe(400);
    expect((await json<{ error: { code: string } }>(dup)).error.code).toBe("DUPLICATE");
  });

  it("PLAT-07 removes a rate no month was invoiced at, started or not", async () => {
    const bay = await centerNamed("Bayside Regional Center (fictional)");
    const svc = (await detail(bay.id)).services.find((s) => s.name === "Parent and caregiver training")!;
    const added = await call(app(), `/settings/vendor-services/${svc.id}/rates`, host, {
      method: "POST",
      body: JSON.stringify({ rateCents: 9000, effectiveFrom: "2099-01-01" }),
    });
    expect(added.status).toBe(201);
    const future = (await json<RegionalCenterDetail>(added)).services.find((s) => s.id === svc.id)!.nextRate!;
    expect(future.rateCents).toBe(9000);

    const removeFuture = await call(app(), `/settings/vendor-services/${svc.id}/rates/${future.id}`, host, { method: "DELETE" });
    expect(removeFuture.status).toBe(200);
    // Same start date twice: says what to do, not "already exists".
    const again = await call(app(), `/settings/vendor-services/${svc.id}/rates`, host, {
      method: "POST",
      body: JSON.stringify({ rateCents: 9100, effectiveFrom: svc.currentRate!.effectiveFrom }),
    });
    expect(again.status).toBe(400);
    expect((await json<{ error: { message: string } }>(again)).error.message).toMatch(/already has a rate that starts on that date/);
    // A started rate nothing was invoiced at is a typing mistake that can still be fixed.
    expect(svc.currentRate!.invoiced).toBe(false);
    const removeStarted = await call(app(), `/settings/vendor-services/${svc.id}/rates/${svc.currentRate!.id}`, host, {
      method: "DELETE",
    });
    expect(removeStarted.status).toBe(200);
    expect((await json<RegionalCenterDetail>(removeStarted)).services.find((s) => s.id === svc.id)!.rates).toEqual([]);
    // Put it back as it was, for the billing tests.
    const back = await call(app(), `/settings/vendor-services/${svc.id}/rates`, host, {
      method: "POST",
      body: JSON.stringify({ rateCents: svc.currentRate!.rateCents, effectiveFrom: svc.currentRate!.effectiveFrom }),
    });
    expect(back.status).toBe(201);
  });

  it("PLAT-07 does not add services or rates to another agency's records", async () => {
    const bay = await centerNamed("Bayside Regional Center (fictional)");
    const svc = (await detail(bay.id)).services[0]!;
    const asTk = (path: string, body: object) =>
      call(app(), path, "app.tk.localhost", { method: "POST", body: JSON.stringify(body) });
    const service = { name: "Taken over", kind: "fbs", vendorNumber: "X1", serviceCode: "1", unit: "hour", rateCents: 100, effectiveFrom: "2026-07-01" };
    expect((await asTk(`/settings/regional-centers/${bay.id}/services`, service)).status).toBe(404);
    expect((await asTk(`/settings/vendor-services/${svc.id}/rates`, { rateCents: 1, effectiveFrom: "2030-01-01" })).status).toBe(404);
  });
});


describe("clients and authorizations (CLIENT-01, AUTH-01)", () => {
  const host = "app.demo.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const send = (path: string, method: string, body: object, as = host) => call(app(), path, as, { method, body: JSON.stringify(body) });
  const centers = async () =>
    (await json<{ items: RegionalCenterSummary[] }>(await call(app(), "/settings/regional-centers", host))).items;
  const list = async (query = "", as = host) => json<ClientList>(await call(app(), `/clients${query}`, as));
  // The demo agency's zone; withTenant runs each request in it.
  const agencyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const inDays = (n: number) => {
    const d = new Date(`${agencyToday()}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };

  let bay: RegionalCenterSummary;
  let other: RegionalCenterSummary;
  beforeAll(async () => {
    const all = await centers();
    bay = all.find((c) => c.name === "Bayside Regional Center (fictional)")!;
    other = all.find((c) => c.name === "Foothill Regional Center (fictional)")!;
  });

  const addClient = async (extra: object = {}) => {
    const res = await send("/clients", "POST", {
      firstName: "Testa",
      lastName: "Example",
      dob: "2015-03-14",
      regionalCenterId: bay.id,
      services: ["fbs"],
      ...extra,
    });
    expect(res.status).toBe(201);
    return json<ClientDetail>(res);
  };
  const bayService = async () => (await json<RegionalCenterDetail>(await call(app(), `/settings/regional-centers/${bay.id}`, host))).services[0]!;

  it("CLIENT-01 adds a client and finds them by name or UCI", async () => {
    const added = await addClient({ firstName: "Marisol", lastName: "Fixture", uci: "7000001" });
    expect(added.status).toBe("active");
    expect(added.regionalCenter.id).toBe(bay.id);
    const search = async (q: string) => json<ClientList>(await send("/clients/search", "POST", { q }));
    expect((await search("marisol")).items.map((c) => c.id)).toContain(added.id);
    expect((await search("7000001")).items.map((c) => c.id)).toEqual([added.id]);
    expect((await search("%")).items).toEqual([]);
    // A name never travels in a URL (no PHI in URLs).
    expect((await call(app(), "/clients?q=marisol", host)).status).toBe(400);
    expect((await list(`?rc=${other.id}`)).items.map((c) => c.id)).not.toContain(added.id);
  });

  it("CLIENT-01 rejects a bad UCI, a missing birth date and a duplicate UCI", async () => {
    const base = { firstName: "A", lastName: "B", dob: "2015-01-01", regionalCenterId: bay.id, services: ["crisis"] };
    expect((await send("/clients", "POST", { ...base, uci: "12" })).status).toBe(400);
    expect((await send("/clients", "POST", { ...base, dob: undefined })).status).toBe(400);
    await addClient({ uci: "7000002" });
    const dup = await send("/clients", "POST", { ...base, uci: "7000002" });
    expect(dup.status).toBe(400);
    expect((await json<{ error: { code: string } }>(dup)).error.code).toBe("DUPLICATE");
  });

  it("AUTH-01 AUTH-03 adds an authorization and lists the one that ends next", async () => {
    const client = await addClient();
    const svc = await bayService();
    const res = await send(`/clients/${client.id}/authorizations`, "POST", {
      vendorServiceId: svc.id,
      number: "55500011",
      startDate: inDays(-10),
      endDate: inDays(20),
      unitsAuthorized: 40,
    });
    expect(res.status).toBe(201);
    const detail = await json<ClientDetail>(res);
    expect(detail.authorizations).toHaveLength(1);
    expect(detail.authorizations[0]!.unitsUsed).toBe(0);
    const ending = await list("?attention=ending&sort=ending");
    expect(ending.items.find((c) => c.id === client.id)?.nextAuthorization?.endDate).toBe(inDays(20));
    // CLIENT-01: the kind of service travels with it, so the list can show its short name ("Crisis", "FBS").
    const kind = ending.items.find((c) => c.id === client.id)?.nextAuthorization?.serviceKind;
    expect(kind === null || ["crisis", "fbs", "consulting", "training"].includes(kind!)).toBe(true);
    expect(ending.attention.ending).toBe(ending.total);
    const dates = ending.items.map((c) => c.nextAuthorization!.endDate);
    expect(dates).toEqual([...dates].sort());
  });

  it("CLIENT-01 lists clients with no open authorization, and pages the list", async () => {
    const client = await addClient({ firstName: "Unpaged" });
    const missing = await list("?attention=unauthorized");
    expect(missing.items.map((c) => c.id)).toContain(client.id);
    expect(missing.items.every((c) => c.nextAuthorization === null)).toBe(true);
    const all = await list();
    expect(all.pageSize).toBe(10);
    expect(all.total).toBe(all.counts.active);
    // D-159: a page past the end is the last one.
    const end = await list("?page=99");
    expect(end.page).toBe(Math.max(1, Math.ceil(all.total / 10)));
    expect(end.items.length).toBeGreaterThan(0);
  });

  it("AUTH-02 refuses a service from another Regional Center", async () => {
    const client = await addClient();
    const foreign = (await json<RegionalCenterDetail>(await call(app(), `/settings/regional-centers/${other.id}`, host))).services[0]!;
    const res = await send(`/clients/${client.id}/authorizations`, "POST", {
      vendorServiceId: foreign.id,
      number: "1",
      startDate: inDays(0),
      endDate: inDays(90),
      unitsAuthorized: 10,
    });
    expect(res.status).toBe(400);
  });

  it("AUTH-02 refuses an end date before the start date", async () => {
    const client = await addClient();
    const svc = await bayService();
    const res = await send(`/clients/${client.id}/authorizations`, "POST", {
      vendorServiceId: svc.id,
      number: "2",
      startDate: inDays(10),
      endDate: inDays(0),
      unitsAuthorized: 10,
    });
    expect(res.status).toBe(400);
  });

  it("AUTH-06 records a renewal request once, on the agency's day", async () => {
    const client = await addClient();
    const svc = await bayService();
    const added = await json<ClientDetail>(
      await send(`/clients/${client.id}/authorizations`, "POST", { vendorServiceId: svc.id, number: "3", startDate: inDays(-5), endDate: inDays(5), unitsAuthorized: 8 }),
    );
    const authId = added.authorizations[0]!.id;
    const asked = await send(`/clients/${client.id}/authorizations/${authId}/renewal`, "POST", {});
    expect(asked.status).toBe(200);
    const after = (await json<ClientDetail>(asked)).authorizations[0]!;
    expect(after.status).toBe("renewal_requested");
    expect(after.renewalRequestedOn).toBe(agencyToday());
    expect((await send(`/clients/${client.id}/authorizations/${authId}/renewal`, "POST", {})).status).toBe(404);
  });

  it("CLIENT-06 discharge ends open authorizations and is dated in the agency's time zone", async () => {
    const client = await addClient();
    const svc = await bayService();
    await send(`/clients/${client.id}/authorizations`, "POST", { vendorServiceId: svc.id, number: "4", startDate: inDays(-5), endDate: inDays(60), unitsAuthorized: 8 });
    const res = await send(`/clients/${client.id}`, "PATCH", { status: "discharged" });
    expect(res.status).toBe(200);
    const done = await json<ClientDetail>(res);
    expect(done.dischargedAt).toBe(agencyToday());
    expect(done.authorizations.every((a) => a.status === "ended")).toBe(true);
    expect((await list("?status=discharged")).items.map((c) => c.id)).toContain(client.id);
    const back = await json<ClientDetail>(await send(`/clients/${client.id}`, "PATCH", { status: "active" }));
    expect(back.dischargedAt).toBeNull();
  });

  it("PLAT-07 keeps a Regional Center active while a client has an open authorization, and lists its Service Coordinators", async () => {
    const client = await addClient({ coordinatorName: "Rosa Fixture", coordinatorEmail: "rosa@bay.example.org" });
    const svc = await bayService();
    await send(`/clients/${client.id}/authorizations`, "POST", { vendorServiceId: svc.id, number: "77700001", startDate: inDays(-5), endDate: inDays(60), unitsAuthorized: 8 });

    const detail = await json<CenterPage>(await call(app(), `/centers/${bay.id}`, host));
    expect(detail.clientsWithOpenAuthorizations).toBeGreaterThan(0);
    expect(detail.coordinators.find((c) => c.name === "Rosa Fixture")).toMatchObject({ email: "rosa@bay.example.org", clients: 1 });
    expect(detail.months[0]).toMatchObject({ month: agencyToday().slice(0, 7), center: { id: bay.id } });

    const refused = await send(`/settings/regional-centers/${bay.id}`, "PATCH", { active: false });
    expect(refused.status).toBe(400);
    expect((await json<{ error: { message: string } }>(refused)).error.message).toMatch(/open authorization/);
    expect((await json<RegionalCenterDetail>(await call(app(), `/settings/regional-centers/${bay.id}`, host))).active).toBe(true);
  });

  it("CLIENT-01 does not show, change or add to another agency's client", async () => {
    const client = await addClient();
    const tk = "app.tk.localhost";
    expect((await call(app(), `/clients/${client.id}`, tk)).status).toBe(404);
    expect((await send(`/clients/${client.id}`, "PATCH", { firstName: "Taken" }, tk)).status).toBe(404);
    const svc = await bayService();
    const auth = { vendorServiceId: svc.id, number: "5", startDate: inDays(0), endDate: inDays(30), unitsAuthorized: 1 };
    expect((await send(`/clients/${client.id}/authorizations`, "POST", auth, tk)).status).toBe(404);
    expect((await list("", tk)).items.map((c) => c.id)).not.toContain(client.id);
  });

  it("PLAT-05 the search index lists this agency's clients and staff, and audits the read", async () => {
    const client = await addClient({ firstName: "Paloma", lastName: "Searchable", uci: "7000077" });
    const index = await json<SearchIndex>(await call(app(), "/search-index", host));
    expect(index.clients.find((c) => c.id === client.id)).toMatchObject({ firstName: "Paloma", uci: "7000077", status: "active" });
    expect(index.staff).toBeInstanceOf(Array);
    const other = await json<SearchIndex>(await call(app(), "/search-index", "app.tk.localhost"));
    expect(other.clients.map((c) => c.id)).not.toContain(client.id);
    const tenant = (await resolveTenant(t.app.db, host))!;
    const audited = await withTenant(t.app.db, { tenantId: tenant.tenantId }, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from app.audit_events where entity = 'client' and detail->>'list' = 'search'`),
    );
    expect(audited[0]!.n).toBe(1);
  });
});

describe("staff and credentials (STAFF-01, STAFF-02, STAFF-03)", () => {
  const host = "app.demo.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const send = (path: string, method: string, body: object, as = host) => call(app(), path, as, { method, body: JSON.stringify(body) });
  const get = async <T>(path: string, as = host) => json<T>(await call(app(), path, as));
  const agencyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const inDays = (n: number) => {
    const d = new Date(`${agencyToday()}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  let n = 0;
  const addPerson = async (extra: object = {}) => {
    n += 1;
    const res = await send("/staff", "POST", { name: `Test Person ${n}`, email: `test${n}@demo.example.test`, roles: ["consultant"], title: "Behavior consultant", ...extra });
    expect(res.status).toBe(201);
    return json<StaffDetail>(res);
  };
  const typeNamed = async (name: string) => (await get<{ items: CredentialType[] }>("/credential-types")).items.find((ct) => ct.name === name)!;

  it("STAFF-02 imports each agency's credential types from its settings file", async () => {
    const demo = (await get<{ items: CredentialType[] }>("/credential-types")).items.map((t) => t.name);
    const tk = (await get<{ items: CredentialType[] }>("/credential-types", "app.tk.localhost")).items.map((t) => t.name);
    expect(demo).toContain("CPI training");
    expect(tk).toContain("Safety-Care");
    expect(demo).not.toContain("Safety-Care");
    expect((await typeNamed("Live Scan")).expires).toBe(false);
  });

  it("STAFF-01 adds a staff member, with required credentials shown as missing", async () => {
    const person = await addPerson();
    expect(person.active).toBe(true);
    expect(person.required.map((r) => r.type.name).sort()).toEqual(["CPI training", "CPR", "Driver's license", "Live Scan"]);
    expect(person.required.every((r) => r.state === "missing")).toBe(true);
    expect(person.credentials.state).toBe("missing");
  });

  it("STAFF-01 rejects a bad email, no roles, and a second account with the same email", async () => {
    const base = { name: "Some One", email: "some.one@demo.example.test", roles: ["bcba"], title: "BCBA" };
    expect((await send("/staff", "POST", { ...base, email: "nope" })).status).toBe(400);
    expect((await send("/staff", "POST", { ...base, roles: [] })).status).toBe(400);
    expect((await send("/staff", "POST", base)).status).toBe(201);
    const dup = await send("/staff", "POST", { ...base, email: "Some.One@demo.example.test" });
    expect((await json<{ error: { code: string } }>(dup)).error.code).toBe("DUPLICATE");
  });

  it("STAFF-01 stores languages as codes and rejects a language not on the shared list", async () => {
    const person = await addPerson();
    expect(person.languages).toEqual(["en"]);
    const res = await send(`/staff/${person.id}`, "PATCH", { languages: ["es", "hmn", "es"] });
    expect(res.status).toBe(200);
    expect((await json<StaffDetail>(res)).languages).toEqual(["es", "hmn"]);
    expect((await send(`/staff/${person.id}`, "PATCH", { languages: ["Spanish"] })).status).toBe(400);
    expect((await send(`/staff/${person.id}`, "PATCH", { languages: [] })).status).toBe(400);
  });

  it("STAFF-02 STAFF-03 tracks expiry: current, expiring in 30 days, expired, and renewal keeps the old card", async () => {
    const person = await addPerson();
    const cpr = await typeNamed("CPR");
    const add = (body: object) => send(`/staff/${person.id}/credentials`, "POST", { credentialTypeId: cpr.id, ...body });
    expect((await add({ issuedOn: inDays(-700) })).status).toBe(400); // CPR expires, so it needs a date
    const expired = await json<StaffDetail>(await add({ issuedOn: inDays(-700), expiresOn: inDays(-3) }));
    expect(expired.required.find((r) => r.type.id === cpr.id)?.state).toBe("expired");
    expect(expired.required.find((r) => r.type.id === cpr.id)?.credential?.daysLeft).toBe(-3);
    const soon = await json<StaffDetail>(await add({ issuedOn: inDays(-300), expiresOn: inDays(10) }));
    expect(soon.required.find((r) => r.type.id === cpr.id)?.state).toBe("expiring");
    const renewed = await json<StaffDetail>(await add({ number: "CPR-2", issuedOn: inDays(0), expiresOn: inDays(730) }));
    expect(renewed.required.find((r) => r.type.id === cpr.id)?.state).toBe("current");
    expect(renewed.history.filter((h) => h.type.id === cpr.id)).toHaveLength(3);
    expect(renewed.history.filter((h) => h.type.id === cpr.id && h.latest)).toHaveLength(1);
  });

  it("STAFF-04 warns before giving a client to someone whose required credential has expired, and goes ahead once acknowledged", async () => {
    const person = await addPerson();
    const cpr = await typeNamed("CPR");
    await send(`/staff/${person.id}/credentials`, "POST", { credentialTypeId: cpr.id, issuedOn: inDays(-700), expiresOn: inDays(-3) });
    const client = (await get<ClientList>("/clients?page=1")).items.find((c) => c.status === "active")!;
    const add = (extra: object = {}) => send(`/clients/${client.id}/team`, "POST", { staffId: person.id, role: "consultant", note: "", ...extra });
    const warned = await add();
    expect(warned.status).toBe(409);
    expect((await json<{ error: { code: string; message: string } }>(warned)).error).toEqual({
      code: "NEEDS_OK",
      message: expect.stringMatching(new RegExp(`^${person.name}'s CPR expired on [A-Z][a-z]{2} \\d{1,2}, \\d{4}\\.$`)),
    });
    expect((await add({ acknowledge: true })).status).toBe(201);
  });

  it("STAFF-03 lists people by credential attention and counts them for the sidebar", async () => {
    const person = await addPerson();
    const lapsed = await get<StaffList>("/staff?page=1&attention=lapsed");
    expect(lapsed.items.map((s) => s.id)).toContain(person.id);
    expect(lapsed.items.every((s) => s.credentials.state === "expired" || s.credentials.state === "missing")).toBe(true);
    const counts = await get<NavCounts>("/me/nav-counts");
    expect(counts.expiringCredentials).toBe(lapsed.items.length + (await get<StaffList>("/staff?page=1&attention=expiring")).items.length);
  });

  it("NAV-06 NAV-07 TASK-04 MSG-03 gives each person only their roles' badges, and their shift's end while on call", async () => {
    const consultant = await addPerson({ roles: ["consultant"] });
    const biller = await addPerson({ roles: ["billing"] });
    const countsFor = async (id: string) => json<NavCounts>(await call(app(), "/me/nav-counts", host, { headers: { "x-tendline-dev-staff": id } }));
    expect(await countsFor(consultant.id)).toEqual({ notices: 0, news: 0, tasks: 0, staffMessages: 0 });
    expect(Object.keys(await countsFor(biller.id)).sort()).toEqual(["billingHolds", "news", "notices", "staffMessages", "tasks"]);
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.on_call_shifts (tenant_id, staff_id, starts_at, ends_at) values (${tenantId}, ${consultant.id}, now() - interval '1 hour', now() + interval '3 hours')`),
    );
    expect((await countsFor(consultant.id)).onCallUntil).toEqual({ day: expect.any(String), time: expect.stringMatching(/^[0-2][0-9]:[0-5][0-9]$/) });
    expect((await countsFor(biller.id)).onCallUntil).toBeUndefined();
    // Run on a Sunday evening, the shift reaches into next week, where the roster tests expect only their own shifts.
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`delete from app.on_call_shifts where staff_id = ${consultant.id}`));
  });

  it("NAV-05 NAV-08 NAV-09 NAV-14 keeps each person's sidebar choice and pins to themself, at most 5, in their scope, as initials", async () => {
    const owner = await addPerson({ roles: ["owner"] });
    const other = await addPerson({ roles: ["owner"] });
    const outsider = await addPerson({ roles: ["consultant"] });
    const as = (id: string, path: string, method = "GET", body?: unknown) =>
      call(app(), path, host, { method, headers: { "x-tendline-dev-staff": id }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

    expect(await json(await as(owner.id, "/me/preferences"))).toEqual({ sidebarCollapsed: null, showPinned: true, language: null, titleForm: "neutral" });
    expect(await json(await as(owner.id, "/me/preferences", "PATCH", { sidebarCollapsed: true }))).toEqual({ sidebarCollapsed: true, showPinned: true, language: null, titleForm: "neutral" });
    expect((await as(owner.id, "/me/preferences", "PATCH", { sidebarCollapsed: "yes" })).status).toBe(400);
    expect(await json(await as(other.id, "/me/preferences"))).toEqual({ sidebarCollapsed: null, showPinned: true, language: null, titleForm: "neutral" });
    // STAFF-01: the person's own Spanish title form, kept on their staff record and only theirs.
    expect(await json(await as(owner.id, "/me/preferences", "PATCH", { titleForm: "feminine" }))).toMatchObject({ sidebarCollapsed: true, titleForm: "feminine" });
    expect((await as(owner.id, "/me/preferences", "PATCH", { titleForm: "female" })).status).toBe(400);
    expect((await get<StaffDetail>(`/staff/${owner.id}`)).titleForm).toBe("feminine");
    expect((await json<{ titleForm: string }>(await as(other.id, "/me/preferences"))).titleForm).toBe("neutral");
    // PLAT-01 STAFF-01: the Role and team dialog sends the roles with the job title. The only Owner can change their title; never their own roles.
    expect((await as(owner.id, `/staff/${owner.id}`, "PATCH", { title: "Dueña y directora clínica", roles: ["owner"] })).status).toBe(200);
    expect((await get<StaffDetail>(`/staff/${owner.id}`)).title).toBe("Dueña y directora clínica");
    expect((await as(owner.id, `/staff/${owner.id}`, "PATCH", { title: "Dueña", roles: ["owner", "billing"] })).status).toBe(400);
    // EXP-01: the usual commute is set on the record, as the form sends it.
    expect((await as(owner.id, `/staff/${other.id}`, "PATCH", { commuteMiles: "12" })).status).toBe(200);
    expect((await get<StaffDetail>(`/staff/${other.id}`)).commuteMiles).toBe(12);
    expect((await as(owner.id, `/staff/${other.id}`, "PATCH", { commuteMiles: "300" })).status).toBe(400);

    const center = (await get<{ items: { id: string }[] }>("/settings/regional-centers")).items[0]!;
    const ids: string[] = [];
    for (const n of ["Uno", "Dos", "Tres", "Cuatro", "Cinco", "Seis"]) {
      const made = await send("/clients", "POST", { firstName: n, lastName: "Pinfixture", dob: "2016-02-02", regionalCenterId: center.id, services: ["fbs"] });
      ids.push((await json<ClientDetail>(made)).id);
    }
    for (const id of ids.slice(0, 5)) expect((await as(owner.id, `/me/pins/${id}`, "PUT")).status).toBe(200);
    const full = await as(owner.id, `/me/pins/${ids[5]}`, "PUT");
    expect(full.status).toBe(400);
    expect((await json<{ error: { code: string } }>(full)).error.code).toBe("PIN_LIMIT");
    const pins = await json<{ clientId: string; initials: string; services: string[] }[]>(await as(owner.id, "/me/pins"));
    expect(pins.map((p) => p.clientId)).toEqual(ids.slice(0, 5));
    // NAV-14: a pin carries initials and services, and no name.
    expect(Object.keys(pins[0]!).sort()).toEqual(["clientId", "initials", "services"]);
    expect(pins[0]!.initials).toBe("UP");
    expect(JSON.stringify(pins)).not.toMatch(/Pinfixture|Uno/);
    expect(await json(await as(other.id, "/me/pins"))).toEqual([]);
    // NAV-09: someone who can't see the client can't pin it, and nor can another agency.
    expect((await as(outsider.id, `/me/pins/${ids[0]}`, "PUT")).status).toBe(404);
    const tkOwner = await json<StaffDetail>(
      await send("/staff", "POST", { name: "Pin Outsider", email: "pins@tk.example.test", roles: ["owner"], title: "Owner" }, "app.tk.localhost"),
    );
    const fromTk = await call(app(), `/me/pins/${ids[0]}`, "app.tk.localhost", { method: "PUT", headers: { "x-tendline-dev-staff": tkOwner.id } });
    expect(fromTk.status).toBe(404);
    expect((await json<unknown[]>(await as(owner.id, `/me/pins/${ids[0]}`, "DELETE"))).length).toBe(4);
  });

  it("flow 10: deactivating someone leaves their clients and reports unassigned", async () => {
    const bcba = await addPerson({ roles: ["bcba"], title: "BCBA" });
    const report = await addPerson({ supervisorId: bcba.id });
    const center = (await get<{ items: { id: string; name: string }[] }>("/settings/regional-centers")).items[0]!;
    const client = await json<ClientDetail>(
      await send("/clients", "POST", { firstName: "Ana", lastName: "Fixture", dob: "2015-01-01", regionalCenterId: center.id, services: ["fbs"], bcbaId: bcba.id }),
    );
    expect(client.bcba?.id).toBe(bcba.id);
    const off = await send(`/staff/${bcba.id}`, "PATCH", { active: false });
    expect(off.status).toBe(200);
    expect((await json<StaffDetail>(off)).active).toBe(false);
    expect((await get<ClientDetail>(`/clients/${client.id}`)).bcba).toBeNull();
    expect((await get<StaffDetail>(`/staff/${report.id}`)).supervisor).toBeNull();
    expect((await get<StaffList>("/staff?status=inactive&page=1")).items.map((s) => s.id)).toContain(bcba.id);
  });

  it("PLAT-01 keeps at least one active Owner", async () => {
    const first = await addPerson({ roles: ["owner"] });
    const error = async (res: Response) => (await json<{ error: { message: string } }>(res)).error.message;
    const others = (await get<StaffList>("/staff")).items.filter((p) => p.id !== first.id && p.roles.includes("owner"));
    for (const p of others) expect((await send(`/staff/${p.id}`, "PATCH", { roles: ["operations"] })).status).toBe(200);
    const last = await send(`/staff/${first.id}`, "PATCH", { roles: ["bcba"] });
    expect(last.status).toBe(400);
    expect(await error(last)).toBe("The agency needs at least one active Owner. Give someone else the Owner role first");
    expect((await send(`/staff/${first.id}`, "PATCH", { active: false })).status).toBe(400);
    expect((await get<StaffDetail>(`/staff/${first.id}`)).roles).toEqual(["owner"]);
    const second = await addPerson({ roles: ["owner"] });
    expect((await send(`/staff/${first.id}`, "PATCH", { roles: ["bcba"] })).status).toBe(200);
    expect((await send(`/staff/${second.id}`, "PATCH", { roles: ["owner", "bcba"] })).status).toBe(200);
  });

  it("PLAT-01 lets Operations manage every role but Owner", async () => {
    const ops = await addPerson({ roles: ["operations"] });
    const owner = await addPerson({ roles: ["owner"] });
    const person = await addPerson({ roles: ["consultant"] });
    const asOps = (path: string, method: string, body: object) =>
      call(app(), path, host, { method, body: JSON.stringify(body), headers: { "x-tendline-dev-staff": ops.id } });
    expect((await asOps(`/staff/${person.id}`, "PATCH", { roles: ["consultant", "bcba"] })).status).toBe(200);
    expect((await asOps(`/staff/${person.id}`, "PATCH", { roles: ["owner"] })).status).toBe(400);
    expect((await asOps(`/staff/${owner.id}`, "PATCH", { roles: ["operations"] })).status).toBe(400);
    expect((await asOps(`/staff/${owner.id}`, "PATCH", { active: false })).status).toBe(400);
    expect((await asOps(`/staff/${owner.id}`, "PATCH", { phone: "555-0100" })).status).toBe(200);
    expect((await asOps("/staff", "POST", { name: "New Owner", email: "new.owner@demo.example.test", title: "Owner", roles: ["owner"] })).status).toBe(400);
  });

  it("STAFF-01 does not show or change another agency's staff", async () => {
    const person = await addPerson();
    const tk = "app.tk.localhost";
    expect((await call(app(), `/staff/${person.id}`, tk)).status).toBe(404);
    expect((await send(`/staff/${person.id}`, "PATCH", { name: "Taken" }, tk)).status).toBe(404);
    const cpr = await typeNamed("CPR");
    expect((await send(`/staff/${person.id}/credentials`, "POST", { credentialTypeId: cpr.id, expiresOn: inDays(5) }, tk)).status).toBe(404);
    expect((await get<StaffList>("/staff?page=1", tk)).items.map((s) => s.id)).not.toContain(person.id);
  });
});

describe("visits (VISIT-01)", () => {
  const host = "app.demo.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const send = (path: string, method: string, body: object, as = host) => call(app(), path, as, { method, body: JSON.stringify(body) });
  const get = async <T>(path: string, as = host) => json<T>(await call(app(), path, as));
  const agencyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const inDays = (n: number) => {
    const d = new Date(`${agencyToday()}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const error = async (res: Response) => (await json<{ error: { message: string } }>(res)).error.message;
  const shiftIso = (iso: string, n: number) => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };

  let clientId: string;
  let authorizationId: string;
  let consultant: string;
  let biller: string;
  /** Another consultant, not booked on the visits these tests make. */
  let peer: string;
  /** A consultant with nothing to do with the fixture client. */
  let stranger: string;
  beforeAll(async () => {
    const bay = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items.find((c) => c.name === "Bayside Regional Center (fictional)")!;
    const svc = (await get<RegionalCenterDetail>(`/settings/regional-centers/${bay.id}`)).services[0]!;
    const client = await json<ClientDetail>(
      await send("/clients", "POST", { firstName: "Visita", lastName: "Fixture", dob: "2014-05-01", regionalCenterId: bay.id, services: ["fbs"] }),
    );
    const withAuth = await json<ClientDetail>(
      await send(`/clients/${client.id}/authorizations`, "POST", {
        vendorServiceId: svc.id, number: "55500077", startDate: inDays(-10), endDate: inDays(20), unitsAuthorized: 400,
      }),
    );
    clientId = client.id;
    authorizationId = withAuth.authorizations[0]!.id;
    const person = async (body: object) => json<StaffDetail>(await send("/staff", "POST", { title: "Staff", ...body }));
    consultant = (await person({ name: "Visit Consultant", email: "visits1@demo.example.test", roles: ["consultant"] })).id;
    biller = (await person({ name: "Visit Biller", email: "visits2@demo.example.test", roles: ["billing"] })).id;
    peer = (await person({ name: "Visit Peer", email: "visits3@demo.example.test", roles: ["consultant"] })).id;
    // On the client's team, so the peer sees the client but is not booked on its visits.
    await send(`/clients/${clientId}/team`, "POST", { staffId: peer, role: "consultant" });
    stranger = (await person({ name: "Visit Stranger", email: "visits4@demo.example.test", roles: ["consultant"] })).id;
  });

  const book = (extra: object = {}) =>
    send("/visits", "POST", { clientId, authorizationId, staffId: consultant, day: inDays(1), start: "09:00", end: "10:00", location: "home", ...extra });

  it("VISIT-01 CLIENT-01 books a visit, lists it on its day and week, and shows it as the client's next visit", async () => {
    const options = await get<VisitOptions>("/visits/options");
    expect(options.clients.find((c) => c.id === clientId)?.authorizations.map((a) => a.id)).toEqual([authorizationId]);
    expect(options.clients.find((c) => c.id === clientId)?.authorizations[0]).toMatchObject({ serviceName: "Crisis behavior consultation", kind: "crisis" });
    expect(options.staff.map((s) => s.id)).toContain(consultant);
    expect(options.staff.map((s) => s.id)).not.toContain(biller);

    const res = await book();
    expect(res.status).toBe(201);
    const visit = await json<VisitDetail>(res);
    expect(visit.status).toBe("scheduled");
    expect(visit.scheduledStart).toEqual({ day: inDays(1), time: "09:00" });
    expect(visit.authorization.number).toBe("55500077");
    // CLIENT-01: the client list and record show it as the next visit.
    expect((await get<ClientDetail>(`/clients/${clientId}`)).nextVisit).toEqual({ id: visit.id, start: { day: inDays(1), time: "09:00" } });
    const clients = await get<ClientList>("/clients?size=100");
    expect(clients.items.find((c) => c.id === clientId)?.nextVisit?.id).toBe(visit.id);
    expect(clients.today).toBe(agencyToday());

    const list = await get<VisitList>(`/visits?day=${inDays(1)}`);
    expect(list.items.map((v) => v.id)).toContain(visit.id);
    // The week board: a date in the week gives its Monday and every visit from Monday to Sunday.
    const week = await get<VisitWeek>(`/visits/week?week=${inDays(1)}`);
    expect(new Date(`${week.week}T00:00:00Z`).getUTCDay()).toBe(1);
    expect(week.week <= inDays(1) && inDays(1) < shiftIso(week.week, 7)).toBe(true);
    expect(week.items.map((v) => v.id)).toContain(visit.id);
    expect(week.items.every((v) => v.scheduledStart.day >= week.week && v.scheduledStart.day < shiftIso(week.week, 7))).toBe(true);
    expect((await get<VisitWeek>("/visits/week?week=nonsense")).today).toBe(agencyToday());
    // VISIT-35: one person or one consultant narrows it; an ID nobody has gives nothing.
    const theirs = await get<VisitWeek>(`/visits/week?week=${inDays(1)}&client=${clientId}&staff=${consultant}`);
    expect(theirs.items.map((v) => v.id)).toContain(visit.id);
    expect(theirs.items.every((v) => v.client.id === clientId && v.staff.id === consultant)).toBe(true);
    expect(theirs.client?.id).toBe(clientId);
    expect((await get<VisitWeek>(`/visits/week?week=${inDays(1)}&client=${crypto.randomUUID()}`)).items).toEqual([]);
    expect((await get<VisitMap>(`/visits/map?client=${crypto.randomUUID()}`)).pins).toEqual([]);
    expect(list.counts.upcoming).toBe(list.items.length);
    expect((await get<VisitList>(`/visits?day=${inDays(1)}&view=done`)).items).toEqual([]);
  });

  it("VISIT-01 refuses a person who is not a consultant, and a double booking", async () => {
    expect(await error(await book({ staffId: biller }))).toMatch(/not a consultant or BCBA/);
    expect((await book({ start: "10:00", end: "09:00" })).status).toBe(400);
    expect((await book({ day: inDays(2), start: "13:00", end: "14:00" })).status).toBe(201);
    expect((await book({ day: inDays(2), start: "13:30", end: "14:30" })).status).toBe(409);
  });

  it("AUTH-05 warns before booking outside the authorization's dates or past its units, and books once acknowledged", async () => {
    const outside = await book({ day: inDays(30) });
    expect(outside.status).toBe(409);
    expect(await error(outside)).toMatch(/covers .* this visit is outside it/);
    const ok = await book({ day: inDays(30), acknowledge: true });
    expect(ok.status).toBe(201);
    // A small authorization of its own: one unit a month, so a two-hour visit is past its month (D-177).
    const small = await json<ClientDetail>(
      await send(`/clients/${clientId}/authorizations`, "POST", {
        vendorServiceId: (await get<ClientDetail>(`/clients/${clientId}`)).authorizations[0]!.service.id,
        number: "55500078", startDate: inDays(-1), endDate: inDays(20), unitsAuthorized: 1,
      }),
    );
    const smallId = small.authorizations.find((a) => a.number === "55500078")!.id;
    const over = await book({ authorizationId: smallId, day: inDays(15), start: "06:00", end: "08:00" });
    expect(over.status).toBe(409);
    expect(await error(over)).toMatch(/^1 unit is approved for \w+ \d{4}\. 8 would be scheduled with this visit\./);
    const anyway = await book({ authorizationId: smallId, day: inDays(15), start: "06:00", end: "08:00", acknowledge: true });
    expect(anyway.status).toBe(201);
    for (const res of [ok, anyway]) await send(`/visits/${(await json<VisitDetail>(res)).id}`, "PATCH", { status: "cancelled", cancelReason: "Test clean-up" });
  });

  it("AUTH-07 changes terms as a new version, keeps the old one, and moves the visits not yet billed", async () => {
    const serviceId = (await get<ClientDetail>(`/clients/${clientId}`)).authorizations[0]!.service.id;
    const added = await json<ClientDetail>(
      await send(`/clients/${clientId}/authorizations`, "POST", { vendorServiceId: serviceId, number: "55500079", startDate: inDays(-1), endDate: inDays(20), unitsAuthorized: 50 }),
    );
    const v1 = added.authorizations.find((a) => a.number === "55500079")!;
    const visit = await json<VisitDetail>(await book({ authorizationId: v1.id, day: inDays(12), start: "15:00", end: "16:00" }));
    const terms = { number: "55500079", startDate: inDays(-1), endDate: inDays(20), unitsAuthorized: 50 };
    const change = (body: object, id = v1.id) => send(`/clients/${clientId}/authorizations/${id}/versions`, "POST", body);

    expect(await error(await change(terms))).toMatch(/Change at least one term/);
    expect(await error(await change({ ...terms, endDate: inDays(10) }))).toMatch(/1 visit not yet billed falls outside the new dates/);

    const res = await change({ ...terms, endDate: inDays(30), unitsAuthorized: 60 });
    expect(res.status).toBe(201);
    const after = (await json<ClientDetail>(res)).authorizations.filter((a) => a.number === "55500079");
    const v2 = after.find((a) => a.version === 2)!;
    expect(v2).toMatchObject({ supersedesId: v1.id, endDate: inDays(30), unitsAuthorized: 60, status: "active" });
    // The old version is kept as it was, and ended.
    expect(after.find((a) => a.id === v1.id)).toMatchObject({ status: "ended", endDate: inDays(20), unitsAuthorized: 50 });
    expect((await get<VisitDetail>(`/visits/${visit.id}`)).authorization.id).toBe(v2.id);
    // Only the newest open version can change.
    expect((await change({ ...terms, unitsAuthorized: 70 })).status).toBe(404);
    await send(`/visits/${visit.id}`, "PATCH", { status: "cancelled", cancelReason: "Test clean-up" });
  });

  it("VISIT-01 moves and cancels a visit that has not started, and nothing after", async () => {
    const visit = await json<VisitDetail>(await book({ day: inDays(3) }));
    const moved = await json<VisitDetail>(await send(`/visits/${visit.id}`, "PATCH", { start: "11:00", end: "12:30", location: "community" }));
    expect(moved.scheduledStart.time).toBe("11:00");
    expect(moved.scheduledEnd.time).toBe("12:30");
    expect(moved.location).toBe("community");

    expect((await send(`/visits/${visit.id}`, "PATCH", { status: "cancelled" })).status).toBe(400);
    const cancelled = await json<VisitDetail>(await send(`/visits/${visit.id}`, "PATCH", { status: "cancelled", cancelReason: "Family asked to skip" }));
    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.cancelReason).toBe("Family asked to skip");
    expect(await error(await send(`/visits/${visit.id}`, "PATCH", { start: "08:00", end: "09:00" }))).toMatch(/has not started/);

    // A cancelled visit frees the time.
    expect((await book({ day: inDays(3), start: "11:00", end: "12:00" })).status).toBe(201);
    const day = await get<VisitList>(`/visits?day=${inDays(3)}&view=cancelled`);
    expect(day.items.map((v) => v.id)).toEqual([visit.id]);
  });

  /** Finish a booked visit as the consultant app will: checked in and out, units worked out, sent for review. */
  const finish = async (id: string, set: { status?: string; flagged?: boolean; units?: number } = {}) => {
    const tenant = (await resolveTenant(t.app.db, host))!;
    await withTenant(t.app.db, { tenantId: tenant.tenantId }, (tx) =>
      tx.execute(sql`update app.visits set check_in_at = scheduled_start, check_out_at = scheduled_end, check_in_method = 'qr', service_log_place = 'on_site', services_performed = 'Practised asking for a break.',
        units = ${set.units ?? 1}, status = ${set.status ?? "submitted"},
        verification = ${set.flagged === false ? "verified" : "flagged"},
        flags = ${set.flagged === false ? "[]" : '[{"code":"OUTSIDE_RADIUS","meters":380,"radiusMeters":150}]'}::jsonb
        where id = ${id}`),
    );
    return tenant.tenantId;
  };
  // Every approved unit so far: the shown units used are only this month's (D-177), and these visits can fall in the next.
  const units = async () => {
    const [row] = await withTenant(t.app.db, { tenantId: (await resolveTenant(t.app.db, host))!.tenantId }, (tx) =>
      tx.execute<{ n: number }>(sql`select units_used::float8 as n from app.authorizations where id = ${authorizationId}`),
    );
    return row!.n;
  };
  let slot = 0;
  const finished = async (set: Parameters<typeof finish>[1] = {}) => {
    slot += 1;
    // One visit an hour from 8 AM; past 11 PM the next ones go on a day no other test books.
    const hour = String(7 + (slot > 16 ? slot - 16 : slot)).padStart(2, "0");
    const visit = await json<VisitDetail>(await book({ day: inDays(slot > 16 ? 9 : 6), start: `${hour}:00`, end: `${hour}:45` }));
    const tenantId = await finish(visit.id, set);
    return { id: visit.id, tenantId };
  };

  it("APPR-02 lists a flagged visit for review, and approving it adds its units to the authorization", async () => {
    const before = await units();
    const { id } = await finished({ units: 2 });
    const queue = await get<ApprovalList>("/approvals");
    expect(queue.items.map((v) => v.id)).toContain(id);
    expect(queue.counts.review).toBe(queue.items.length);
    expect((await get<{ approvals: number }>("/me/nav-counts")).approvals).toBe(queue.counts.review);

    const approved = await json<VisitDetail>(await send(`/visits/${id}/approve`, "POST", {}));
    expect(approved.status).toBe("approved");
    expect(approved.history.map((h) => h.decision)).toEqual(["approved"]);
    expect(await units()).toBe(before + 2);
    expect(await error(await send(`/visits/${id}/approve`, "POST", {}))).toMatch(/not waiting for review/);
    expect((await get<ApprovalList>("/approvals")).items.map((v) => v.id)).not.toContain(id);
  });

  it("APPR-02 D-139 All lists every service log, one approved by a person and one not submitted too, and finds an individual by name without a URL", async () => {
    const waiting = await finished({ units: 1 });
    const done = await finished({ units: 1 });
    await json<VisitDetail>(await send(`/visits/${done.id}/approve`, "POST", {}));
    const open = await finished({ status: "in_progress", flagged: true });

    const everyId = async () => {
      const first = await get<ApprovalList>("/approvals?view=all");
      const ids = first.items.map((v) => v.id);
      for (let page = 2; ids.length < first.total; page++) ids.push(...(await get<ApprovalList>(`/approvals?view=all&page=${page}`)).items.map((v) => v.id));
      expect(first.counts.all).toBe(first.total);
      expect(new Set(ids).size).toBe(first.total);
      return ids;
    };
    const ids = await everyId();
    for (const v of [waiting, done, open]) expect(ids).toContain(v.id);

    const find = async (q: string) => (await json<ServiceLogPeople>(await send("/approvals/search", "POST", { q }))).people;
    const one = await get<VisitDetail>(`/visits/${done.id}`);
    const byName = await find(`${one.client.firstName} ${one.client.lastName}`.toLowerCase());
    expect(byName.map((x) => x.id)).toContain(one.client.id);
    expect(byName.every((x) => x.lastName === one.client.lastName)).toBe(true);
    expect(await find("%")).toEqual([]);
    expect((await send("/approvals/search", "POST", { q: "" })).status).toBe(400);
  });

  it("VISIT-35 D-169 Visits holds every visit, booked to billed, and All hides none", async () => {
    const done = await finished({ status: "approved", units: 1 });
    const v = await get<VisitDetail>(`/visits/${done.id}`);
    const at = (q: string) => get<VisitPage>(`/visits/list?client=${v.client.id}&${q}`);
    const tenantId = (await resolveTenant(t.app.db, "app.demo.localhost"))!.tenantId;
    const count = async () => (await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ n: number }>(sql`select count(*)::int as n from app.visits where client_id = ${v.client.id}`)))[0]!.n;
    const all = await at("");
    expect(all.total).toBe(await count());
    expect(all.counts.all).toBe(all.total);
    expect(all.client).toMatchObject({ id: v.client.id });
    expect((await at("view=approved")).items.map((x) => x.id)).toContain(done.id);
    expect((await at("view=billed")).items.map((x) => x.id)).not.toContain(done.id);
    expect(v).toMatchObject({ status: "approved", billedMonth: null, note: null });
    // On an invoice, of an old month and paid, so no billing test meets it, the visit reads as billed; Approved still holds it, as the hours do.
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [i] = await tx.execute<{ id: string }>(sql`insert into app.invoices (regional_center_id, month, lines, units, amount_cents, entered_on, paid_cents, paid_on)
        select regional_center_id, '2025-03-01', 1, 1, 100, '2025-04-01', 100, '2025-04-15' from app.clients where id = ${v.client.id} returning id`);
      const [l] = await tx.execute<{ id: string }>(sql`insert into app.invoice_lines (invoice_id, client_id, authorization_id, days, units, amount_cents)
        values (${i!.id}, ${v.client.id}, ${v.authorization.id}, '[{"day":"2025-03-03","units":1}]'::jsonb, 1, 100) returning id`);
      await tx.execute(sql`update app.visits set invoice_line_id = ${l!.id} where id = ${done.id}`);
    });
    expect(await get<VisitDetail>(`/visits/${done.id}`)).toMatchObject({ status: "billed", billedMonth: "2025-03" });
    for (const view of ["billed", "approved"]) expect((await at(`view=${view}`)).items.map((x) => x.id)).toContain(done.id);
    expect((await at("region=Nowhere")).total).toBe(0);
    // The spreadsheet is the same list, and never names a client in its own name.
    const csv = await call(app(), `/visits/list/export?client=${v.client.id}&view=billed`, host);
    expect(csv.headers.get("content-disposition")).toContain('"visits-all.csv"');
    expect((await csv.text()).split("\r\n").filter(Boolean)).toHaveLength((await at("view=billed")).total + 1);
  });

  it("VISIT-32 D-154 the month and the individual narrow the list, All months hides nothing, and the pill lists what has no submitted log", async () => {
    const { id } = await finished({ units: 1 });
    const v = await get<VisitDetail>(`/visits/${id}`);
    const month = v.scheduledStart.day.slice(0, 7);
    const all = await get<ApprovalList>("/approvals?view=all");
    const here = await get<ApprovalList>(`/approvals?view=all&month=${month}&client=${v.client.id}`);
    expect(here.items.map((x) => x.id)).toContain(id);
    expect(here.items.every((x) => x.client.id === v.client.id && x.scheduledStart.day.startsWith(month))).toBe(true);
    expect(here.client).toMatchObject({ id: v.client.id, lastName: v.client.lastName });
    expect((await get<ApprovalList>("/approvals?view=all&month=2001-01"))).toMatchObject({ items: [], total: 0, counts: { all: 0, review: 0, todo: 0 }, client: null });
    // D-161: one Regional Center's authorizations, and the same list by words typed, with its counts.
    const { regionalCenter } = await get<ClientDetail>(`/clients/${v.client.id}`);
    expect((await get<ApprovalList>(`/approvals?view=all&center=${regionalCenter.id}`)).items.map((x) => x.id)).toContain(id);
    expect((await get<ApprovalList>("/approvals?view=all&center=00000000-0000-4000-8000-000000000000")).total).toBe(0);
    expect((await get<ApprovalList>("/approvals?view=all&facility=00000000-0000-4000-8000-000000000000")).total).toBe(0);
    const words = async (body: object) => json<ApprovalList>(await send("/approvals/list", "POST", body));
    expect((await words({ q: v.client.lastName, client: v.client.id })).items.map((x) => x.id)).toContain(id);
    expect(await words({ q: "no such words", client: v.client.id })).toMatchObject({ items: [], total: 0, counts: { all: 0 } });
    expect((await send("/approvals/list", "POST", { q: "" })).status).toBe(400);
    // A month it can't read narrows nothing.
    expect((await get<ApprovalList>("/approvals?view=all&month=all")).total).toBe(all.total);

    const pill = await get<ServiceLogAttention>("/approvals/attention");
    expect(pill.review).toBe(all.counts.review);
    const todo = pill.groups.find((g) => g.key === "todo");
    expect(todo?.ids.length ?? 0).toBe(all.counts.todo);
    expect(todo?.items.length ?? 0).toBeLessThanOrEqual(5);
    expect(pill.groups.find((g) => g.key === "sent_back")?.ids.length ?? 0).toBe(all.counts.sent_back);
  });

  it("VISIT-33 D-155 every view comes a page at a time, sorted over all its pages, and neither changes the counts", async () => {
    // Copies of one visit, cancelled at the end, so no booked time or unit another test needs is used.
    const { id: one, tenantId } = await finished({ units: 1 });
    const asTenant = (q: ReturnType<typeof sql>) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute(q));
    const copies = Array.from({ length: 21 }, () => randomUUID());
    for (const [i, id] of copies.entries())
      await asTenant(sql`insert into app.visits select (jsonb_populate_record(v, jsonb_build_object('id', ${id}::text, 'scheduled_start', v.scheduled_start - make_interval(days => ${40 + i}::int), 'scheduled_end', v.scheduled_end - make_interval(days => ${40 + i}::int)))).* from app.visits v where v.id = ${one}`);
    const whole = async (q: string) => (await get<ApprovalList>(`/approvals?${q}`));
    for (const view of ["all", "review"]) {
      const every = await whole(`view=${view}`);
      const first = await whole(`view=${view}&size=10`);
      const second = await whole(`view=${view}&size=10&page=2`);
      expect(first).toMatchObject({ page: 1, total: every.total, counts: every.counts });
      expect(first.items).toHaveLength(10);
      expect(second.page).toBe(2);
      expect(second.counts).toEqual(every.counts);
      expect([...first.items, ...second.items].map((v) => v.id)).toEqual(every.items.slice(0, 20).map((v) => v.id));
      // A page past the end is the last one; a size that is not a choice is 10.
      expect((await whole(`view=${view}&size=10&page=999`)).page).toBe(Math.ceil(every.total / 10));
      expect((await whole(`view=${view}&size=7`)).items).toHaveLength(10);
    }
    const days = async (sort: string) => (await whole(`view=all&sort=${sort}`)).items.map((v) => `${v.scheduledStart.day} ${v.scheduledStart.time}`);
    const oldest = await days("visit");
    expect(oldest).toEqual(oldest.toSorted());
    expect(await days("-visit")).toEqual(oldest.toReversed());
    const status = { scheduled: 0, in_progress: 0, sent_back: 1, submitted: 2, approved: 3, billed: 4, locked: 4 } as Record<string, number>;
    const steps = (await whole("view=all&sort=status")).items.map((v) => status[v.status]!);
    expect(steps).toEqual(steps.toSorted((a, b) => a - b));
    for (const [key, of] of [["client", (v: ApprovalList["items"][number]) => v.client.firstName], ["staff", (v) => v.staff.name], ["service", (v) => v.service.name]] as [string, (v: ApprovalList["items"][number]) => string][]) {
      const up = (await whole(`view=all&sort=${key}`)).items.map((v) => of(v).toLowerCase());
      const down = (await whole(`view=all&sort=-${key}`)).items.map((v) => of(v).toLowerCase());
      expect(down).toEqual(up.toReversed());
      expect(up[0]).toBe(up.toSorted((a, b) => a.localeCompare(b))[0]);
    }
    // Waiting sorts only To review; a sort it can't read is the view's own.
    expect((await whole("view=all&sort=waiting")).items.map((v) => v.id)).toEqual((await whole("view=all")).items.map((v) => v.id));
    expect((await whole("view=review&sort=waiting")).items.at(-1)?.id).toBe((await whole("view=review")).items[0]?.id);
    await asTenant(sql`update app.visits set status = 'cancelled', cancel_reason = 'Test' where id in (${sql.join(copies.map((id) => sql`${id}::uuid`), sql`, `)})`);
  });

  it("APPR-03 sends a visit back with a comment, and keeps the history", async () => {
    const { id } = await finished();
    expect((await send(`/visits/${id}/send-back`, "POST", {})).status).toBe(400);
    const back = await json<VisitDetail>(await send(`/visits/${id}/send-back`, "POST", { comment: "Add the behavior counts" }));
    expect(back.status).toBe("sent_back");
    const list = await get<ApprovalList>("/approvals?view=sent_back");
    expect(list.items.find((v) => v.id === id)?.last).toMatchObject({ decision: "sent_back", comment: "Add the behavior counts" });
    expect(await error(await send(`/visits/${id}/approve`, "POST", {}))).toMatch(/not waiting for review/);
  });

  it("PLAT-04 APPR-03 CLIENT-01 tells the consultant their visit came back, the client as initials off their team, until they read it", async () => {
    const { id } = await finished();
    const back = await json<VisitDetail>(await send(`/visits/${id}/send-back`, "POST", { comment: "Add the behavior counts" }));
    const asConsultant = (path: string, method = "GET", body?: unknown) =>
      call(app(), path, host, { method, headers: { "x-tendline-dev-staff": back.staff.id }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const list = await json<NotificationList>(await asConsultant("/me/notifications"));
    const notice = list.items.find((n) => n.kind === "visit_sent_back" && n.href === `/visits/${id}`)!;
    expect(notice).toMatchObject({ read: false, subject: `${back.client.firstName[0]}.${back.client.lastName[0]}.`, days: null });
    expect(list.unread).toBeGreaterThan(0);
    expect(JSON.stringify(list)).not.toContain(back.client.lastName);

    expect((await asConsultant("/me/notifications/read", "POST", { ids: ["nope"] })).status).toBe(400);
    const after = await json<NotificationList>(await asConsultant("/me/notifications/read", "POST", { ids: [notice.id] }));
    expect(after.items.find((n) => n.id === notice.id)!.read).toBe(true);
    expect(after.unread).toBe(list.unread - 1);
    // Someone else does not see it.
    expect((await get<NotificationList>("/me/notifications")).items.map((n) => n.id)).not.toContain(notice.id);

    // CLIENT-01: once the consultant is on the client's team, the same notice names the client in full.
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.client_team (client_id, staff_id, role) values (${back.client.id}, ${back.staff.id}, 'consultant')`),
    );
    try {
      const named = (await json<NotificationList>(await asConsultant("/me/notifications"))).items.find((n) => n.id === notice.id)!;
      expect(named.subject).toBe(`${back.client.lastName}, ${back.client.firstName}`);
    } finally {
      await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.client_team set ended_on = current_date where client_id = ${back.client.id} and staff_id = ${back.staff.id} and ended_on is null`));
    }
  });

  it("PLAT-04 CLIENT-01 names a referral's person in full for the Owner and Operations, with its service, and by initials for anyone else", async () => {
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const { owner, bcba, referral } = await withTenant(t.app.db, { tenantId }, async (tx) => {
      const one = async (q: ReturnType<typeof sql>) => (await tx.execute<{ id: string }>(q))[0]!.id;
      const rc = await one(sql`select id from app.regional_centers limit 1`);
      const ref = await one(sql`insert into app.referrals (received_at, respond_by, source, regional_center_id, coordinator_name, first_name, last_name, dob, reason, service, city)
        values (now() - interval '30 hours', now() - interval '1 hour', 'form', ${rc}, 'Sam Coordinator', 'Wren', 'Abbott', '2016-02-02', 'Test', 'fbs', 'Fresno') returning id`);
      const o = await one(sql`select id from app.staff where active and 'owner' = any(roles) limit 1`);
      const b = await one(sql`select id from app.staff where active and roles = '{bcba}' limit 1`);
      for (const who of [o, b])
        await tx.execute(sql`insert into app.notifications (staff_id, kind, entity_id, dedupe_key) values (${who}, 'referral_overdue', ${ref}, ${"test-referral-name:" + ref})`);
      return { owner: o, bcba: b, referral: ref };
    });
    const noticeFor = async (staffId: string) =>
      (await json<NotificationList>(await call(app(), "/me/notifications", host, { headers: { "x-tendline-dev-staff": staffId } }))).items.find(
        (n) => n.href === `/referrals/${referral}`,
      )!;
    expect(await noticeFor(owner)).toMatchObject({ subject: "Abbott, Wren", service: "fbs" });
    expect(await noticeFor(bcba)).toMatchObject({ subject: "W.A.", service: "fbs" });
  });

  it("APPR-04 reopens an automatic approval for review and takes its units back off", async () => {
    const { id, tenantId } = await finished({ status: "approved", flagged: false, units: 3 });
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`insert into app.approvals (visit_id, decision) values (${id}, 'auto_approved')`));
    expect((await get<ApprovalList>("/approvals?view=auto")).items.map((v) => v.id)).toContain(id);
    const before = await units();
    expect((await send(`/visits/${id}/reopen`, "POST", { comment: "" })).status).toBe(400);
    const reopened = await json<VisitDetail>(await send(`/visits/${id}/reopen`, "POST", { comment: "Spot check" }));
    expect(reopened.status).toBe("submitted");
    expect(reopened.history.map((h) => h.decision)).toEqual(["auto_approved", "reopened"]);
    expect(await units()).toBe(Math.max(0, before - 3));
    expect((await get<ApprovalList>("/approvals")).items.find((v) => v.id === id)?.last?.decision).toBe("reopened");
  });

  it("APPR-02 a BCBA's own visit waits in someone else's list, not theirs, and saying no names who approves", async () => {
    const bcba = (await json<StaffDetail>(await send("/staff", "POST", { title: "BCBA", name: "Visit Bcba", email: "visits5@demo.example.test", roles: ["bcba"] }))).id;
    await send(`/clients/${clientId}/team`, "POST", { staffId: bcba, role: "bcba" });
    const visit = await json<VisitDetail>(await book({ staffId: bcba, day: inDays(8), start: "07:00", end: "07:30" }));
    await finish(visit.id);
    const as = { headers: { "x-tendline-dev-staff": bcba } };
    const theirs = await json<ApprovalList>(await call(app(), "/approvals", host, as));
    expect(theirs.items.map((v) => v.id)).not.toContain(visit.id);
    expect(theirs.counts.review).toBe(theirs.items.length);
    expect(theirs.ownWaiting).toBe(1);
    expect((await json<{ approvals: number }>(await call(app(), "/me/nav-counts", host, as))).approvals).toBe(theirs.counts.review);
    expect(await error(await call(app(), `/visits/${visit.id}/approve`, host, { method: "POST", body: "{}", ...as }))).toBe(
      "You cannot approve your own visit. Another BCBA or an Owner approves it.",
    );
    // The Owner's list has it.
    expect((await get<ApprovalList>("/approvals")).items.map((v) => v.id)).toContain(visit.id);
  });

  it("APPR-05 the database refuses an approval by the person who did the visit", async () => {
    const { id, tenantId } = await finished();
    const own = withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.approvals (visit_id, decision, decided_by) values (${id}, 'approved', ${consultant})`),
    );
    await expect(own).rejects.toThrow();
  });

  it("APPR-02 does not list or decide another agency's visit", async () => {
    const { id } = await finished();
    const tk = "app.tk.localhost";
    expect((await get<ApprovalList>("/approvals", tk)).items.map((v) => v.id)).not.toContain(id);
    expect((await send(`/visits/${id}/approve`, "POST", {}, tk)).status).toBe(404);
    expect((await send(`/visits/${id}/send-back`, "POST", { comment: "x" }, tk)).status).toBe(404);
  });

  /** VISIT-07, VISIT-09: the consultant's note. Answers for every field of the template, by kind. */
  const fill = (page: IndividualNotePage): Record<string, unknown> =>
    Object.fromEntries(
      page.template!.fields.map((f) => [
        f.key,
        { short_text: "Mom and client", long_text: "Calm by 9:10. Used the break card twice.", choice: f.options?.[0], multi_choice: f.options?.slice(0, 1),
          number: 2, yes_no: true, behaviors: ["Elopement"], plan_steps: ["Give space"] }[f.kind],
      ]),
    );
  const asStaff = (id: string) => ({ "x-tendline-dev-staff": id });
  const noteOf = async (id: string, who = consultant) => json<IndividualNotePage>(await call(app(), `/visits/${id}/note`, host, { headers: asStaff(who) }));
  const putNote = (id: string, answers: object, who = consultant, as = host) =>
    call(app(), `/visits/${id}/note`, as, { method: "PUT", body: JSON.stringify({ answers }), headers: asStaff(who) });
  const submitNote = (id: string, who = consultant, as = host) => call(app(), `/visits/${id}/note/submit`, as, { method: "POST", headers: asStaff(who) });
  const submitVisit = (id: string, who = consultant, as = host) => call(app(), `/visits/${id}/submit`, as, { method: "POST", headers: { cookie: "tl_lang=en", ...asStaff(who) } });

  it("VISIT-07 D-128 saves a draft note on the template of the visit's service, and only for a started visit", async () => {
    const booked = await json<VisitDetail>(await book({ day: inDays(7), start: "08:00", end: "08:45" }));
    expect((await noteOf(booked.id)).lock).toBe("not_started");
    expect(await error(await putNote(booked.id, {}))).toMatch(/Check in/);

    const { id } = await finished({ status: "in_progress", flagged: false });
    const page = await noteOf(id);
    expect(page.lock).toBeNull();
    expect(page.note).toBeNull();
    expect(page.template?.service).toBe(page.visit.service.kind);

    const first = page.template!.fields[0]!;
    const saved = await json<IndividualNotePage>(await putNote(id, { [first.key]: fill(page)[first.key] }));
    expect(saved.note).toMatchObject({ version: 1, submittedAt: null });
    expect(Object.keys(saved.note!.answers)).toEqual([first.key]);
    const again = await json<IndividualNotePage>(await putNote(id, fill(page)));
    expect(again.note!.version).toBe(1);
    expect(Object.keys(again.note!.answers).sort()).toEqual(page.template!.fields.map((f) => f.key).sort());
  });

  it("VISIT-07 refuses a bad answer, naming the field, and a note written by anyone but the visit's consultant", async () => {
    const { id } = await finished({ status: "in_progress", flagged: false });
    const page = await noteOf(id);
    const long = page.template!.fields.find((f) => f.kind === "long_text")!;
    expect(await error(await putNote(id, { [long.key]: 12 }))).toContain(long.label);
    expect(await error(await putNote(id, fill(page), peer))).toMatch(/Only Visit Consultant/);
    // PLAT-01: a consultant outside the client's team does not find the visit at all.
    expect((await putNote(id, fill(page), stranger)).status).toBe(404);
    // PLAT-01, D-128: Billing reads and writes no notes, and is stopped before the visit is read.
    expect(await error(await putNote(id, fill(page), biller))).toMatch(/Your role can't/);
  });

  it("CLIENT-08 checks a note for gaps only with the AI pack on, and never sends the client's name", async () => {
    const { id, tenantId } = await finished({ status: "in_progress", flagged: false });
    const page = await noteOf(id);
    await putNote(id, fill(page));
    const model = testModel();
    const withModel = (m: ModelAdapter | null = model) => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, model: m });
    const check = (a = withModel()) => call(a, `/visits/${id}/note/check`, host, { method: "POST", headers: asStaff(consultant) });
    const status = async () => (await json<AiStatus>(await call(withModel(), "/ai/status", host, { headers: asStaff(consultant) }))).available;
    const pack = (on: boolean) =>
      t.owner.db.execute(sql`update platform.tenants set feature_flags = feature_flags || jsonb_build_object('ai_pack', ${on}::boolean) where id = ${tenantId}`);

    const before = await status();
    await pack(false);
    expect(await status()).toBe(false);
    expect((await check()).status).toBe(404);
    await pack(true);
    try {
      expect(await status()).toBe(true);
      // No model: the AI pack stays off even with the switch on.
      expect((await check(withModel(null))).status).toBe(404);
      // A consultant outside the client's team does not find the visit.
      expect((await call(withModel(), `/visits/${id}/note/check`, host, { method: "POST", headers: asStaff(stranger) })).status).toBe(404);
      expect(model.calls).toHaveLength(0);

      const out = await json<NoteCheck>(await check());
      const long = page.template!.fields.find((f) => f.kind === "long_text")!;
      // "Calm by 9:10. Used the break card twice." is two sentences: the test model calls it short.
      expect(out.findings.map((f) => f.field)).toContain(long.key);
      expect(model.calls.at(-1)!.input).not.toContain(page.visit.client.lastName);
      expect(model.calls.at(-1)!.system).not.toContain(page.visit.client.lastName);

      // A reply that is not the asked-for shape is an error, never a guess.
      expect((await check(withModel(testModel({ json: async () => "Looks fine to me!" })))).status).toBe(503);
      // A field the note does not have becomes the whole note; a long issue is cut.
      const odd = await json<NoteCheck>(await check(withModel(testModel({ json: async () => JSON.stringify({ findings: [{ field: "nope", issue: "x".repeat(400) }, { issue: 3 }] }) }))));
      expect(odd.findings).toHaveLength(1);
      expect(odd.findings[0]!.field).toBeNull();
      expect(odd.findings[0]!.issue.length).toBeLessThanOrEqual(240);
    } finally {
      await pack(before);
    }
  });

  it("VISIT-13 fills only a note's empty fields from a dictation, and marks the note AI drafted", async () => {
    const { id, tenantId } = await finished({ status: "in_progress", flagged: false });
    const page = await noteOf(id);
    const long = page.template!.fields.find((f) => f.kind === "long_text")!;
    const model = testModel();
    const voice = (opts: { who?: string; m?: ModelAdapter | null; type?: string } = {}) => {
      const form = new FormData();
      form.set("audio", new File([new Uint8Array([1, 2, 3])], "note.webm", { type: opts.type ?? "audio/webm" }));
      form.set("language", "en");
      const a = createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, model: opts.m === undefined ? model : opts.m });
      return a.request(`http://x/api/v1/visits/${id}/note/voice`, { method: "POST", body: form, headers: { host, cookie: "tl_lang=en", ...asStaff(opts.who ?? consultant) } });
    };
    const was = (await t.owner.db.execute<{ on: boolean | null }>(sql`select (feature_flags->>'ai_pack')::boolean as on from platform.tenants where id = ${tenantId}`))[0]!.on;
    await t.owner.db.execute(sql`update platform.tenants set feature_flags = feature_flags || '{"ai_pack": true}'::jsonb where id = ${tenantId}`);
    try {
      expect((await voice({ m: null })).status).toBe(404);
      expect(await error(await voice({ type: "text/plain" }))).toMatch(/format/);
      expect(await error(await voice({ who: peer }))).toMatch(/Only Visit Consultant/);
      expect(model.calls).toHaveLength(0);
      expect(await error(await voice({ m: testModel({ transcribe: async () => "  " }) }))).toMatch(/No words/);

      const first = await json<VoiceNoteResult>(await voice());
      expect(first.filled).toEqual([long.key]);
      expect(first.page.note!.aiDrafted).toBe(true);
      expect(first.page.note!.answers[long.key]).toMatch(/asking for help/);
      const sent = model.calls.at(-1)!;
      expect(sent.task).toBe("voice_note");
      expect(sent.input).not.toContain(page.visit.client.lastName);

      // The consultant changes the answer; a second dictation never writes over it.
      await putNote(id, { ...first.page.note!.answers, [long.key]: "Typed by the consultant. Three sentences here. All mine." });
      const second = await json<VoiceNoteResult>(await voice());
      expect(second.filled).toEqual([]);
      expect(second.page.note!.answers[long.key]).toMatch(/Typed by the consultant/);
      // A reply that is not the asked-for shape is an error.
      expect((await voice({ m: testModel({ json: async () => "sure!" }) })).status).toBe(503);
    } finally {
      await t.owner.db.execute(sql`update platform.tenants set feature_flags = feature_flags || jsonb_build_object('ai_pack', ${was ?? false}::boolean) where id = ${tenantId}`);
    }
  });

  // The demo agency reads Spanish by default; this device chose English.
  const impactOf = (id: string) => call(app(), `/visits/${id}/submit/impact`, host, { headers: { cookie: "tl_lang=en", ...asStaff(consultant) } });

  it("VISIT-09 D-128 submits only a finished note, locks it for good, and leaves the visit as it is", async () => {
    const { id, tenantId } = await finished({ status: "in_progress", flagged: true });
    const page = await noteOf(id);
    expect(await error(await submitNote(id))).toMatch(/Write the note/);
    const required = page.template!.fields.filter((f) => f.required);
    await putNote(id, { [required[0]!.key]: fill(page)[required[0]!.key] });
    if (required.length > 1) expect(await error(await submitNote(id))).toContain(required[1]!.label);
    await putNote(id, fill(page));
    expect(await error(await submitNote(id, peer))).toMatch(/Only Visit Consultant/);

    const done = await json<IndividualNotePage>(await submitNote(id));
    expect(done.lock).toBe("submitted");
    expect(done.note!.submittedBy?.id).toBe(consultant);
    // A note is clinical: it never submits the visit, and nobody reviews it.
    expect(done.visit.status).toBe("in_progress");
    expect((await get<ApprovalList>("/approvals")).items.map((v) => v.id)).not.toContain(id);
    expect(await error(await putNote(id, fill(page)))).toMatch(/never changes/);
    // The database keeps a submitted note as it is.
    await expect(withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.individual_notes set answers = '{}' where visit_id = ${id}`))).rejects.toThrow();
    await expect(withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`delete from app.individual_notes where visit_id = ${id}`))).rejects.toThrow();
  });

  it("VISIT-09 D-128 submits a checked-out visit with or without a note, and says first what that changes", async () => {
    const { id, tenantId } = await finished({ status: "in_progress", flagged: true });
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.visits set check_out_at = null where id = ${id}`));
    expect(await error(await submitVisit(id))).toMatch(/Check out/);
    expect(await error(await impactOf(id))).toMatch(/Check out/);
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.visits set check_out_at = scheduled_end where id = ${id}`));
    expect(await error(await submitVisit(id, peer))).toMatch(/Only Visit Consultant/);

    // A draft note does not hold the visit back. The dialog says what submitting changes, first the lock, last what stays.
    const page = await noteOf(id);
    const first = page.template!.fields[0]!;
    await putNote(id, { [first.key]: fill(page)[first.key] });
    const { lines } = await json<Impact>(await impactOf(id));
    expect(lines[0]).toMatchObject({ tone: "main", result: "The service log locks" });
    // VISIT-09: with no choice on the device, the agency's Spanish.
    const spanish = await json<{ lines: { result: string }[] }>(await call(app(), `/visits/${id}/submit/impact`, host, { headers: asStaff(consultant) }));
    expect(spanish.lines[0]!.result).toBe("El registro de servicio se bloquea");
    expect(lines.map((l) => l.result)).toContain("The visit goes to the office for review");
    expect(lines.find((l) => l.tone === "resolve")?.result).toMatch(/flagged/);
    expect(lines.map((l) => l.result)).toContain("Your note stays a draft");
    expect(lines.at(-1)).toMatchObject({ tone: "none", result: "Nothing else changes" });

    const sent = await json<VisitDetail>(await submitVisit(id));
    expect(sent.status).toBe("submitted"); // flagged: a person reviews it
    expect((await get<ApprovalList>("/approvals")).items.map((v) => v.id)).toContain(id);
    expect(await error(await submitVisit(id))).toMatch(/already waiting/);
    const [row] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ by: string | null; at: string | null }>(sql`select submitted_by::text as by, submitted_at::text as at from app.visits where id = ${id}`));
    expect(row).toMatchObject({ by: consultant });
    expect(row!.at).not.toBeNull();
    // The note is still the consultant's draft, and can still change.
    expect((await putNote(id, fill(page))).status).toBe(200);
  });

  it("APPR-01 approves a clean visit on its own when the agency allows it, and adds its units", async () => {
    const rules = (body: object) => call(app(), "/settings/rules", host, { method: "PATCH", body: JSON.stringify(body) });
    const before = await json<{ rules: { autoApprove: boolean; reviewFirstVisits: number } }>(await call(app(), "/settings/verification", host));
    await rules({ autoApprove: true, reviewFirstVisits: 0 });
    try {
      const { id } = await finished({ status: "in_progress", flagged: false, units: 2 });
      const used = await units();
      // D-128: no note is needed.
      const sent = await json<VisitDetail>(await submitVisit(id));
      expect(sent.status).toBe("approved");
      expect((await get<VisitDetail>(`/visits/${id}`)).history.map((h) => h.decision)).toEqual(["auto_approved"]);
      expect(await units()).toBe(used + 2);
    } finally {
      await rules(before.rules);
    }
  });

  it("VISIT-07 holds submitting a note until a long answer has the sentences its field asks for", async () => {
    const { id } = await finished({ status: "in_progress", flagged: false });
    const page = await noteOf(id);
    // Two sentences, as the fill text has, so the other tests still submit.
    const fields = page.template!.fields.map((f) => (f.kind === "long_text" ? { ...f, minSentences: 2 } : f));
    const saved = await call(app(), `/settings/note-templates/${page.visit.service.kind}`, host, { method: "PUT", body: JSON.stringify({ name: page.template!.name, fields }) });
    expect(saved.status).toBe(200);
    const fresh = await noteOf(id);
    const long = fresh.template!.fields.find((f) => f.kind === "long_text")!;
    expect(long.minSentences).toBe(2);
    await putNote(id, { ...fill(fresh), [long.key]: "Calm all visit" });
    expect(await error(await submitNote(id))).toBe(`Write at least 2 sentences in ${long.label} before you submit`);
    await putNote(id, fill(fresh));
    expect((await submitNote(id)).status).toBe(200);
  });

  it("APPR-03 D-128 a sent-back visit is submitted again; its submitted note stays as it was", async () => {
    const { id } = await finished({ status: "in_progress", flagged: true });
    const page = await noteOf(id);
    await putNote(id, fill(page));
    await submitNote(id);
    await submitVisit(id);
    await send(`/visits/${id}/send-back`, "POST", { comment: "Say who was there" });
    const back = await noteOf(id);
    expect(back.lock).toBe("submitted");
    expect(back.note!.version).toBe(1);
    expect(back.sentBack).toMatchObject({ decision: "sent_back", comment: "Say who was there" });
    expect((await json<VisitDetail>(await submitVisit(id))).status).toBe("submitted");
  });

  it("VISIT-07 lists the consultant's own day and the notes still to finish", async () => {
    const { id } = await finished({ status: "in_progress", flagged: false });
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    // Move it to the past (it was booked 6 or 9 days ahead), checked out and unsigned: a note to finish.
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`update app.visits set scheduled_start = scheduled_start - interval '10 days', scheduled_end = scheduled_end - interval '10 days',
        check_in_at = check_in_at - interval '10 days', check_out_at = check_out_at - interval '10 days' where id = ${id}`),
    );
    const day = await json<MyDay>(await call(app(), "/me/day", host, { headers: asStaff(consultant) }));
    expect(day.person.id).toBe(consultant);
    expect(day.toSubmit.map((v) => v.id)).toContain(id);
    expect(day.visits.every((v) => v.staff.id === consultant && v.scheduledStart.day === day.today)).toBe(true);
    expect((await call(app(), "/me/day", host)).status).toBe(401);
  });

  it("VISIT-01 shows the drive, when to leave, a new address and this week's hours on the consultant's Today", async () => {
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    // A visit with this client last week, checked in, then the family moves.
    const { id: past } = await finished({ status: "in_progress", flagged: false });
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`update app.visits set scheduled_start = scheduled_start - interval '14 days', scheduled_end = scheduled_end - interval '14 days',
        check_in_at = check_in_at - interval '14 days', check_out_at = check_out_at - interval '14 days' where id = ${past}`),
    );
    const visit = await json<VisitDetail>(await book({ day: inDays(0), start: "23:00", end: "23:30" }));
    const [was] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ line: string | null; lat: number | null; lng: number | null; slat: number | null; slng: number | null }>(sql`select c.address_line as line, c.address_lat as lat, c.address_lng as lng, s.start_lat as slat, s.start_lng as slng
        from app.clients c, app.staff s where c.id = ${clientId} and s.id = ${consultant}`),
    );
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      await tx.execute(sql`update app.staff set start_lat = 36.73, start_lng = -119.79 where id = ${consultant}`);
      await tx.execute(sql`update app.clients set address_line = '22 New Street', address_lat = 36.81, address_lng = -119.79 where id = ${clientId}`);
    });
    const day = await json<MyDay>(await call(app(), "/me/day", host, { headers: asStaff(consultant) }));
    const drive = day.drives.find((d) => d.stopId === visit.id);
    // The straight-line estimate: about 7.2 miles, 17 minutes, so leave by 22:35 for 23:00.
    expect(drive).toMatchObject({ estimated: true, minutes: 17, leaveBy: "22:35", done: false });
    // Where the visit is: at home, the client's own address.
    expect(day.stops.find((s) => s.id === visit.id)).toMatchObject({ facility: null, address: { line: "22 New Street" } });
    expect(drive!.miles).toBeCloseTo(7.2, 0);
    expect(day.newAddress).toContain(visit.id);
    expect(day.week.minutes).toBeGreaterThanOrEqual(0);
    expect(day.week.booked).toBeGreaterThanOrEqual(30);
    expect(day.week.miles).toBeGreaterThanOrEqual(0);
    // Something is left to do today, so no later visit takes its place.
    expect(day.next).toBeNull();
    // The units left on the visit's authorization, as the field client page counts them; never the authorization number.
    const a = visit.authorization;
    expect(day.unitsLeft.find((u) => u.visitId === visit.id)).toEqual({
      visitId: visit.id,
      authorized: a.unitsAuthorized,
      left: Math.max(0, a.unitsAuthorized - a.unitsUsed),
      unitsPeriod: "month",
      unit: visit.service.unit,
      endDate: a.endDate,
    });
    // Only visits still to do: a checked-out visit's units are spent.
    const toDo = day.visits.filter((v) => v.status === "scheduled" || (v.status === "in_progress" && !v.checkOut)).map((v) => v.id);
    expect(day.unitsLeft.map((u) => u.visitId).sort()).toEqual(toDo.sort());
    expect(JSON.stringify(day.unitsLeft)).not.toContain(a.number);
    expect(leaveBy("08:00", 5)).toBe("07:50");
    expect(leaveBy("00:05", 30)).toBe("00:00");
    await send(`/visits/${visit.id}`, "PATCH", { status: "cancelled", cancelReason: "Test clean-up" });
    // Put the address and start point back for the tests after this one.
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      await tx.execute(sql`update app.staff set start_lat = ${was!.slat}, start_lng = ${was!.slng} where id = ${consultant}`);
      await tx.execute(sql`update app.clients set address_line = ${was!.line}, address_lat = ${was!.lat}, address_lng = ${was!.lng} where id = ${clientId}`);
    });
  });

  it("VISIT-15 lists the consultant's own clients and opens one with only what the field needs", async () => {
    const visit = await json<VisitDetail>(await book({ day: inDays(2), start: "06:00", end: "06:30" }));
    const list = await json<MyClientList>(await call(app(), "/me/clients", host, { headers: asStaff(consultant) }));
    const row: MyClientRow | undefined = list.items.find((k) => k.id === clientId);
    expect(row).toBeTruthy();
    expect(row!.nextVisit).not.toBeNull();
    // D-159: the list's columns: what is left on the authorization that ends first, and the BCBA by name. No numbers of the authorization, no UCI.
    expect(row).toHaveProperty("bcba");
    if (row!.service) expect(Object.keys(row!.service).sort()).toEqual(["authorized", "left", "name", "unit", "unitsPeriod"]);
    expect(JSON.stringify(row)).not.toMatch(/uci|rate|cents/i);
    const names = list.items.map((c) => `${c.firstName} ${c.lastName}`);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    const one = await json<MyClient>(await call(app(), `/me/clients/${clientId}`, host, { headers: asStaff(consultant) }));
    expect(one.client.id).toBe(clientId);
    // PLAT-10: the address as a map point for the small map, as numbers; null only when the address is not geocoded.
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const [g] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ lat: number | null; lng: number | null }>(sql`select address_lat::float8 as lat, address_lng::float8 as lng from app.clients where id = ${clientId}`));
    expect(one.home.point).toEqual(!g || g.lat === null || g.lng === null ? null : { lat: g.lat, lng: g.lng });
    expect(one.next?.visit.staff.id).toBe(consultant);
    const visits = await json<MyClientVisits>(await call(app(), `/me/clients/${clientId}/visits`, host, { headers: asStaff(consultant) }));
    expect(visits.coming.find((v) => v.id === visit.id)).toMatchObject({ mine: true, underWay: false });
    // Minimum necessary: no birth date and no authorization numbers.
    expect(JSON.stringify(one)).not.toMatch(/"dob"|"number"/);
    expect(one.units.every((u) => u.left >= 0)).toBe(true);
    // CRISIS-01: the BCBA to tell after a crisis, by name and work phone only, or null when nobody is assigned.
    expect(one.bcba === null || (typeof one.bcba.name === "string" && Object.keys(one.bcba).sort().join() === "name,phone")).toBe(true);
    // Someone who is not on the client's team and has no visit with them gets nothing.
    expect((await call(app(), `/me/clients/${clientId}`, host, { headers: asStaff(biller) })).status).toBe(404);
    expect((await call(app(), "/me/clients", host)).status).toBe(401);
    await send(`/visits/${visit.id}`, "PATCH", { status: "cancelled", cancelReason: "Test clean-up" });
  });

  it("VISIT-15 PLAT-08 keeps a visit today that is not done yet under the next visits, even after its booked end", async () => {
    // Booked for the first minutes of today: it has ended (or is about to), and nobody checked in.
    const today = await json<VisitDetail>(await book({ day: inDays(12), start: "05:01", end: "05:02" }));
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.visits set scheduled_start = ${`${inDays(0)} 00:01`}::timestamp at time zone app.viewer_zone(), scheduled_end = ${`${inDays(0)} 00:02`}::timestamp at time zone app.viewer_zone() where id = ${today.id}`));
    const one = await json<MyClient>(await call(app(), `/me/clients/${clientId}`, host, { headers: asStaff(consultant) }));
    expect(one.next?.visit.id).toBe(today.id);
    const visits = await json<MyClientVisits>(await call(app(), `/me/clients/${clientId}/visits`, host, { headers: asStaff(consultant) }));
    expect(visits.coming.map((v) => v.id)).toContain(today.id);
    await send(`/visits/${today.id}`, "PATCH", { status: "cancelled", cancelReason: "Test clean-up" });
  });

  it("VISIT-26 the consultant chooses a facility or another place on the service log, and cannot submit without one", async () => {
    const { id, tenantId } = await finished({ status: "in_progress", flagged: true });
    const path = `/visits/${id}/service-log/location`;
    const choose = (body: object, who = consultant, as = host) => call(app(), path, as, { method: "PUT", body: JSON.stringify(body), headers: asStaff(who) });
    const choice = async () => json<ServiceLogLocationChoice>(await call(app(), path, host, { headers: asStaff(consultant) }));
    const db = <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute<T>(q));
    const [open] = await db<{ id: string }>(sql`insert into app.facilities (name, type, address_line, city, zip) values ('Location Fixture House', 'group_home', '1 Test St', 'Fresno', '93701') returning id`);
    const [closed] = await db<{ id: string }>(sql`insert into app.facilities (name, type, address_line, city, zip, active) values ('Location Fixture Closed', 'group_home', '2 Test St', 'Fresno', '93701', false) returning id`);

    await db(sql`update app.visits set service_log_place = null where id = ${id}`);
    expect((await choice()).location).toBeNull();
    expect(await error(await submitVisit(id))).toMatch(/Choose the location/);
    expect(await error(await impactOf(id))).toMatch(/Choose the location/);

    const names = (await choice()).facilities.map((f) => f.name);
    expect(names).toContain("Location Fixture House");
    expect(names).not.toContain("Location Fixture Closed");
    expect((await choose({ place: "moon" })).status).toBe(400);
    expect(await error(await choose({ place: "facility" }))).toMatch(/Choose the facility/);
    expect(await error(await choose({ place: "facility", facilityId: closed!.id }))).toMatch(/active facilities/);
    expect(await error(await choose({ place: "office" }, peer))).toMatch(/Only Visit Consultant/);
    expect((await choose({ place: "office" }, consultant, "app.tk.localhost")).status).toBe(404);

    const facility = { id: open!.id, name: "Location Fixture House" };
    const at = await json<VisitDetail>(await choose({ place: "facility", facilityId: open!.id }));
    expect(at.serviceLogLocation).toEqual({ place: "facility", facility, detail: null });
    // Where the visit was booked, which the check-in is measured against, stays.
    expect(at).toMatchObject({ location: "home", facility: null });
    const phone = await json<VisitDetail>(await choose({ place: "telephone" }));
    expect(phone.serviceLogLocation).toEqual({ place: "telephone", facility: null, detail: null });

    expect((await json<VisitDetail>(await submitVisit(id))).serviceLogLocation).toEqual({ place: "telephone", facility: null, detail: null });
    expect(await error(await choose({ place: "office" }))).toMatch(/locked/);
  });

  it("VISIT-27 the consultant writes services performed and additional details until the visit is submitted", async () => {
    const { id, tenantId } = await finished({ status: "in_progress", flagged: true });
    const write = (body: object, who = consultant, as = host) => call(app(), `/visits/${id}/service-log/details`, as, { method: "PUT", body: JSON.stringify(body), headers: asStaff(who) });
    const words = { servicesPerformed: "Practised asking for a break.\nWaited two minutes.", additionalDetails: "Starts later next week.", answers: {} };
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.visits set services_performed = null where id = ${id}`));

    expect((await get<VisitDetail>(`/visits/${id}`)).serviceLogDetails).toEqual({ servicesPerformed: null, additionalDetails: null, answers: {} });
    // D-146: Services performed is never optional.
    expect(await error(await submitVisit(id))).toMatch(/Services performed/);
    expect(await error(await impactOf(id))).toMatch(/Services performed/);
    expect((await json<VisitDetail>(await write(words))).serviceLogDetails).toEqual(words);
    expect((await json<VisitDetail>(await write({ ...words, additionalDetails: "  " }))).serviceLogDetails).toEqual({ ...words, additionalDetails: null });
    expect((await write({ ...words, servicesPerformed: "a".repeat(4001) })).status).toBe(400);
    expect(await error(await write(words, peer))).toMatch(/Only Visit Consultant/);
    expect((await write(words, consultant, "app.tk.localhost")).status).toBe(404);

    expect((await json<VisitDetail>(await write(words))).serviceLogDetails).toEqual(words);
    expect((await json<VisitDetail>(await submitVisit(id))).serviceLogDetails).toEqual(words);
    expect(await error(await write({ servicesPerformed: "Changed", additionalDetails: null }))).toMatch(/locked/);

    // The audit trail says the words changed, never what they say.
    const trail = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ detail: string }>(sql`select detail::text as detail from app.audit_events where entity_id = ${id}`));
    expect(trail.some((e) => e.detail?.includes("serviceLogDetails"))).toBe(true);
    expect(trail.some((e) => e.detail?.includes("Practised"))).toBe(false);
  });

  it("VISIT-29 a community outing says where before the log is submitted, and a facility never does", async () => {
    const { id } = await finished({ status: "in_progress", flagged: true });
    const choose = (body: object) => call(app(), `/visits/${id}/service-log/location`, host, { method: "PUT", body: JSON.stringify(body), headers: asStaff(consultant) });
    expect((await json<VisitDetail>(await choose({ place: "community_outing" }))).serviceLogLocation).toEqual({ place: "community_outing", facility: null, detail: null });
    expect((await submitVisit(id)).status).toBe(400);
    expect((await choose({ place: "community_outing", detail: "x".repeat(121) })).status).toBe(400);
    expect((await json<VisitDetail>(await choose({ place: "community_outing", detail: " Woodward Park " }))).serviceLogLocation?.detail).toBe("Woodward Park");
    // Another kind of place drops the words.
    expect((await json<VisitDetail>(await choose({ place: "telephone", detail: "Woodward Park" }))).serviceLogLocation?.detail).toBeNull();
    await choose({ place: "community_outing", detail: "Woodward Park" });
    expect((await json<VisitDetail>(await submitVisit(id))).serviceLogLocation?.detail).toBe("Woodward Park");
  });

  it("VISIT-28 each service has a log form, Services performed can't leave it, and a submitted log keeps the version it used", async () => {
    const PATH = "/settings/service-log-templates";
    const form = async () => (await get<ServiceLogTemplatesPage>(PATH)).templates.find((x) => x.service === "crisis")!;
    const save = (fields: unknown[]) => send(`${PATH}/crisis`, "PUT", { fields });
    const all = await get<ServiceLogTemplatesPage>(PATH);
    expect(all.templates.length).toBeGreaterThan(1);
    const standard = await form();
    expect(standard).toMatchObject({ version: 0, fields: [{ key: "services_performed", required: true }, { key: "additional_details", required: false }] });

    const before = await finished({ status: "in_progress", flagged: true });
    expect((await json<VisitDetail>(await submitVisit(before.id))).serviceLogForm.version).toBe(0);

    const people = { key: "people", label: "People present", kind: "short_text", required: true };
    expect(await error(await save([people]))).toMatch(/can't be removed/);
    expect(await error(await save([...standard.fields, { key: "seen", label: "Behaviors", kind: "behaviors", required: false }]))).toMatch(/clinical note/);
    // The field that always stays keeps its name, its kind and its rule.
    const loose = { ...standard.fields[0], required: false };
    expect((await save([loose, ...standard.fields.slice(1), people])).status).toBe(200);
    expect(await form()).toMatchObject({ version: 1, fields: [{ key: "services_performed", required: true }, {}, people] });

    // The log already submitted reads on its own form; a new one asks the new question.
    // VISIT-34: and says a newer version is out.
    expect((await get<VisitDetail>(`/visits/${before.id}`)).serviceLogForm).toMatchObject({ version: 0, newest: 1 });
    expect((await get<VisitOptions>("/visits/options")).logForms.crisis.version).toBe(1);
    const { id } = await finished({ status: "in_progress", flagged: true });
    expect(await error(await submitVisit(id))).toMatch(/People present/);
    const write = (body: object) => call(app(), `/visits/${id}/service-log/details`, host, { method: "PUT", body: JSON.stringify(body), headers: asStaff(consultant) });
    expect((await write({ servicesPerformed: "Done", additionalDetails: null, answers: { people: 4 } })).status).toBe(400);
    await json<VisitDetail>(await write({ servicesPerformed: "Done", additionalDetails: null, answers: { people: "Mom" } }));
    expect(await json<VisitDetail>(await submitVisit(id))).toMatchObject({ serviceLogForm: { version: 1, newest: 1 }, serviceLogDetails: { answers: { people: "Mom" } } });

    // TEN-02: another agency has its own; a consultant can't change one.
    expect((await get<ServiceLogTemplatesPage>(PATH, "app.tk.localhost")).templates.find((x) => x.service === "crisis")!.version).toBe(0);
    expect((await call(app(), `${PATH}/crisis`, host, { method: "PUT", body: JSON.stringify({ fields: standard.fields }), headers: asStaff(consultant) })).status).toBe(403);
    expect((await save(standard.fields)).status).toBe(200);
  });

  it("VISIT-30 VISIT-37 a visit that is over keeps its typed times, always goes to review, and is never made twice by accident", async () => {
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const passed = await json<VisitDetail>(await book({ day: inDays(5), start: "09:00", end: "10:00" }));
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.visits set scheduled_start = scheduled_start - interval '8 days', scheduled_end = scheduled_end - interval '8 days' where id = ${passed.id}`));
    expect((await get<ApprovalList>("/approvals?view=todo")).items.map((v) => v.id)).toContain(passed.id);

    const details = { servicesPerformed: "Practised waiting.", additionalDetails: null, answers: {} };
    const visit = { clientId, authorizationId, staffId: consultant, day: inDays(-3), start: "09:05", end: "10:00", place: { place: "on_site" } };
    const put = (path: string, method: string, body: object, who?: string, as = host) => call(app(), path, as, { method, body: JSON.stringify(body), headers: { cookie: "tl_lang=en", ...(who ? asStaff(who) : {}) } });

    // The same person at the same time: the answer names the visit, and only "it is a different one" gets past it.
    const twice = await put("/visits", "POST", { ...visit, staffId: peer });
    expect(twice.status).toBe(409);
    expect((await json<ApiError>(twice)).error).toMatchObject({ code: "ALREADY_BOOKED", details: { visitId: passed.id, staff: { id: consultant }, start: { day: inDays(-3), time: "09:00" } } });
    expect((await put("/visits", "POST", { ...visit, staffId: peer, different: true })).status).toBe(201);

    // The booked visit nobody checked into takes its times on itself.
    expect((await put(`/visits/${passed.id}`, "PATCH", { start: "09:05", end: "10:00" }, peer)).status).toBeGreaterThanOrEqual(400);
    expect((await put(`/visits/${passed.id}`, "PATCH", { start: "09:05", end: "10:00" }, undefined, "app.tk.localhost")).status).toBeGreaterThanOrEqual(400);
    const typed = await json<VisitDetail>(await put(`/visits/${passed.id}`, "PATCH", { start: "09:05", end: "10:00", place: visit.place, different: true }));
    expect(typed).toMatchObject({ id: passed.id, status: "in_progress", verification: "flagged", checkInMethod: "typed", serviceLogLocation: { place: "on_site" } });
    expect(typed.flags.map((f) => f.code)).toContain("TIMES_TYPED");

    // The office finishes and submits one with typed times; a log with nothing on it is refused.
    const submit = (id: string, who?: string) => call(app(), `/visits/${id}/submit`, host, { method: "POST", headers: { cookie: "tl_lang=en", ...(who ? asStaff(who) : {}) } });
    expect(await error(await submit(passed.id))).toMatch(/Services performed/);
    expect(await error(await put(`/visits/${passed.id}`, "PATCH", { day: inDays(2), different: true }))).toMatch(/already happened/);
    await json<VisitDetail>(await put(`/visits/${passed.id}`, "PATCH", { details, different: true }));
    expect((await submit(passed.id, peer)).status).toBeGreaterThanOrEqual(400);
    expect(await json<VisitDetail>(await submit(passed.id))).toMatchObject({ status: "submitted", serviceLogDetails: { servicesPerformed: "Practised waiting." } });
    expect((await get<ApprovalList>("/approvals")).items.map((v) => v.id)).toContain(passed.id);

    // Nobody booked this one. Its consultant adds it, writes the log and submits it.
    const added = await put("/visits", "POST", { ...visit, start: "13:00", end: "14:00" }, consultant);
    expect(added.status).toBe(201);
    const mine = await json<VisitDetail>(added);
    expect(mine).toMatchObject({ status: "in_progress", checkInMethod: "typed" });
    expect((await put(`/visits/${mine.id}/service-log/details`, "PUT", details, consultant)).status).toBe(200);
    expect((await json<VisitDetail>(await submitVisit(mine.id))).status).toBe("submitted");
  });

  it("VISIT-37 a booked visit has its service log from the start: its location and words can wait, or be written before the visit", async () => {
    const details = { servicesPerformed: "Plan: practise waiting.", additionalDetails: null, answers: {} };
    const made = await json<VisitDetail>(await book({ day: inDays(9), start: "05:00", end: "06:00", location: undefined, place: { place: "community_outing", detail: "Tower Market" }, details }));
    expect(made).toMatchObject({ status: "scheduled", location: "community", serviceLogLocation: { place: "community_outing", detail: "Tower Market" }, serviceLogDetails: { servicesPerformed: "Plan: practise waiting." } });
    const change = async (body: object) => json<VisitDetail>(await send(`/visits/${made.id}`, "PATCH", { acknowledge: true, ...body }));
    expect(await change({ place: { place: "home" }, details: { ...details, servicesPerformed: null } })).toMatchObject({ location: "home", serviceLogLocation: { place: "home" }, serviceLogDetails: { servicesPerformed: null } });
    // A phone call is not at the home: the consultant is not sent there.
    expect(await change({ place: { place: "telephone" } })).toMatchObject({ location: "community", serviceLogLocation: { place: "telephone" } });
    expect((await submitVisit(made.id)).status).toBe(400);
    expect((await send(`/visits/${made.id}`, "PATCH", { clientId: randomUUID(), authorizationId })).status).toBe(400);
    expect((await send(`/visits/${made.id}`, "PATCH", { status: "cancelled", cancelReason: "Test" })).status).toBe(200);
  });

  it("VISIT-26 VISIT-10 a visit booked at a facility starts with that facility, and submitting writes it down", async () => {
    const { id, tenantId } = await finished({ status: "in_progress", flagged: true });
    const db = <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) => withTenant(t.app.db, { tenantId }, (tx) => tx.execute<T>(q));
    const [f] = await db<{ id: string }>(sql`insert into app.facilities (name, type, address_line, city, zip) values ('Booked Fixture House', 'group_home', '3 Test St', 'Fresno', '93701') returning id`);
    await db(sql`update app.visits set service_log_place = null, location_type = 'facility', facility_id = ${f!.id} where id = ${id}`);
    const location = { place: "facility", facility: { id: f!.id, name: "Booked Fixture House" }, detail: null };
    expect((await get<VisitDetail>(`/visits/${id}`)).serviceLogLocation).toEqual(location);
    expect((await json<VisitDetail>(await submitVisit(id))).serviceLogLocation).toEqual(location);
    const [row] = await db<{ place: string; facility: string }>(sql`select service_log_place as place, service_log_facility_id::text as facility from app.visits where id = ${id}`);
    expect(row).toEqual({ place: "facility", facility: f!.id });
  });

  it("VISIT-07 does not show or change another agency's note", async () => {
    const { id } = await finished({ status: "in_progress", flagged: false });
    const tk = "app.tk.localhost";
    expect((await call(app(), `/visits/${id}/note`, tk)).status).toBe(404);
    // TEN-02: this agency's consultant is nobody on another agency's address.
    expect((await putNote(id, {}, consultant, tk)).status).toBe(404);
    expect((await submitNote(id, consultant, tk)).status).toBe(404);
    expect((await submitVisit(id, consultant, tk)).status).toBe(404);
    const tkDay = await call(app(), "/me/day", tk, { headers: asStaff(consultant) });
    expect(tkDay.status).toBe(401);
  });

  /** VISIT-08: behavior counts during a visit, for the targets in the client's final plan. */
  const putBehavior = (id: string, items: object[], who = consultant, as = host) =>
    call(app(), `/visits/${id}/behavior`, as, { method: "PUT", body: JSON.stringify({ items }), headers: asStaff(who) });
  const finalPlan = async (tenantId: string) =>
    withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.plans (client_id, template_id, type, title, version, status, sections, content, sent_at, final_at)
        select ${clientId}, id, 'crisis', 'Behavior plan', 1, 'final',
          '[{"key":"targets","title":"Target behaviors","kind":"rows","targets":true}]'::jsonb,
          '{"targets":[{"label":"Elopement"},{"label":"Hitting"}]}'::jsonb, now(), now()
        from app.plan_templates where type = 'crisis'
        on conflict do nothing`),
    );

  it("VISIT-08 counts and times the plan's target behaviors during the visit, and keeps a zero", async () => {
    const booked = await json<VisitDetail>(await book({ day: inDays(7), start: "06:00", end: "06:45" }));
    const { id, tenantId } = await finished({ status: "in_progress", flagged: false });
    await finalPlan(tenantId);
    expect(await error(await putBehavior(booked.id, []))).toMatch(/Check in/);

    const mine = await json<MyVisit>(await call(app(), `/me/visits/${id}`, host, { headers: asStaff(consultant) }));
    expect(mine.behaviors).toEqual([{ behavior: "Elopement", count: 0, seconds: 0 }, { behavior: "Hitting", count: 0, seconds: 0 }]);
    expect((await get<VisitDetail>(`/visits/${id}`)).behaviors).toEqual([]);

    const saved = await json<VisitBehavior>(await putBehavior(id, [{ behavior: "Elopement", count: 3, seconds: 95 }, { behavior: "Hitting", count: 0, seconds: 0 }]));
    expect(saved.items).toEqual([{ behavior: "Elopement", count: 3, seconds: 95 }, { behavior: "Hitting", count: 0, seconds: 0 }]);
    // A second save replaces the first.
    await putBehavior(id, [{ behavior: "Elopement", count: 4, seconds: 95 }, { behavior: "Hitting", count: 1, seconds: 0 }]);
    expect((await get<VisitDetail>(`/visits/${id}`)).behaviors).toEqual([{ behavior: "Elopement", count: 4, seconds: 95 }, { behavior: "Hitting", count: 1, seconds: 0 }]);

    // The log says that behaviors were counted, never which ones.
    const [entry] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: object }>(sql`select detail from app.audit_events where entity_id = ${id} and detail ? 'behavior' order by at desc limit 1`),
    );
    expect(entry!.detail).toEqual({ behavior: true, counted: 2 });
  });

  it("VISIT-08 refuses a behavior not in the plan, a bad count, another person, and a submitted note", async () => {
    const { id, tenantId } = await finished({ status: "in_progress", flagged: false });
    await finalPlan(tenantId);
    expect(await error(await putBehavior(id, [{ behavior: "Spitting", count: 1, seconds: 0 }]))).toMatch(/not a target behavior/);
    expect(await error(await putBehavior(id, [{ behavior: "Hitting", count: -1, seconds: 0 }]))).toMatch(/whole number/);
    expect(await error(await putBehavior(id, [{ behavior: "Hitting", count: 1, seconds: 1.5 }]))).toMatch(/whole number/);
    expect(await error(await putBehavior(id, [{ behavior: "Hitting", count: 1, seconds: 0 }, { behavior: "Hitting", count: 2, seconds: 0 }]))).toMatch(/twice/);
    expect(await error(await putBehavior(id, [{ behavior: "Hitting", count: 1, seconds: 0 }], peer))).toMatch(/Only the consultant/);
    expect((await putBehavior(id, [], consultant, "app.tk.localhost")).status).toBe(404);

    // D-140: the counts go with the note, so they stay open after the visit is submitted and lock with the note.
    await submitVisit(id);
    expect((await putBehavior(id, [{ behavior: "Hitting", count: 1, seconds: 0 }])).status).toBe(200);
    await putNote(id, {});
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.individual_notes set submitted_at = now(), submitted_by = ${consultant} where visit_id = ${id}`));
    expect(await error(await putBehavior(id, [{ behavior: "Hitting", count: 2, seconds: 0 }]))).toMatch(/locked/);
  });

  /** VISIT-02, VISIT-05: check-in and check-out. A card for the fixture client, its address on the map. */
  const TOKEN = "CARDTOKENFORVISITFIXTUREAB";
  const OLD_TOKEN = "OLDCARDTOKENFORVISITFIXTUR";
  const HOME = { lat: 36.33, lng: -119.29 };
  const near = (m: number, accuracyMeters = 12) => ({ lat: HOME.lat + m / 111_195, lng: HOME.lng, accuracyMeters });
  let carded = false;
  let nowSlot = 0;
  /** A visit booked to start five minutes ago, as the consultant arrives. */
  const bookNow = async () => {
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    if (!carded) {
      carded = true;
      await withTenant(t.app.db, { tenantId }, async (tx) => {
        await tx.execute(sql`update app.clients set address_lat = ${HOME.lat}, address_lng = ${HOME.lng} where id = ${clientId}`);
        await tx.execute(sql`update app.staff set start_lat = ${HOME.lat + 0.03}, start_lng = ${HOME.lng}, commute_miles = 1 where id = ${consultant}`);
        // The client got a card when added (CLIENT-04); these fixed ones take its place.
        await tx.execute(sql`update app.cards set deactivated_at = now(), deactivated_reason = 'reissued' where client_id = ${clientId} and deactivated_at is null`);
        await tx.execute(sql`insert into app.cards (client_id, token, short_code, deactivated_at, deactivated_reason)
          values (${clientId}, ${OLD_TOKEN}, 'DE-OLD1', now(), 'reissued'), (${clientId}, ${TOKEN}, 'DE-AB12', null, null)`);
      });
    }
    nowSlot += 1;
    const hour = String(7 + nowSlot).padStart(2, "0");
    const visit = await json<VisitDetail>(await book({ day: inDays(8), start: `${hour}:00`, end: `${hour}:45` }));
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`update app.visits set scheduled_start = now() - interval '5 minutes', scheduled_end = now() + interval '55 minutes' where id = ${visit.id}`),
    );
    return { id: visit.id, tenantId };
  };
  const checkIn = (id: string, body: object, who: string | null = consultant, as = host) =>
    call(app(), `/visits/${id}/check-in`, as, {
      method: "POST",
      body: JSON.stringify({ deviceTime: new Date().toISOString(), ...body }),
      headers: who ? asStaff(who) : {},
    });
  const checkOut = (id: string, body: object = {}, who = consultant) =>
    call(app(), `/visits/${id}/check-out`, host, {
      method: "POST",
      body: JSON.stringify({ point: near(20), deviceTime: new Date().toISOString(), ...body }),
      headers: asStaff(who),
    });

  it("VISIT-02 VISIT-04 checks in with the client's card at the address as verified, and checks out with the units worked out", async () => {
    // Earlier settings tests change the mileage rules; this one counts from home, less the commute.
    await send("/settings/rules", "PATCH", { mileageStart: "home", mileageDeductCommute: true, mileageFlagPercent: 10 });
    const { id, tenantId } = await bookNow();
    const before = await json<MyVisit>(await call(app(), `/me/visits/${id}`, host, { headers: asStaff(consultant) }));
    expect((await call(app(), `/me/visits/${id}`, host, { headers: asStaff(biller) })).status).toBe(404);
    expect(before.addressOnMap).toBe(true);
    expect(before.minutesFromStart).toBeGreaterThanOrEqual(4);
    expect(before.minutesSoFar).toBeNull();

    const res = await checkIn(id, { method: "qr", token: TOKEN, point: near(40) });
    expect(res.status).toBe(200);
    const inVisit = await json<VisitDetail>(res);
    expect(inVisit).toMatchObject({ status: "in_progress", verification: "verified", flags: [], checkInMethod: "qr", checkInCard: "DE-AB12" });
    // EXP-01: the day's first trip starts at the person's start point, less their usual commute.
    expect(inVisit.trip).toMatchObject({ from: "home", estimated: true, commuteMiles: 1 });
    expect(inVisit.trip!.calculatedMiles).toBeCloseTo(inVisit.trip!.roadMiles! - 1, 1);
    expect(inVisit.trip!.claimedMiles).toBe(inVisit.trip!.calculatedMiles);
    // A retry after a dropped connection changes nothing.
    expect((await json<VisitDetail>(await checkIn(id, { method: "qr", token: TOKEN, point: near(40) }))).checkIn).toEqual(inVisit.checkIn);

    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.visits set check_in_at = now() - interval '50 minutes' where id = ${id}`));
    const page = await json<MyVisit>(await call(app(), `/me/visits/${id}`, host, { headers: asStaff(consultant) }));
    expect(page.minutesSoFar).toBe(50);
    const out = await json<VisitDetail>(await checkOut(id));
    expect(out.status).toBe("in_progress");
    expect(out.verification).toBe("verified");
    expect(out.units).toBe(unitsFor(50, out.service.unit));

    // EXP-01: with no road distance (no start point on the map), the miles typed for the first trip from home are the whole drive: the usual commute comes off them.
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.trips set road_miles = null, calculated_miles = null, commute_miles = 0, claimed_miles = 0 where visit_id = ${id}`));
    const typed = (body: object) => call(app(), `/visits/${id}/mileage`, host, { method: "PUT", body: JSON.stringify(body), headers: asStaff(consultant) });
    const less = await json<VisitDetail>(await typed({ claimedMiles: 26, reason: "Trip meter, home to the visit" }));
    expect(less.trip).toMatchObject({ roadMiles: null, commuteMiles: 1, claimedMiles: 25 });
    expect(less.flags).toContainEqual({ code: "MILEAGE_EDITED", workedOutMiles: null, claimedMiles: 25 });
    // Never below zero, and nothing comes off when the agency's rule is off.
    expect((await json<VisitDetail>(await typed({ claimedMiles: 0.5, reason: "Next door" }))).trip).toMatchObject({ commuteMiles: 0.5, claimedMiles: 0 });
    await send("/settings/rules", "PATCH", { mileageDeductCommute: false });
    expect((await json<VisitDetail>(await typed({ claimedMiles: 26, reason: "Trip meter, home to the visit" }))).trip).toMatchObject({ commuteMiles: 0, claimedMiles: 26 });
    await send("/settings/rules", "PATCH", { mileageDeductCommute: true });
  });

  it("VISIT-02 VISIT-03 a location reading that can't be used never stops a check-in or check-out: it is flagged as no location", async () => {
    const bad = [
      { ...near(20), accuracyMeters: 250_000 },
      { ...near(20), accuracyMeters: null },
    ];
    for (const point of bad) {
      const { id } = await bookNow();
      const res = await checkIn(id, { method: "qr", token: TOKEN, point });
      expect(res.status, JSON.stringify(point)).toBe(200);
      expect(await json<VisitDetail>(res)).toMatchObject({ status: "in_progress", verification: "flagged", flags: [{ code: "NO_LOCATION" }], checkInAccuracyMeters: null });
      expect((await checkOut(id, { point })).status, JSON.stringify(point)).toBe(200);
    }
  });

  it("VISIT-01 puts the day's check-in points on the map with initials only (D-47)", async () => {
    const { id } = await bookNow();
    expect((await checkIn(id, { method: "qr", token: TOKEN, point: near(40) })).status).toBe(200);
    const map = await get<VisitMap>(`/visits/map?staff=${consultant}`);
    expect(map.day).toBe(agencyToday());
    const pin = map.pins.find((p) => p.id === id)!;
    expect(pin).toMatchObject({ initials: "V.F.", state: "in_progress", location: "home", staff: { id: consultant, name: "Visit Consultant" } });
    expect(pin.lat).toBeCloseTo(near(40).lat, 5);
    expect(pin.checkIn).toMatch(/^\d{2}:\d{2}$/);
    // Never the client's name.
    expect(JSON.stringify(map)).not.toMatch(/Visita|Fixture/);
    expect((await get<VisitMap>("/visits/map?region=Nowhere")).pins).toEqual([]);
  });

  it("VISIT-06 sends what the phone saved offline in order, at the time it happened, and a second send changes nothing", async () => {
    const { id } = await bookNow();
    const sync = (body: object, who = consultant) =>
      call(app(), "/sync/batch", host, { method: "POST", body: JSON.stringify(body), headers: asStaff(who) });
    const min = 60_000;
    // The phone's clock is 10 minutes slow. It checked in 4 minutes ago and out 1 minute ago, by the server's clock.
    const phone = (msAgo: number) => new Date(Date.now() - 10 * min - msAgo).toISOString();
    const batch = {
      deviceNow: phone(0),
      items: [
        { id: crypto.randomUUID(), kind: "check_in", visitId: id, at: phone(4 * min), body: { method: "manual", reason: "card_missing", point: near(20), deviceTime: phone(4 * min) } },
        { id: crypto.randomUUID(), kind: "note", visitId: id, at: phone(3 * min), body: { answers: {} } },
        { id: crypto.randomUUID(), kind: "check_out", visitId: id, at: phone(1 * min), body: { point: near(20), deviceTime: phone(1 * min) } },
      ],
    };
    expect((await sync(batch, "")).status).toBe(401);
    const first = await json<{ results: SyncItemResult[] }>(await sync(batch));
    expect(first.results.map((r) => r.status)).toEqual(["sent", "sent", "sent"]);

    const v = await get<VisitDetail>(`/visits/${id}`);
    expect(v.offline).toBe(true);
    expect(v.checkOut).not.toBeNull();
    // Each is recorded at the moment it happened, and the slow clock is flagged.
    const clock = v.flags.find((f) => f.code === "CLOCK_SKEW");
    expect(clock?.minutes).toBe(-10);
    expect(v.units).toBe(unitsFor(3, v.service.unit));

    const again = await json<{ results: SyncItemResult[] }>(await sync(batch));
    expect(again.results.map((r) => r.status)).toEqual(["sent", "sent", "sent"]);
    expect((await get<VisitDetail>(`/visits/${id}`)).checkOut).toEqual(v.checkOut);

    // Too old, or after the phone's time now: refused with why. A replay header from outside is ignored.
    const late = await bookNow();
    const refused = await json<{ results: SyncItemResult[] }>(
      await sync({
        deviceNow: new Date().toISOString(),
        items: [
          { id: crypto.randomUUID(), kind: "check_in", visitId: late.id, at: new Date(Date.now() - 8 * 86_400_000).toISOString(), body: { method: "manual", reason: "other", point: null, deviceTime: new Date().toISOString() } },
          { id: crypto.randomUUID(), kind: "check_in", visitId: late.id, at: new Date(Date.now() + 5 * min).toISOString(), body: { method: "manual", reason: "other", point: null, deviceTime: new Date().toISOString() } },
        ],
      }),
    );
    expect(refused.results.map((r) => r.status)).toEqual(["refused", "refused"]);
    expect(refused.results[0]!.error).toMatch(/more than 7 days/);
    // VISIT-11: a code the phone shows in its own language.
    expect(refused.results.map((r) => r.code)).toEqual(["TOO_OLD", "FUTURE_TIME"]);
    expect(first.results.every((r) => r.code === null)).toBe(true);
    const spoofed = await call(app(), `/visits/${late.id}/check-in`, host, {
      method: "POST",
      body: JSON.stringify({ method: "manual", reason: "other", point: near(20), deviceTime: new Date().toISOString() }),
      headers: { ...asStaff(consultant), "x-tendline-replay": "guess 2020-01-01T00:00:00Z" },
    });
    expect((await json<VisitDetail>(spoofed)).offline).toBe(false);
  });

  it("VISIT-04 VISIT-05 VISIT-02 flags a manual check-in with its reason, the failed check named and the distance, tells Operations to print a missing visit code again, and refuses another person, another day and no reason", async () => {
    const { id } = await bookNow();
    expect((await checkIn(id, { method: "manual", reason: "card_missing", point: near(20) }, null)).status).toBe(401);
    expect(await error(await checkIn(id, { method: "manual", reason: "card_missing", point: near(20) }, peer))).toMatch(/Only Visit Consultant/);
    expect((await checkIn(id, { method: "manual", point: near(20) })).status).toBe(400);
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const ops = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ id: string }>(sql`select id from app.staff where active and 'operations' = any(roles)`));
    expect(ops.length).toBeGreaterThan(0);
    const reprints = async (staffId: string) =>
      (await json<NotificationList>(await call(app(), "/me/notifications", host, { headers: { "x-tendline-dev-staff": staffId } }))).items.filter((n) => n.kind === "card_reprint_needed");
    const opsBefore = new Map<string, number>();
    for (const o of ops) opsBefore.set(o.id, (await reprints(o.id)).length);
    const manual = await json<VisitDetail>(await checkIn(id, { method: "manual", reason: "card_missing", note: "Binder left at school", point: near(380) }));
    expect(manual.verification).toBe("flagged");
    expect(manual.flags.map((f) => f.code)).toEqual(["MANUAL_CHECKIN", "OUTSIDE_RADIUS"]);
    expect(manual.flags[1]!.meters).toBeGreaterThanOrEqual(379);
    expect(manual.flags[1]!.meters).toBeLessThanOrEqual(381);
    expect(manual).toMatchObject({ checkInMethod: "manual", manualReasonCode: "card_missing", manualReason: "Binder left at school", checkInCard: null });
    // VISIT-02: the record shows the same distance the check measured, and none yet for check-out.
    expect(Math.abs(manual.checkInMeters! - 380)).toBeLessThanOrEqual(1);
    expect(manual.checkOutMeters).toBeNull();

    // VISIT-05: each check-in by hand for a missing binder tells every active Operations person to print the code again, on the client's visit code page.
    for (const [o, before] of opsBefore) {
      const notices = await reprints(o);
      expect(notices).toHaveLength(before + 1);
      expect(notices[0]!.href).toBe(`/individuals/${manual.client.id}/visit-code`);
      // CLIENT-01: Operations sees every client by full name.
      expect(notices[0]!.subject).toBe("Fixture, Visita");
    }
    expect(await reprints(consultant)).toEqual([]);

    const tomorrow = await json<VisitDetail>(await book({ day: inDays(1), start: "18:00", end: "18:45" }));
    expect(await error(await checkIn(tomorrow.id, { method: "manual", reason: "other", point: near(20) }))).toMatch(/booked for/);
    expect(await error(await checkOut(tomorrow.id))).toMatch(/Check in before/);
  });

  it("VISIT-03 APPR-02 saves where a visit was checked in as a community place; check-ins near it pass until it is removed", async () => {
    const save = (id: string, name: string) => call(app(), `/visits/${id}/save-place`, host, { method: "POST", body: JSON.stringify({ name }) });
    const away = (await bookNow()).id;
    const first = await json<VisitDetail>(await checkIn(away, { method: "qr", token: TOKEN, point: near(2000) }));
    expect(first.flags.map((f) => f.code)).toEqual(["OUTSIDE_RADIUS"]);
    expect((await save(away, "x")).status).toBe(400);
    expect((await save(away, "Lincoln Park")).status).toBe(200);
    expect(await error(await save(away, "Park again"))).toMatch(/already saved as Lincoln Park/);
    const record = await json<ClientDetail>(await call(app(), `/clients/${clientId}`, host));
    expect(record.places).toEqual([{ id: expect.any(String), name: "Lincoln Park", savedOn: expect.any(String), savedBy: null }]);

    // The next visit there passes the location check.
    const next = (await bookNow()).id;
    const passed = await json<VisitDetail>(await checkIn(next, { method: "qr", token: TOKEN, point: near(2060) }));
    expect(passed.flags).toEqual([]);
    expect(passed.verification).toBe("verified");

    // Removed, the place is flagged again.
    const removed = await json<ClientDetail>(await call(app(), `/clients/${clientId}/places/${record.places[0]!.id}`, host, { method: "DELETE" }));
    expect(removed.places).toEqual([]);
    const later = (await bookNow()).id;
    expect((await json<VisitDetail>(await checkIn(later, { method: "qr", token: TOKEN, point: near(2060) }))).flags.map((f) => f.code)).toEqual(["OUTSIDE_RADIUS"]);

    // The audit rows say a place was saved and removed, never its name.
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: unknown }>(sql`select detail from app.audit_events where entity = 'client' and entity_id = ${clientId} and detail ? 'place'`),
    );
    expect(rows.map((r) => (r.detail as { place: string }).place).sort()).toEqual(["removed", "saved"]);
    expect(JSON.stringify(rows)).not.toContain("Lincoln");
  });

  it("VISIT-02 flags a replaced visit code, a phone with no location and a wrong clock, and refuses any other code", async () => {
    const { id } = await bookNow();
    expect(await error(await checkIn(id, { method: "qr", token: "ZZZZZZZZZZZZZZZZZZZZZZZZZZ", point: near(20) }))).toMatch(/isn't one of this agency's visit codes/);
    expect((await checkIn(id, { method: "qr", token: "not-a-token", point: near(20) })).status).toBe(400);
    const skewed = new Date(Date.now() + 10 * 60_000).toISOString();
    const v = await json<VisitDetail>(await checkIn(id, { method: "qr", token: OLD_TOKEN, point: null, deviceTime: skewed }));
    expect(v.flags.map((f) => f.code)).toEqual(["CARD_INACTIVE", "NO_LOCATION", "CLOCK_SKEW"]);
    // Check-out adds the visit's length, and does not repeat a flag from check-in.
    const out = await json<VisitDetail>(await checkOut(id, { point: null }));
    expect(out.flags.map((f) => f.code)).toEqual(["CARD_INACTIVE", "NO_LOCATION", "CLOCK_SKEW", "DURATION_UNUSUAL"]);

    // Every active Operations person hears about the turned-off card at once, about the visit only.
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const ops = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ id: string }>(sql`select id from app.staff where active and 'operations' = any(roles)`),
    );
    expect(ops.length).toBeGreaterThan(0);
    for (const o of ops) {
      const list = await json<NotificationList>(await call(app(), "/me/notifications", host, { headers: { "x-tendline-dev-staff": o.id } }));
      const notice = list.items.filter((n) => n.kind === "card_inactive_scan" && n.href === `/visits/${id}`);
      expect(notice).toHaveLength(1);
      // CLIENT-01: Operations sees every client by full name.
      expect(notice[0]!.subject).toMatch(/^[^,]+, [^,]+$/);
    }
    const mine = await json<NotificationList>(await call(app(), "/me/notifications", host, { headers: { "x-tendline-dev-staff": consultant } }));
    expect(mine.items.some((n) => n.kind === "card_inactive_scan")).toBe(false);
  });

  it("EXP-01 EXP-02 records the trip from the visit before, and takes different miles only with a reason", async () => {
    const first = await bookNow();
    await checkIn(first.id, { method: "qr", token: TOKEN, point: near(30) });
    const { id } = await bookNow();
    const v = await json<VisitDetail>(await checkIn(id, { method: "qr", token: TOKEN, point: near(2030) }));
    expect(v.trip).toMatchObject({ from: "visit", fromClient: { firstName: "Visita", lastName: "Fixture" }, commuteMiles: 0 });
    const worked = v.trip!.calculatedMiles!;
    expect(worked).toBeGreaterThan(1.4);
    expect(worked).toBeLessThan(1.8);
    if (v.trip!.rateMills) expect(v.trip!.amountCents).toBe(Math.round((worked * v.trip!.rateMills) / 10));

    const claim = (body: object, who = consultant) =>
      call(app(), `/visits/${id}/mileage`, host, { method: "PUT", body: JSON.stringify(body), headers: asStaff(who) });
    expect(await error(await claim({ claimedMiles: 4.2 }))).toMatch(/reason/);
    expect(await error(await claim({ claimedMiles: 4.2, reason: "Detour" }, peer))).toMatch(/Only Visit Consultant/);
    const edited = await json<VisitDetail>(await claim({ claimedMiles: 4.2, reason: "Road closed on Shaw Ave" }));
    expect(edited.trip).toMatchObject({ claimedMiles: 4.2, editReason: "Road closed on Shaw Ave" });
    // The trip ended 2 km from the address, so the visit is flagged OUTSIDE_RADIUS already.
    expect(v.flags.map((f) => f.code)).toEqual(["OUTSIDE_RADIUS"]);
    expect(edited.flags).toContainEqual({ code: "MILEAGE_EDITED", workedOutMiles: worked, claimedMiles: 4.2 });
    // Going back to the worked-out miles needs no reason, and takes the mileage flag off.
    const back = await json<VisitDetail>(await claim({ claimedMiles: worked }));
    expect(back.trip).toMatchObject({ claimedMiles: worked, editReason: null });
    expect(back.flags.map((f) => f.code)).toEqual(["OUTSIDE_RADIUS"]);
    // A change inside the agency's percent keeps its reason but does not flag.
    const small = await json<VisitDetail>(await claim({ claimedMiles: worked + 0.1, reason: "Parked down the street" }));
    expect(small.flags.map((f) => f.code)).toEqual(["OUTSIDE_RADIUS"]);
  });

  it("VISIT-02 does not show or check into another agency's visit", async () => {
    const { id } = await bookNow();
    const tk = "app.tk.localhost";
    // TEN-02: this agency's consultant is nobody on another agency's address.
    expect((await call(app(), `/me/visits/${id}`, tk, { headers: asStaff(consultant) })).status).toBe(401);
    expect((await checkIn(id, { method: "qr", token: TOKEN, point: near(20) }, consultant, tk)).status).toBe(401);
    const claim = await call(app(), `/visits/${id}/mileage`, tk, { method: "PUT", body: JSON.stringify({ claimedMiles: 3, reason: "x" }), headers: asStaff(consultant) });
    expect(claim.status).toBe(401);
  });

  it("VISIT-01 does not show, list or change another agency's visit", async () => {
    const visit = await json<VisitDetail>(await book({ day: inDays(4) }));
    const tk = "app.tk.localhost";
    expect((await call(app(), `/visits/${visit.id}`, tk)).status).toBe(404);
    expect((await send(`/visits/${visit.id}`, "PATCH", { status: "cancelled", cancelReason: "x" }, tk)).status).toBe(404);
    expect((await get<VisitList>(`/visits?day=${inDays(4)}`, tk)).items.map((v) => v.id)).not.toContain(visit.id);
    expect((await send("/visits", "POST", { clientId, authorizationId, staffId: consultant, day: inDays(5), start: "09:00", end: "10:00", location: "home" }, tk)).status).toBe(400);
  });
});

describe("plans (CLIENT-02, CLIENT-03)", () => {
  const host = "app.demo.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const send = (path: string, method: string, body: object, as = host) => call(app(), path, as, { method, body: JSON.stringify(body) });
  const get = async <T>(path: string, as = host) => json<T>(await call(app(), path, as));
  const agencyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

  let clientId: string;
  let n = 0;
  beforeAll(async () => {
    const centers = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items;
    const bcba = await json<StaffDetail>(
      await send("/staff", "POST", { name: "Plan Test BCBA", email: "plan.bcba@demo.example.test", roles: ["bcba"], title: "BCBA" }),
    );
    const client = await json<ClientDetail>(
      await send("/clients", "POST", { firstName: "Plana", lastName: "Fixture", dob: "2014-05-01", regionalCenterId: centers[0]!.id, services: ["crisis"], bcbaId: bcba.id }),
    );
    clientId = client.id;
  });
  const fresh = async () => {
    n += 1;
    const centers = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items;
    const c = await json<ClientDetail>(
      await send("/clients", "POST", { firstName: `Plan${n}`, lastName: "Fixture", dob: "2014-05-01", regionalCenterId: centers[0]!.id, services: ["crisis"] }),
    );
    return c.id;
  };
  const filled = async (planId: string) => {
    await send(`/plans/${planId}`, "PATCH", { key: "triggers", value: ["Loud rooms", " ", "Waiting"] });
    await send(`/plans/${planId}`, "PATCH", { key: "deescalation", value: [{ title: "Give space", do: "Step back", say: "I'm here" }] });
    return json<PlanDetail>(await send(`/plans/${planId}`, "PATCH", { key: "when_to_call", value: [{ label: "Crisis line", detail: "After 15 minutes" }] }));
  };

  it("CLIENT-03 lists only this agency's templates, from its own folder", async () => {
    const demo = (await get<{ items: PlanTemplate[] }>("/plan-templates")).items;
    const tk = (await get<{ items: PlanTemplate[] }>("/plan-templates", "app.tk.localhost")).items;
    expect(demo.find((x) => x.type === "crisis")?.name).toBe("Safety plan");
    expect(tk.find((x) => x.type === "crisis")?.name).toBe("Crisis Prevention & Intervention Plan");
    expect(demo.map((x) => x.type)).not.toContain("fbs");
  });

  it("CLIENT-02 starts a draft from the template, with the client's BCBA to sign", async () => {
    const res = await send("/plans", "POST", { clientId, type: "crisis" });
    expect(res.status).toBe(201);
    const plan = await json<PlanDetail>(res);
    expect(plan).toMatchObject({ version: 1, status: "draft", title: "Safety plan" });
    expect(plan.sections.map((s) => s.key)).toEqual(["triggers", "deescalation", "when_to_call"]);
    expect(plan.signers.map((s) => [s.role, s.name])).toEqual([["bcba", "Plan Test BCBA"]]);
    expect(plan.suggestedSigners).toEqual(["bcba", "guardian"]);
    // One open version per client and type.
    expect((await send("/plans", "POST", { clientId, type: "crisis" })).status).toBe(400);
    // A type the agency has no template for.
    expect((await send("/plans", "POST", { clientId, type: "fbs" })).status).toBe(400);
  });

  it("CLIENT-02 checks each section's words against its kind, and drops empty lines", async () => {
    const plan = (await get<PlanList>("/plans?view=drafts")).items.find((p) => p.client.id === clientId)!;
    const after = await filled(plan.id);
    expect(after.content.triggers).toEqual(["Loud rooms", "Waiting"]);
    expect((await send(`/plans/${plan.id}`, "PATCH", { key: "triggers", value: "not a list" })).status).toBe(400);
    expect((await send(`/plans/${plan.id}`, "PATCH", { key: "nope", value: [] })).status).toBe(400);
    expect((await send(`/plans/${plan.id}`, "PATCH", { key: "deescalation", value: [{ do: "x" }] })).status).toBe(400);
  });

  it("CLIENT-02 sends for signature only when required sections are filled", async () => {
    const other = await fresh();
    const draft = await json<PlanDetail>(await send("/plans", "POST", { clientId: other, type: "crisis" }));
    // No BCBA on this client, so nobody signs yet.
    expect(draft.signers).toEqual([]);
    const res = await send(`/plans/${draft.id}/send`, "POST", {});
    expect(res.status).toBe(400);
    expect((await json<{ error: { message: string } }>(res)).error.message).toContain("Triggers");
  });

  it("CLIENT-02 is final when everyone has signed, and then locked", async () => {
    const plan = (await get<PlanList>("/plans?view=drafts")).items.find((p) => p.client.id === clientId)!;
    const bcba = (await get<PlanDetail>(`/plans/${plan.id}`)).signers[0]!;
    const withGuardian = await json<PlanDetail>(
      await send(`/plans/${plan.id}/signers`, "PUT", { signers: [{ role: "bcba", name: bcba.name, staffId: bcba.staffId }, { role: "guardian", name: "Rosa Fixture" }] }),
    );
    expect(withGuardian.signers.map((s) => s.role)).toEqual(["bcba", "guardian"]);
    const sent = await json<PlanDetail>(await send(`/plans/${plan.id}/send`, "POST", {}));
    expect(sent.status).toBe("signing");
    // Locked while waiting for signatures.
    expect((await send(`/plans/${plan.id}`, "PATCH", { key: "triggers", value: ["x"] })).status).toBe(400);
    const [first, second] = sent.signers;
    // Only staff sign in the app; nobody signs in the future.
    expect((await send(`/plans/${plan.id}/signers/${second!.id}/sign`, "POST", { method: "in_app", signedOn: agencyToday() })).status).toBe(400);
    expect((await send(`/plans/${plan.id}/signers/${first!.id}/sign`, "POST", { method: "in_app", signedOn: "2999-01-01" })).status).toBe(400);
    const one = await json<PlanDetail>(await send(`/plans/${plan.id}/signers/${first!.id}/sign`, "POST", { method: "in_app", signedOn: agencyToday() }));
    expect(one.status).toBe("signing");
    expect(one.signatures).toEqual({ signed: 1, total: 2 });
    const done = await json<PlanDetail>(await send(`/plans/${plan.id}/signers/${second!.id}/sign`, "POST", { method: "paper", signedOn: agencyToday() }));
    expect(done.status).toBe("final");
    expect(done.reviewDue).not.toBeNull();
    // The database refuses a change to a final plan, whatever path it comes from.
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const change = withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.plans set content = '{}' where id = ${plan.id}`));
    await expect(change).rejects.toThrow();
    const signer = withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`delete from app.plan_signers where plan_id = ${plan.id}`));
    await expect(signer).rejects.toThrow();
  });

  it("CLIENT-02 a review starts a new version and the old final is replaced when it is signed", async () => {
    const final = (await get<PlanList>("/plans?view=all")).items.find((p) => p.client.id === clientId && p.type === "crisis")!;
    expect(final.status).toBe("final");
    const next = await json<PlanDetail>(await send(`/plans/${final.id}/revise`, "POST", {}));
    expect(next).toMatchObject({ version: 2, status: "draft" });
    expect(next.previous?.id).toBe(final.id);
    expect(next.content.triggers).toEqual(["Loud rooms", "Waiting"]);
    expect(next.signers.every((s) => s.signedOn === null)).toBe(true);
    expect((await send(`/plans/${final.id}/revise`, "POST", {})).status).toBe(400);
    // The list shows the version being written, not the old final.
    const all = (await get<PlanList>("/plans?view=all")).items.filter((p) => p.client.id === clientId && p.type === "crisis");
    expect(all.map((p) => p.version)).toEqual([2]);

    await send(`/plans/${next.id}`, "PATCH", { key: "triggers", value: ["Loud rooms", "Waiting", "New people"] });
    const sent = await json<PlanDetail>(await send(`/plans/${next.id}/send`, "POST", {}));
    // Back to draft takes signatures off.
    await send(`/plans/${next.id}/signers/${sent.signers[0]!.id}/sign`, "POST", { method: "in_app", signedOn: agencyToday() });
    const back = await json<PlanDetail>(await send(`/plans/${next.id}/draft`, "POST", {}));
    expect(back.status).toBe("draft");
    expect(back.signatures.signed).toBe(0);
    const again = await json<PlanDetail>(await send(`/plans/${next.id}/send`, "POST", {}));
    for (const s of again.signers) await send(`/plans/${next.id}/signers/${s.id}/sign`, "POST", { method: s.staffId ? "in_app" : "paper", signedOn: agencyToday() });
    const v2 = await get<PlanDetail>(`/plans/${next.id}`);
    expect(v2.status).toBe("final");
    expect((await get<PlanDetail>(`/plans/${final.id}`)).status).toBe("superseded");
    expect(v2.versions.map((v) => [v.version, v.status, v.signers])).toEqual([
      [2, "final", again.signers.length],
      [1, "superseded", 2],
    ]);
  });

  it("CLIENT-02 does not show, list or change another agency's plan", async () => {
    const plan = (await get<PlanList>("/plans?view=all")).items[0]!;
    const tk = "app.tk.localhost";
    expect((await call(app(), `/plans/${plan.id}`, tk)).status).toBe(404);
    expect((await get<PlanList>("/plans?view=all", tk)).items.map((p) => p.id)).not.toContain(plan.id);
    expect((await send(`/plans/${plan.id}`, "PATCH", { key: "triggers", value: [] }, tk)).status).toBe(404);
    expect((await send(`/plans/${plan.id}/revise`, "POST", {}, tk)).status).toBe(404);
    expect((await send("/plans", "POST", { clientId, type: "crisis" }, tk)).status).toBe(400);
  });
});

describe("crisis line (CRISIS-01, CRISIS-02, CRISIS-03, CRISIS-04, CRISIS-05)", () => {
  const host = "app.demo.localhost";
  const tk = "app.tk.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const send = (path: string, method: string, body: object, as = host) => call(app(), path, as, { method, body: JSON.stringify(body) });
  const get = async <T>(path: string, as = host) => json<T>(await call(app(), path, as));
  // The demo agency's local day and clock, a few minutes ago.
  const agencyNow = (minutesAgo = 5) => {
    const d = new Date(Date.now() - minutesAgo * 60_000);
    return {
      day: d.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }),
      time: d.toLocaleTimeString("en-GB", { timeZone: "America/Los_Angeles", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    };
  };
  const addDays = (iso: string, n: number) => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const nextMonday = () => {
    const today = agencyNow(0).day;
    const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
    return addDays(today, ((8 - dow) % 7) || 7);
  };

  let clientId: string;
  let a: string;
  let b: string;
  beforeAll(async () => {
    const centers = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items;
    const client = await json<ClientDetail>(
      await send("/clients", "POST", { firstName: "Crisa", lastName: "Fixture", dob: "2013-02-01", regionalCenterId: centers[0]!.id, services: ["crisis"] }),
    );
    clientId = client.id;
    a = (await json<StaffDetail>(await send("/staff", "POST", { name: "Oncall One", email: "oncall.one@demo.example.test", roles: ["consultant"], title: "Consultant" }))).id;
    b = (await json<StaffDetail>(await send("/staff", "POST", { name: "Oncall Two", email: "oncall.two@demo.example.test", roles: ["bcba"], title: "BCBA" }))).id;
  });

  it("CRISIS-01 saves a week's roster and shows the gaps nobody covers", async () => {
    const week = nextMonday();
    const res = await send("/on-call", "PUT", {
      week,
      shifts: [
        { staffId: b, start: { day: addDays(week, 1), time: "08:00" }, end: { day: addDays(week, 2), time: "08:00" } },
        { staffId: a, start: { day: week, time: "08:00" }, end: { day: addDays(week, 1), time: "08:00" } },
      ],
    });
    expect(res.status).toBe(200);
    const roster = await json<OnCallWeek>(res);
    expect(roster.shifts.map((s) => s.staff.name)).toEqual(["Oncall One", "Oncall Two"]);
    expect(roster.gaps[0]).toEqual({ start: { day: week, time: "00:00" }, end: { day: week, time: "08:00" } });
    expect(roster.gaps.at(-1)).toEqual({ start: { day: addDays(week, 2), time: "08:00" }, end: { day: addDays(week, 7), time: "00:00" } });
    // Saving again replaces the week's shifts.
    const again = await json<OnCallWeek>(
      await send("/on-call", "PUT", { week, shifts: [{ staffId: b, start: { day: week, time: "08:00" }, end: { day: addDays(week, 7), time: "08:00" } }] }),
    );
    expect(again.shifts).toHaveLength(1);
    expect((await get<OnCallWeek>(`/on-call?week=${week}`)).shifts).toHaveLength(1);
    // The other agency sees none of it.
    expect((await get<OnCallWeek>(`/on-call?week=${week}`, tk)).shifts.every((s) => s.staff.name !== "Oncall Two")).toBe(true);
  });

  it("CRISIS-01 refuses overlapping shifts, past shifts and shifts outside the week", async () => {
    const week = nextMonday();
    const overlap = await send("/on-call", "PUT", {
      week,
      shifts: [
        { staffId: a, start: { day: week, time: "08:00" }, end: { day: addDays(week, 1), time: "12:00" } },
        { staffId: b, start: { day: addDays(week, 1), time: "08:00" }, end: { day: addDays(week, 2), time: "08:00" } },
      ],
    });
    expect(overlap.status).toBe(400);
    expect((await json<{ error: { message: string } }>(overlap)).error.message).toMatch(/^Shifts 1 and 2 overlap/);
    const outside = await send("/on-call", "PUT", { week, shifts: [{ staffId: a, start: { day: addDays(week, 7), time: "08:00" }, end: { day: addDays(week, 8), time: "08:00" } }] });
    expect(outside.status).toBe(400);
    const lastWeek = addDays(week, -14);
    const past = await send("/on-call", "PUT", { week: lastWeek, shifts: [{ staffId: a, start: { day: lastWeek, time: "08:00" }, end: { day: addDays(lastWeek, 1), time: "08:00" } }] });
    expect(past.status).toBe(400);
    expect((await send("/on-call", "PUT", { week: addDays(week, 1), shifts: [] })).status).toBe(400);
  });

  it("CRISIS-01 PLAT-01 a deactivated person's shift covers nobody, and deactivating says so first", async () => {
    const week = nextMonday();
    await send("/on-call", "PUT", {
      week,
      shifts: [
        { staffId: a, start: { day: week, time: "08:00" }, end: { day: addDays(week, 1), time: "08:00" } },
        { staffId: b, start: { day: addDays(week, 1), time: "08:00" }, end: { day: addDays(week, 7), time: "00:00" } },
      ],
    });
    expect((await get<StaffDetail>(`/staff/${a}`)).upcoming).toEqual({ visits: 0, onCallShifts: 1 });
    expect((await send(`/staff/${a}`, "PATCH", { active: false })).status).toBe(200);
    try {
      const roster = await get<OnCallWeek>(`/on-call?week=${week}`);
      expect(roster.shifts.map((s) => [s.staff.name, s.active])).toEqual([["Oncall One", false], ["Oncall Two", true]]);
      // Its time is a gap: the line rings only active staff.
      expect(roster.gaps).toContainEqual({ start: { day: week, time: "00:00" }, end: { day: addDays(week, 1), time: "08:00" } });
    } finally {
      expect((await send(`/staff/${a}`, "PATCH", { active: true })).status).toBe(200);
    }
    expect((await get<OnCallWeek>(`/on-call?week=${week}`)).shifts.every((s) => s.active)).toBe(true);
  });

  it("CRISIS-01 PLAT-01 a leaver covers shifts up to the end of their last day, and works until then (D-59)", async () => {
    const week = nextMonday();
    await send("/on-call", "PUT", {
      week,
      shifts: [
        { staffId: a, start: { day: week, time: "08:00" }, end: { day: addDays(week, 1), time: "08:00" } },
        { staffId: b, start: { day: addDays(week, 1), time: "08:00" }, end: { day: addDays(week, 2), time: "08:00" } },
        { staffId: a, start: { day: addDays(week, 2), time: "08:00" }, end: { day: addDays(week, 3), time: "08:00" } },
        { staffId: b, start: { day: addDays(week, 3), time: "08:00" }, end: { day: addDays(week, 7), time: "00:00" } },
      ],
    });
    const error = async (res: Response) => (await json<{ error: { message: string } }>(res)).error.message;
    expect(await error(await send(`/staff/${a}`, "PATCH", { leavesOn: "2020-01-01" }))).toBe("The last day can't be in the past. To switch them off now, leave it empty");
    expect(await error(await send(`/staff/${a}`, "PATCH", { leavesOn: week, active: false }))).toBe("Send a last day or a status, not both");
    const set = await json<StaffDetail>(await send(`/staff/${a}`, "PATCH", { leavesOn: week }));
    expect(set).toMatchObject({ active: true, leavesOn: week });
    try {
      const roster = await get<OnCallWeek>(`/on-call?week=${week}`);
      expect(roster.shifts.map((s) => [s.staff.name, s.active, s.leavesOn])).toEqual([
        ["Oncall One", true, week],
        ["Oncall Two", true, null],
        ["Oncall One", false, week],
        ["Oncall Two", true, null],
      ]);
      // The night after their last day, and the shift after it, ring nobody.
      expect(roster.gaps).toContainEqual({ start: { day: addDays(week, 1), time: "00:00" }, end: { day: addDays(week, 1), time: "08:00" } });
      expect(roster.gaps).toContainEqual({ start: { day: addDays(week, 2), time: "08:00" }, end: { day: addDays(week, 3), time: "08:00" } });
    } finally {
      // Taking the last day back makes every shift theirs again.
      expect(await json<StaffDetail>(await send(`/staff/${a}`, "PATCH", { leavesOn: null }))).toMatchObject({ active: true, leavesOn: null });
    }
    expect((await get<OnCallWeek>(`/on-call?week=${week}`)).shifts.every((s) => s.active)).toBe(true);
  });

  it("CRISIS-02 logs a call to the client in one step, and CRISIS-04 tracks its follow-up", async () => {
    const res = await send("/crisis-calls", "POST", {
      clientId,
      takenBy: a,
      receivedAt: agencyNow(),
      minutes: 12,
      caller: "Mother",
      concerns: ["other", "elopement", "elopement"],
      situation: "Upset after a schedule change",
      actions: "Plan steps 1 to 3",
      outcome: "calmed",
      followUp: "task",
      followUpStaffId: b,
      followUpNote: "Call the family tomorrow",
    });
    expect(res.status).toBe(201);
    const logged = await json<CrisisCall>(res);
    // The kinds come back once each, in list order.
    expect(logged.concerns).toEqual(["elopement", "other"]);
    expect(logged).toMatchObject({ caller: "Mother", outcome: "calmed", takenBy: { id: a }, followUp: { kind: "task", staff: { id: b }, doneOn: null } });
    const open = await get<CrisisCallList>("/crisis-calls?view=open");
    expect(open.items.map((x) => x.id)).toContain(logged.id);
    const recent = await get<CrisisCallList>("/crisis-calls?view=all&recent=1");
    expect(recent.items.map((x) => x.id)).toContain(logged.id);

    const done = await json<CrisisCall>(await send(`/crisis-calls/${logged.id}/follow-up-done`, "POST", {}));
    expect(done.followUp.doneOn).not.toBeNull();
    expect((await get<CrisisCallList>("/crisis-calls?view=open")).items.map((x) => x.id)).not.toContain(logged.id);
    // Done twice is still done once.
    expect((await send(`/crisis-calls/${logged.id}/follow-up-done`, "POST", {})).status).toBe(200);

    // A logged call stays as it was written.
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const change = withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.crisis_calls set situation = 'changed' where id = ${logged.id}`));
    await expect(change).rejects.toThrow();
    const kinds = withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.crisis_calls set concerns = '{property}' where id = ${logged.id}`));
    await expect(kinds).rejects.toThrow();
  });

  it("CRISIS-02 keeps when 911 was called, only on a call that ended that way, and never changes it", async () => {
    const at = agencyNow(10);
    const body = { clientId, takenBy: a, receivedAt: agencyNow(20), minutes: 9, caller: "Father", concerns: ["elopement"], situation: "Ran toward the road", actions: "", outcome: "emergency", followUp: "none", emergencyCalledAt: at };
    const refusal = async (x: object) => (await json<{ error: { message: string } }>(await send("/crisis-calls", "POST", x))).error.message;
    const logged = await json<CrisisCall>(await send("/crisis-calls", "POST", body));
    expect(logged.emergencyCalledAt).toEqual(at);
    expect(await refusal({ ...body, outcome: "calmed" })).toBe("A call with a 911 time ended with 911 called");
    expect(await refusal({ ...body, emergencyCalledAt: agencyNow(-30) })).toBe("The 911 time cannot be in the future");
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const change = withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.crisis_calls set emergency_called_at = now() where id = ${logged.id}`));
    await expect(change).rejects.toThrow();
  });

  it("CRISIS-02 CRISIS-04 D-97 gives the call screen where they are, who to ring and who can go, and lists the reader's own calls", async () => {
    const own = (await json<StaffDetail>(await send("/staff", "POST", { name: "Screen Supervisor", email: "screen.bcba@demo.example.test", roles: ["bcba"], title: "BCBA", phone: "(559) 555-0171" }))).id;
    expect((await send(`/clients/${clientId}`, "PATCH", { bcbaId: own })).status).toBe(200);
    const onLine = (await json<StaffDetail>(await send("/staff", "POST", { name: "Line Operations", email: "line.operations@demo.example.test", roles: ["operations"], title: "Operations" }))).id;
    expect((await send("/crisis-calls", "POST", { clientId, takenBy: onLine, receivedAt: agencyNow(15), minutes: 4, caller: "Mother", concerns: ["other"], situation: "Loud noise outside", actions: "", outcome: "calmed", followUp: "none" })).status).toBe(201);
    const as = async <T>(id: string, path: string) => json<T>(await call(app(), path, host, { headers: { "x-tendline-dev-staff": id } }));
    // A consultant who is not on call now and not on the team gets nothing.
    expect((await call(app(), `/crisis-clients/${clientId}`, host, { headers: { "x-tendline-dev-staff": a } })).status).toBe(404);
    const screen = await as<CrisisClient>(onLine, `/crisis-clients/${clientId}`);
    expect(Object.keys(screen.home).sort()).toEqual(["addressLine", "city", "zip"]);
    expect(screen.bcba).toMatchObject({ id: own, name: "Screen Supervisor" });
    expect(screen.bcba!.phone).toContain("555-0171");
    expect(screen.goers.at(-1)).toMatchObject({ id: own, why: "bcba" });
    expect(new Set(screen.goers.map((g) => g.id)).size).toBe(screen.goers.length);
    // Nobody sends themself.
    expect((await as<CrisisClient>(own, `/crisis-clients/${clientId}`)).goers.map((g) => g.id)).not.toContain(own);

    const row = (id: string) => as<{ items: CrisisClientRow[] }>(id, "/crisis-clients").then((x) => x.items.find((c) => c.id === clientId)!);
    expect(Object.keys(await row(onLine)).sort()).toEqual(["city", "facility", "firstName", "id", "lastName", "mine", "plan", "uci"]);
    expect((await row(onLine)).mine).toBe(false);
    expect((await row(own)).mine).toBe(true);

    const mine = await as<CrisisCallList>(onLine, "/crisis-calls?view=all&mine=1");
    expect(mine.items.map((x) => x.takenBy.id)).toEqual([onLine]);
    expect(mine.counts.all).toBe(mine.items.length);
    expect((await as<CrisisCallList>(own, "/crisis-calls?view=all&mine=1")).items).toEqual([]);
  });

  it("CRISIS-05 shows a BCBA the calls for their own clients, and not another BCBA's", async () => {
    const own = (await json<StaffDetail>(await send("/staff", "POST", { name: "Crisis Supervisor", email: "crisis.bcba@demo.example.test", roles: ["bcba"], title: "BCBA" }))).id;
    expect((await send(`/clients/${clientId}`, "PATCH", { bcbaId: own })).status).toBe(200);
    const logged = await json<CrisisCall>(
      await send("/crisis-calls", "POST", {
        clientId, takenBy: a, receivedAt: agencyNow(30), minutes: 8, caller: "Father", concerns: ["self_harm"], situation: "Woke up upset at night",
        actions: "Plan step 1", outcome: "calmed", followUp: "none",
      }),
    );
    const as = async (id: string) =>
      json<CrisisCallList>(await call(app(), `/crisis-calls?view=all&recent=1&bcba=${id}`, host, { headers: { "x-tendline-dev-staff": id } }));
    expect((await as(own)).items.map((x) => x.id)).toContain(logged.id);
    expect((await as(b)).items.map((x) => x.id)).not.toContain(logged.id);
  });

  it("CRISIS-02 CLIENT-01 marks a call's client as named in full for the Owner and for the client's own BCBA", async () => {
    const own = (await json<StaffDetail>(await send("/staff", "POST", { name: "Named Supervisor", email: "named.bcba@demo.example.test", roles: ["bcba"], title: "BCBA" }))).id;
    expect((await send(`/clients/${clientId}`, "PATCH", { bcbaId: own })).status).toBe(200);
    const logged = await json<CrisisCall>(
      await send("/crisis-calls", "POST", {
        clientId, takenBy: a, receivedAt: agencyNow(20), minutes: 4, caller: "Aunt", concerns: ["other"], situation: "Asked about the plan",
        actions: "", outcome: "calmed", followUp: "none",
      }),
    );
    const named = async (id?: string) => {
      const list = await json<CrisisCallList>(await call(app(), "/crisis-calls?view=all&recent=1", host, id ? { headers: { "x-tendline-dev-staff": id } } : {}));
      return list.items.find((x) => x.id === logged.id)?.client.named;
    };
    expect(await named()).toBe(true);
    expect(await named(own)).toBe(true);
  });

  it("CRISIS-02 refuses a call in the future, a follow-up with nobody to do it, an unknown outcome, and no or an unknown kind", async () => {
    const base = { clientId, takenBy: a, caller: "Father", concerns: ["harm_others"], situation: "Shouting", outcome: "calmed" };
    const later = new Date(Date.now() + 2 * 3_600_000);
    const future = {
      day: later.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }),
      time: later.toLocaleTimeString("en-GB", { timeZone: "America/Los_Angeles", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    };
    expect((await send("/crisis-calls", "POST", { ...base, receivedAt: future })).status).toBe(400);
    expect((await send("/crisis-calls", "POST", { ...base, receivedAt: agencyNow(), followUp: "visit" })).status).toBe(400);
    expect((await send("/crisis-calls", "POST", { ...base, receivedAt: agencyNow(), outcome: "fine" })).status).toBe(400);
    expect((await send("/crisis-calls", "POST", { ...base, receivedAt: agencyNow(), concerns: [] })).status).toBe(400);
    expect((await send("/crisis-calls", "POST", { ...base, receivedAt: agencyNow(), concerns: ["tantrum"] })).status).toBe(400);
  });

  it("CRISIS-06 rings whoever is on call, keeps the call, and logs it once (phone add-on)", async () => {
    const line = (on = true) => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, telephony: on ? testTelephony("line-key") : null });
    const hook = (path: string, body: object, opts: { signed?: boolean; on?: boolean; as?: string } = {}) =>
      call(line(opts.on), `/telephony/${path}`, opts.as ?? host, { method: "POST", body: JSON.stringify(body), headers: opts.signed === false ? {} : { [TEST_TELEPHONY_HEADER]: "line-key" } });
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const flag = (on: boolean) => t.owner.db.execute(sql`update platform.tenants set feature_flags = feature_flags || jsonb_build_object('phone_integration', ${on}::boolean) where id = ${tenantId}`);
    const was = (await t.owner.db.execute<{ on: boolean | null }>(sql`select (feature_flags->>'phone_integration')::boolean as on from platform.tenants where id = ${tenantId}`))[0]!.on;

    // Someone on call now, with a phone.
    const week = await get<OnCallWeek>("/on-call");
    let shift: string | null = null;
    if (!week.now) {
      const [row] = await withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute<{ id: string }>(sql`insert into app.on_call_shifts (staff_id, starts_at, ends_at) values (${a}, now() - interval '1 hour', now() + interval '1 hour') returning id`),
      );
      shift = row!.id;
    }
    const onCall = week.now?.staff.id ?? a;
    const inDemo = <T>(fn: (tx: Tx) => Promise<T>) => withTenant(t.app.db, { tenantId }, fn);
    const oldPhone = (await inDemo((tx) => tx.execute<{ phone: string | null }>(sql`select phone from app.staff where id = ${onCall}`)))[0]!.phone;
    await inDemo((tx) => tx.execute(sql`update app.staff set phone = '+15550100999' where id = ${onCall}`));
    const callId = `test-${crypto.randomUUID()}`;
    await flag(false);
    try {
      expect((await hook("inbound", { callId, from: "+15550100777" })).status).toBe(404);
      await flag(true);
      expect((await hook("inbound", { callId, from: "+15550100777" }, { on: false })).status).toBe(404);
      expect(await json<PhoneCallList>(await call(line(false), "/phone-calls", host))).toEqual({ on: false, items: [] });
      expect((await hook("inbound", { callId, from: "+15550100777" }, { signed: false })).status).toBe(401);

      const rang = await hook("inbound", { callId, from: "+15550100777" });
      expect(await rang.json()).toEqual({ action: "ring", numbers: ["+15550100999"] });
      // The provider asks twice: one call.
      expect((await hook("inbound", { callId, from: "+15550100777" })).status).toBe(200);
      expect((await hook("update", { callId, state: "ended", seconds: 125 })).status).toBe(204);
      expect((await hook("update", { callId, state: "ended" }, { signed: false })).status).toBe(401);

      const list = await json<PhoneCallList>(await call(line(), "/phone-calls", host));
      const mine = list.items.filter((x) => x.from === "+15550100777");
      expect(list.on).toBe(true);
      expect(mine).toHaveLength(1);
      expect(mine[0]).toMatchObject({ state: "ended", seconds: 125, routedTo: { id: onCall }, logged: false });
      const id = mine[0]!.id;
      expect((await json<PhoneCall>(await call(line(), `/phone-calls/${id}`, host))).from).toBe("+15550100777");
      // Another agency never sees it.
      expect((await call(line(), `/phone-calls/${id}`, tk)).status).toBe(404);
      expect((await hook("inbound", { callId: `${callId}-tk`, from: "+15550100777" }, { as: tk })).status).toBe(404);

      const log = { phoneCallId: id, clientId, takenBy: onCall, receivedAt: agencyNow(1), minutes: 3, caller: "+15550100777", concerns: ["other"], situation: "Asked for help", outcome: "calmed" };
      expect((await call(line(), "/crisis-calls", host, { method: "POST", body: JSON.stringify(log) })).status).toBe(201);
      expect((await json<PhoneCallList>(await call(line(), "/phone-calls", host))).items.map((x) => x.id)).not.toContain(id);
      expect(await json<{ error: { message: string } }>(await call(line(), "/crisis-calls", host, { method: "POST", body: JSON.stringify(log) }))).toMatchObject({
        error: { message: "That phone call is already logged" },
      });
      // The caller's number is kept with the call, never in the audit log.
      const audited = [...(await inDemo((tx) => tx.execute<{ detail: string }>(sql`select detail::text as detail from app.audit_events where entity in ('phone_call', 'crisis_call')`)))];
      expect(audited.length).toBeGreaterThan(0);
      expect(audited.filter((x) => x.detail.includes("5550100777"))).toEqual([]);
    } finally {
      await flag(was ?? false);
      await inDemo((tx) => tx.execute(sql`update app.staff set phone = ${oldPhone} where id = ${onCall}`));
      if (shift) await inDemo((tx) => tx.execute(sql`delete from app.on_call_shifts where id = ${shift}`));
    }
  });

  it("CRISIS-03 opens the client's plan and last calls for the call screen, in this agency only", async () => {
    const screen = await get<CrisisClient>(`/crisis-clients/${clientId}`);
    expect(screen.client.id).toBe(clientId);
    expect(screen.plan).toBeNull();
    expect(screen.calls.length).toBeGreaterThan(0);
    // CRISIS-02 D-97: the people who may be calling, with the phone to call back on.
    expect(Array.isArray(screen.contacts)).toBe(true);
    for (const k of screen.contacts) expect(Object.keys(k).sort()).toEqual(["detail", "id", "language", "name", "phone", "relationship"]);
    const picker = (await get<{ items: Array<{ id: string; plan: boolean }> }>("/crisis-clients")).items;
    expect(picker.find((x) => x.id === clientId)?.plan).toBe(false);
    expect((await call(app(), `/crisis-clients/${clientId}`, tk)).status).toBe(404);
    const theirs = await get<CrisisCallList>("/crisis-calls?view=all", tk);
    expect(theirs.items.every((x) => x.client.id !== clientId)).toBe(true);
    const logged = (await get<CrisisCallList>("/crisis-calls?view=all")).items[0]!;
    expect((await send(`/crisis-calls/${logged.id}/follow-up-done`, "POST", {}, tk)).status).toBe(404);
  });
});

describe("referrals (REF-03, REF-04, REF-05, REF-06, REF-07)", () => {
  const host = "app.demo.localhost";
  const tk = "app.tk.localhost";
  const mail = memoryEmail();
  const storage = memoryStorage();
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, email: mail, storage });
  const send = (path: string, method: string, body: object, as = host) => call(app(), path, as, { method, body: JSON.stringify(body) });
  const get = async <T>(path: string, as = host) => json<T>(await call(app(), path, as));
  const error = async (res: Response) => (await json<{ error: { message: string } }>(res)).error.message;
  const agencyNow = (minutesAgo = 5) => {
    const d = new Date(Date.now() - minutesAgo * 60_000);
    return {
      day: d.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }),
      time: d.toLocaleTimeString("en-GB", { timeZone: "America/Los_Angeles", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    };
  };
  const yearsAgo = (n: number) => `${new Date().getFullYear() - n}-01-15`;

  let centerId: string;
  const refer = (extra: object = {}, as = host) =>
    send(
      "/referrals",
      "POST",
      {
        source: "email",
        receivedAt: agencyNow(),
        regionalCenterId: centerId,
        coordinatorName: "Fixture Coordinator",
        coordinatorEmail: "coordinator@rc.example.test",
        coordinatorPhone: "(559) 555-0100",
        firstName: "Rena",
        lastName: "Referral",
        dob: yearsAgo(15),
        language: "es",
        service: "crisis",
        reason: "Synthetic reason for a test referral.",
        ...extra,
      },
      as,
    );
  beforeAll(async () => {
    centerId = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items[0]!.id;
  });

  it("REF-03 REF-04 DASH-02 logs an emailed referral and starts a clock that skips weekends and holidays", async () => {
    const res = await refer();
    expect(res.status).toBe(201);
    const r = await json<ReferralDetail>(res);
    expect(r.status).toBe("new");
    expect(r.events.map((e) => e.status)).toEqual(["new"]);
    const received = `${r.receivedAt.day}T${r.receivedAt.time}`;
    // Weekends and the agency's holidays can only push the time later.
    const due = `${r.respondBy.day}T${r.respondBy.time}`;
    expect(due >= respondBy(received, new Set())).toBe(true);
    expect(r.minutesLeft).toBeGreaterThan(0);
    // The badge counts new referrals due within a day, or overdue. One made now
    // on a Friday is due Monday, so the badge uses one that is overdue on any day.
    expect((await refer({ receivedAt: agencyNow(10 * 24 * 60) })).status).toBe(201);
    expect((await get<NavCounts>("/me/nav-counts")).referrals).toBeGreaterThan(0);
    // DASH-02: Today opens the list of only those past their answer time.
    const late = await get<ReferralList>("/referrals?due=late");
    expect(late.late).toBe(late.items.length);
    // REF-04: the full list says how many are late too, for the line under the title.
    expect((await get<ReferralList>("/referrals")).overdue).toBe(late.late);
    expect(late.items.length).toBeGreaterThan(0);
    expect(late.items.every((x) => x.status === "new" && x.minutesLeft !== null && x.minutesLeft < 0)).toBe(true);
    expect((await get<ReferralList>("/referrals")).late).toBeNull();

    const future = agencyNow(-120);
    expect((await refer({ receivedAt: future })).status).toBe(400);
    expect(await error(await refer({ uci: "12" }))).toBe("UCI must be 7 digits");
  });

  it("REF-07 flags someone younger than the service's youngest age for review", async () => {
    // The demo agency's crisis service starts at 12.
    const young = await json<ReferralDetail>(await refer({ dob: yearsAgo(8) }));
    expect(young.reviewAge).toBe(12);
    const older = await json<ReferralDetail>(await refer({ dob: yearsAgo(20) }));
    expect(older.reviewAge).toBeNull();
    // The same age passes for a service with no rule.
    const training = await json<ReferralDetail>(await refer({ dob: yearsAgo(8), service: "training" }));
    expect(training.reviewAge).toBeNull();
  });

  /** A local day, some days from today on the agency's clock. */
  const day = (n: number) => new Date(Date.parse(`${agencyNow(0).day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  const contact = (id: string, extra: object = {}) =>
    send(`/referrals/${id}/contact`, "POST", { who: "coordinator", how: "phone", reached: true, note: "", next: { step: "call_back", on: day(1), staffId: null }, ...extra });

  it("REF-05 a message does not stop the clock, a talk with the coordinator does, and every contact plans a next step", async () => {
    const r = await json<ReferralDetail>(await refer());
    const message = await json<ReferralDetail>(await contact(r.id, { reached: false, note: "No answer." }));
    expect([message.status, message.respondedAt, message.next?.step, message.next?.on]).toEqual(["new", null, "call_back", day(1)]);
    expect(message.minutesLeft).toBeGreaterThan(0);
    // The family is not the coordinator, so a talk with them does not stop it either.
    expect((await json<ReferralDetail>(await contact(r.id, { who: "guardian" }))).status).toBe("new");

    const someone = message.people[0]!;
    const talked = await json<ReferralDetail>(await contact(r.id, { note: "They send the IPP.", next: { step: "wait_ipp", on: day(0), staffId: someone.id } }));
    expect([talked.status, talked.minutesLeft, talked.lastNote]).toEqual(["contacted", null, "They send the IPP."]);
    expect(talked.next).toEqual({ step: "wait_ipp", on: day(0), staff: someone });
    // The first response time stays, whatever comes later.
    expect((await json<ReferralDetail>(await contact(r.id))).respondedAt).toEqual(talked.respondedAt);
    expect(talked.events.map((e) => [e.kind, e.status, e.who, e.reached])).toEqual([
      ["status", "new", null, null],
      ["contact", "new", "coordinator", false],
      ["contact", "new", "guardian", true],
      ["contact", "contacted", "coordinator", true],
    ]);

    expect(await error(await contact(r.id, { next: { step: "call_back", on: day(-1), staffId: null } }))).toBe("The next step must be today or later");
    expect((await contact(r.id, { next: { step: "call_back", on: day(500), staffId: null } })).status).toBe(400);
    expect((await contact(r.id, { next: undefined })).status).toBe(400);
    expect(await error(await contact(r.id, { next: { step: "call_back", on: day(1), staffId: randomUUID() } }))).toBe("Choose an active staff member who answers referrals");
  });

  it("REF-05 DASH-02 the waitlist has a reason and a day to look again, a decline has a reason and is final", async () => {
    const r = await json<ReferralDetail>(await refer());
    const wait = (extra: object = {}) => send(`/referrals/${r.id}/waitlist`, "POST", { reason: "no_hours", note: "", lookAgainOn: day(20), staffId: null, email: false, ...extra });
    expect((await wait({ reason: "chose_other" })).status).toBe(400);
    expect((await wait({ reason: "other" })).status).toBe(400);
    expect(await error(await wait({ lookAgainOn: day(0) }))).toBe("The day to look again must be after today");
    const waitlisted = await json<ReferralDetail>(await wait({ note: "Two openings in March." }));
    expect([waitlisted.status, waitlisted.why, waitlisted.lastNote, waitlisted.next?.step, waitlisted.next?.on]).toEqual(["waitlisted", "no_hours", "Two openings in March.", "look_again", day(20)]);
    expect(waitlisted.respondedAt).not.toBeNull();
    // Another day, for another reason. What the box says is the newest decision, never an older note.
    const moved = await json<ReferralDetail>(await wait({ reason: "no_language", lookAgainOn: day(30) }));
    expect([moved.why, moved.next?.on]).toEqual(["no_language", day(30)]);
    // A talk with the coordinator takes it off the waitlist.
    expect((await json<ReferralDetail>(await contact(r.id))).status).toBe("contacted");

    const decline = (extra: object = {}) => send(`/referrals/${r.id}/decline`, "POST", { reason: "outside_area", note: "", email: false, ...extra });
    expect((await decline({ reason: "wait_family" })).status).toBe(400);
    const declined = await json<ReferralDetail>(await decline());
    expect([declined.status, declined.why, declined.next, declined.decidedOn]).toEqual(["declined", "outside_area", null, day(0)]);
    for (const again of [decline(), wait(), contact(r.id), send(`/referrals/${r.id}/accept`, "POST", { services: ["crisis"] }), send(`/referrals/${r.id}`, "PATCH", { city: "Fresno" })]) expect((await again).status).toBe(400);

    const list = await get<ReferralList>("/referrals?view=declined");
    // The same list by the words typed, which never go in an address.
    const found = await json<ReferralList>(await send("/referrals/search", "POST", { view: "declined", q: "zzz nobody" }));
    expect(found.items).toEqual([]);
    expect(list.items.some((x) => x.id === r.id)).toBe(true);
    expect(list.counts.declined).toBeGreaterThan(0);
    expect(list.month.answered).toBeGreaterThan(0);
    // DASH-05: the month's report counts why.
    const report = await get<ReferralsReport>(`/reports/referrals?month=${day(0).slice(0, 7)}`);
    expect(report.reasons).toContainEqual(expect.objectContaining({ reason: "outside_area" }));
    // WEB-03: the agency's public form, on its own website address, for staff to send to coordinators.
    expect(list.formUrl).toMatch(/^https?:\/\/demo\.localhost(:\d+)?\/referral$/);
  });

  it("REF-04 To do names the late answers, the steps whose day has come, and the referrals with no plan, whatever the list shows", async () => {
    const late = await json<ReferralDetail>(await refer({ firstName: "Lara", receivedAt: agencyNow(9 * 24 * 60) }));
    const due = await json<ReferralDetail>(await refer({ firstName: "Dora" }));
    await contact(due.id, { next: { step: "wait_papers", on: day(0), staffId: null } });
    const later = await json<ReferralDetail>(await refer({ firstName: "Lena" }));
    await contact(later.id, { next: { step: "decide", on: day(5), staffId: null } });
    // Before D-117 a contact had no next step.
    const old = await json<ReferralDetail>(await refer({ firstName: "Olga" }));
    await t.owner.db.execute(sql`update app.referrals set status = 'contacted', responded_at = now() where id = ${old.id}`);

    const { todo } = await get<ReferralList>("/referrals?view=declined");
    const ids = (rows: { id: string }[]) => rows.map((x) => x.id);
    expect(ids(todo.late)).toContain(late.id);
    expect(ids(todo.due)).toContain(due.id);
    expect(ids(todo.unplanned)).toContain(old.id);
    for (const rows of [todo.late, todo.due, todo.unplanned]) expect(ids(rows)).not.toContain(later.id);
  });

  it("REF-05 PLAT-04 emails the coordinator the answer with the reference, and never a name or the note", async () => {
    const r = await json<ReferralDetail>(await refer({ firstName: "Secreta", lastName: "Persona" }));
    mail.sent.length = 0;
    const waitlisted = await json<ReferralDetail>(await send(`/referrals/${r.id}/waitlist`, "POST", { reason: "no_hours", note: "Private words", lookAgainOn: day(9), staffId: null, email: true }));
    expect(mail.sent.map((m) => m.to)).toEqual(["coordinator@rc.example.test"]);
    const text = JSON.stringify(mail.sent);
    expect(text).toContain(r.reference);
    for (const secret of ["Secreta", "Persona", "Private words"]) expect(text).not.toContain(secret);
    expect(waitlisted.events.at(-1)).toMatchObject({ kind: "email", reached: true });

    const noAddress = await json<ReferralDetail>(await refer({ coordinatorEmail: null }));
    expect(await error(await send(`/referrals/${noAddress.id}/decline`, "POST", { reason: "age", note: "", email: true }))).toMatch(/has no email address here/);
    expect((await get<ReferralDetail>(`/referrals/${noAddress.id}`)).status).toBe("new");
  });

  it("REF-03 keeps the PDF with the referral, takes a file later, and lets the office fix a detail", async () => {
    const pdf = new TextEncoder().encode("%PDF-1.7\nfixture\n%%EOF\n");
    const post = (path: string, body: FormData) => app().request(`http://x/api/v1${path}`, { method: "POST", body, headers: { host } });
    const now = agencyNow();
    const form = new FormData();
    for (const [k, v] of Object.entries({ source: "email", day: now.day, time: now.time, regionalCenterId: centerId, coordinatorName: "Fixture Coordinator", firstName: "Pilar", lastName: "Papeles", dob: yearsAgo(15), language: "en", service: "crisis", reason: "Synthetic" })) form.set(k, v);
    form.append("risks", "police");
    form.append("risks", "hospital");
    form.set("file", new File([pdf], "referral.pdf", { type: "application/pdf" }));
    const res = await post("/referrals", form);
    expect(res.status, await res.clone().text()).toBe(201);
    const r = await json<ReferralDetail>(res);
    expect([r.files.map((x) => x.fileName), [...r.risks].sort()]).toEqual([["referral.pdf"], ["hospital", "police"]]);

    const later = new FormData();
    later.set("file", new File([pdf], "IPP.pdf", { type: "application/pdf" }));
    const added = await json<ReferralDetail>(await post(`/referrals/${r.id}/files`, later));
    expect(added.files).toHaveLength(2);
    expect(added.events.at(-1)?.kind).toBe("file");
    const wrong = new FormData();
    wrong.set("file", new File(["hello"], "notes.txt", { type: "text/plain" }));
    expect((await post(`/referrals/${r.id}/files`, wrong)).status).toBe(400);

    const fixed = await json<ReferralDetail>(await send(`/referrals/${r.id}`, "PATCH", { uci: "7700555", city: "Visalia" }));
    expect([fixed.uci, fixed.city, fixed.events.at(-1)?.kind]).toEqual(["7700555", "Visalia", "details"]);
    // The same values again change nothing, so the history gets no line.
    expect((await json<ReferralDetail>(await send(`/referrals/${r.id}`, "PATCH", { uci: "7700555" }))).events).toHaveLength(fixed.events.length);
    // How, when and why it came stay as they arrived.
    expect((await send(`/referrals/${r.id}`, "PATCH", { reason: "Another reason" })).status).toBe(400);
  });

  it("REF-03 says when the person is here already, and knows the coordinators from earlier work", async () => {
    const r = await json<ReferralDetail>(await refer({ firstName: "Misma", lastName: "Persona", dob: "2010-05-06" }));
    const same = async (body: object) => json<SamePerson>(await send("/referrals/same-person", "POST", { firstName: " misma ", lastName: "PERSONA", dob: "2010-05-06", uci: null, ...body }));
    expect(await same({})).toMatchObject({ client: null, referral: { id: r.id } });
    expect(await same({ dob: "2010-05-07" })).toEqual({ client: null, referral: null });

    const { items } = await get<{ items: KnownCoordinator[] }>("/referrals/coordinators");
    expect(items.filter((x) => x.regionalCenterId === centerId && x.name === "Fixture Coordinator")).toEqual([
      { regionalCenterId: centerId, name: "Fixture Coordinator", email: "coordinator@rc.example.test", phone: "(559) 555-0100" },
    ]);
  });

  it("REF-06 AUTH-01 asks about someone with the same name and birth date, and gives the person who accepts a task", async () => {
    const accept = (id: string, body: object) => send(`/referrals/${id}/accept`, "POST", { services: ["crisis"], ...body });
    const who = { firstName: "Gemela", lastName: "Prueba", dob: "2009-09-09" };
    const first = await json<ReferralDetail>(await refer(who));
    const { tenantId } = (await resolveTenant(t.app.db, host))!;
    const ops = await withTenant(t.app.db, { tenantId }, async (tx) => (await tx.execute<{ id: string }>(sql`select id from app.staff where active and roles = '{operations}' limit 1`))[0]!.id);
    const made = await json<ReferralDetail>(
      await call(app(), `/referrals/${first.id}/accept`, host, { method: "POST", body: JSON.stringify({ services: ["crisis"], task: "Get the authorization" }), headers: { "x-tendline-dev-staff": ops } }),
    );
    expect(made.noAuthorization).toBe(true);
    const [task] = await t.owner.db.execute<{ title: string; mine: boolean; due: boolean }>(
      // The due day is the agency's next working day, so compare it with the agency's today, not the server's.
      sql`select title, assignee_id = created_by as mine, due_on > (now() at time zone 'America/Los_Angeles')::date as due from app.tasks where client_id = ${made.clientId}`,
    );
    expect(task).toMatchObject({ title: "Get the authorization", mine: true, due: true });

    const second = await json<ReferralDetail>(await refer(who));
    expect(second.existingClient).toMatchObject({ id: made.clientId, by: "name" });
    expect((await accept(second.id, { sameAs: randomUUID() })).status).toBe(400);
    expect((await json<ReferralDetail>(await accept(second.id, { sameAs: made.clientId, services: ["fbs"] }))).clientId).toBe(made.clientId);
    // Someone else with the same name and birth date gets a record of their own.
    const third = await json<ReferralDetail>(await refer(who));
    expect((await json<ReferralDetail>(await accept(third.id, { sameAs: null }))).clientId).not.toBe(made.clientId);
  });

  it("REF-06 CLIENT-05 accepts a referral whose parent has no number that works, without a contact", async () => {
    for (const guardianPhone of [null, "ask the school"]) {
      const r = await json<ReferralDetail>(await refer({ firstName: "Sin", lastName: "Telefono", dob: guardianPhone ? "2008-02-02" : "2008-02-01", guardianName: "Marta Telefono", guardianRole: "parent", guardianPhone }));
      expect(r.guardianToContact).toBe(false);
      const res = await send(`/referrals/${r.id}/accept`, "POST", { services: ["crisis"] });
      expect(res.status, await res.clone().text()).toBe(200);
      expect((await get<ClientContacts>(`/clients/${(await json<ReferralDetail>(res)).clientId}/contacts`)).items).toEqual([]);
    }
  });

  it("REF-06 accepting creates the client from the referral, or adds the service to one already on file", async () => {
    const r = await json<ReferralDetail>(
      await refer({ firstName: "Nueva", lastName: "Cliente", uci: "7700001", guardianName: "Paloma Cliente", guardianRole: "parent", guardianPhone: "(559) 555-0142" }),
    );
    const accepted = await json<ReferralDetail>(await send(`/referrals/${r.id}/accept`, "POST", { services: ["crisis", "fbs"], bcbaId: null, note: "" }));
    expect(accepted.status).toBe("accepted");
    expect(accepted.clientId).not.toBeNull();
    const client = await get<ClientDetail>(`/clients/${accepted.clientId}`);
    expect([client.firstName, client.lastName, client.dob, client.uci, client.language]).toEqual(["Nueva", "Cliente", r.dob, "7700001", "es"]);
    expect(client.services).toEqual(["crisis", "fbs"]);
    // The parent the coordinator named is the first contact, in the home language, so nobody types them again.
    const contacts = await get<ClientContacts>(`/clients/${accepted.clientId}/contacts`);
    expect(contacts.items.map((x) => [x.name, x.relationship, x.phone, x.language])).toEqual([["Paloma Cliente", "parent", "(559) 555-0142", "es"]]);
    expect([client.coordinatorName, client.coordinatorEmail]).toEqual(["Fixture Coordinator", "coordinator@rc.example.test"]);
    expect((await send(`/referrals/${r.id}/accept`, "POST", { services: ["crisis"] })).status).toBe(400);

    // A second referral for the same person, for another service.
    const again = await json<ReferralDetail>(await refer({ firstName: "Nueva", lastName: "Cliente", uci: "7700001", service: "training" }));
    expect(again.existingClient?.id).toBe(client.id);
    const linked = await json<ReferralDetail>(await send(`/referrals/${again.id}/accept`, "POST", { services: ["training"] }));
    expect(linked.clientId).toBe(client.id);
    expect((await get<ClientDetail>(`/clients/${client.id}`)).services).toEqual(["crisis", "fbs", "training"]);
  });

  it("REF-06 CLIENT-04 an accepted referral gives the person a visit code: a new person, and a discharged one who comes back; a working code is kept", async () => {
    const codeOf = async (clientId: string) => (await get<ClientCardSheet>(`/clients/${clientId}/card`)).card?.shortCode ?? null;
    const accept = async (service: string) => {
      const r = await json<ReferralDetail>(await refer({ firstName: "Codigo", lastName: "Nuevo", uci: "7700044", service }));
      const res = await send(`/referrals/${r.id}/accept`, "POST", { services: [service] });
      expect(res.status, await res.clone().text()).toBe(200);
      return (await json<ReferralDetail>(res)).clientId!;
    };
    const id = await accept("crisis");
    const first = await codeOf(id);
    expect(first).toMatch(/^[A-Z]{2,4}-[A-Z2-7]{4}$/);

    // Another referral for someone with a working code: the page in the binder still works.
    expect(await accept("training")).toBe(id);
    expect(await codeOf(id)).toBe(first);

    // Discharge ends the code; the referral that brings them back makes a new one.
    expect((await send(`/clients/${id}`, "PATCH", { status: "discharged" })).status).toBe(200);
    expect(await codeOf(id)).toBeNull();
    expect(await accept("fbs")).toBe(id);
    const back = await codeOf(id);
    expect(back).not.toBeNull();
    expect(back).not.toBe(first);
  });

  it("REF-08 reads a referral PDF into the form's fields, checks each one, and saves nothing", async () => {
    const model = testModel();
    const ai = (m: ModelAdapter | null = model) => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, model: m });
    const read = (bytes: Uint8Array, as = host, a = ai()) => {
      const form = new FormData();
      form.set("file", new File([bytes as Uint8Array<ArrayBuffer>], "referral.pdf", { type: "application/pdf" }));
      return a.request("http://x/api/v1/ai/referral-extract", { method: "POST", body: form, headers: { host: as } });
    };
    const pdf = (text: string) => new TextEncoder().encode(`%PDF-1.7\n${text}\n%%EOF\n`);
    const before = (await t.owner.db.execute<{ n: number }>(sql`select count(*)::int as n from app.referrals`))[0]!.n;

    const res = await read(
      pdf("First name: Ana\nLast name: Sample\nDOB: 2019-04-02\nUCI: 12345678\nCoordinator: Fixture Coordinator\nCoordinator email: not-an-email\nReason: Synthetic test reason."),
    );
    expect(res.status).toBe(200);
    const draft = await json<ReferralDraft>(res);
    expect(draft).toMatchObject({ firstName: "Ana", lastName: "Sample", dob: "2019-04-02", coordinatorName: "Fixture Coordinator", reason: "Synthetic test reason.", service: null });
    // An 8-digit UCI and a broken email are left for staff to type, never guessed at.
    expect(draft.uci).toBeNull();
    expect(draft.coordinatorEmail).toBeNull();
    const after = (await t.owner.db.execute<{ n: number }>(sql`select count(*)::int as n from app.referrals`))[0]!.n;
    expect(after).toBe(before);

    // A birth date in the future is dropped.
    expect((await json<ReferralDraft>(await read(pdf(`First name: Ana\nDOB: ${new Date().getFullYear() + 1}-01-01`)))).dob).toBeNull();
    // Only a PDF; only with a model and the agency's switch (T&K has it off); a reply of the wrong shape is an error.
    expect((await read(new TextEncoder().encode("hello"))).status).toBe(400);
    // The refusal is in the language the person reads the app in: here this device chose Spanish (the tl_lang cookie the apps forward).
    const spanish = new FormData();
    spanish.set("file", new File([new TextEncoder().encode("hello")], "foto.jpg", { type: "image/jpeg" }));
    const refused = await ai().request("http://x/api/v1/ai/referral-extract", { method: "POST", body: spanish, headers: { host, cookie: "tl_lang=es" } });
    expect((await json<{ error: { message: string } }>(refused)).error.message).toBe("Elija un PDF");
    const english = new FormData();
    english.set("file", new File([new TextEncoder().encode("hello")], "photo.jpg", { type: "image/jpeg" }));
    const refusedEn = await ai().request("http://x/api/v1/ai/referral-extract", { method: "POST", body: english, headers: { host, cookie: "tl_lang=en" } });
    expect((await json<{ error: { message: string } }>(refusedEn)).error.message).toBe("Choose a PDF");
    expect((await read(pdf("x"), host, ai(null))).status).toBe(404);
    expect((await read(pdf("x"), tk)).status).toBe(404);
    expect((await read(pdf("x"), host, ai(testModel({ json: async () => "[]" })))).status).toBe(503);
  });

  it("REF-03 keeps each agency's referrals to itself", async () => {
    const r = await json<ReferralDetail>(await refer());
    expect((await call(app(), `/referrals/${r.id}`, tk)).status).toBe(404);
    expect((await send(`/referrals/${r.id}/contact`, "POST", { who: "coordinator", how: "phone", reached: true, note: "", next: { step: "call_back", on: agencyNow(0).day, staffId: null } }, tk)).status).toBe(404);
    expect((await get<ReferralList>("/referrals", tk)).items.some((x) => x.id === r.id)).toBe(false);
  });
});

describe("billing (BILL-01, BILL-02, BILL-03, BILL-05, BILL-06, APPR-06)", () => {
  const host = "app.demo.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const send = (path: string, method: string, body: object) => call(app(), path, host, { method, body: JSON.stringify(body) });
  const get = async <T>(path: string) => json<T>(await call(app(), path, host));
  const error = async (res: Response) => (await json<{ error: { message: string } }>(res)).error.message;
  const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const thisMonth = () => today().slice(0, 7);
  const lastMonth = () => {
    const [y, m] = thisMonth().split("-").map(Number) as [number, number];
    return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  };
  const day = (n: number) => `${lastMonth()}-${String(n).padStart(2, "0")}`;

  let tenantId: string;
  let centerId: string;
  let clientId: string;
  const visitIds: string[] = [];
  beforeAll(async () => {
    tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const bay = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items.find((c) => c.name === "Bayside Regional Center (fictional)")!;
    centerId = bay.id;
    const svc = (await get<RegionalCenterDetail>(`/settings/regional-centers/${bay.id}`)).services[0]!;
    const client = await json<ClientDetail>(
      await send("/clients", "POST", { firstName: "Factura", lastName: "Fixture", dob: "2012-03-01", regionalCenterId: bay.id, services: ["fbs"] }),
    );
    clientId = client.id;
    const auth = (
      await json<ClientDetail>(
        await send(`/clients/${client.id}/authorizations`, "POST", { vendorServiceId: svc.id, number: "55500099", startDate: day(2), endDate: day(20), unitsAuthorized: 10 }),
      )
    ).authorizations[0]!;
    const staffId = (await json<StaffDetail>(await send("/staff", "POST", { title: "Staff", name: "Billing Consultant", email: "billing1@demo.example.test", roles: ["consultant"] }))).id;
    // Last month: two approved visits that run 2 units over, one waiting for review, one after the authorization ended.
    const visits: [number, number, string][] = [[5, 4, "approved"], [6, 8, "approved"], [7, 2, "submitted"], [25, 1, "approved"]];
    for (const [d, units, status] of visits) {
      const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute<{ id: string }>(sql`insert into app.visits (client_id, staff_id, authorization_id, scheduled_start, scheduled_end, check_in_at, check_out_at, check_in_method, verification, units, status)
          values (${clientId}, ${staffId}, ${auth.id}, (${day(d)}::date + time '10:00')::timestamp::timestamptz, (${day(d)}::date + time '11:00')::timestamp::timestamptz,
            (${day(d)}::date + time '10:00')::timestamp::timestamptz, (${day(d)}::date + time '11:00')::timestamp::timestamptz, 'qr', 'verified', ${units}, ${status})
          returning id`),
      );
      visitIds.push(rows[0]!.id);
    }
  });

  it("BILL-01 BILL-02 BILL-03 builds last month's worksheet from approved visits and holds the rest with a reason", async () => {
    const w = await get<Worksheet>(`/billing/${centerId}?month=${lastMonth()}`);
    expect(w.state).toBe("ready");
    const line = w.lines.find((l) => l.client.id === clientId)!;
    expect(line.units).toBe(10);
    expect(line.days).toEqual([{ day: day(5), units: 4 }, { day: day(6), units: 6 }]);
    expect(line.visits.map((v) => v.id)).toEqual([visitIds[0], visitIds[1]]);
    const held = w.held.filter((h) => h.client.id === clientId).map((h) => [h.day, h.reason, h.units]);
    expect(held).toEqual([[day(6), "over_units", 2], [day(7), "not_approved", 2], [day(25), "outside_dates", 1]]);

    const overview = await get<BillingOverview>(`/billing?month=${lastMonth()}`);
    expect(overview.monthOver).toBe(true);
    expect(overview.centers.find((c) => c.center.id === centerId)?.lines).toBe(w.lines.length);
    expect(overview.held.filter((h) => h.client.id === clientId)).toHaveLength(3);
    expect((await call(app(), "/billing?month=2999-01", host)).status).toBe(400);
  });

  it("BILL-03 NAV-06 the current month lists last month's held visits until it is entered, and the sidebar counts the same", async () => {
    const overview = await get<BillingOverview>("/billing");
    // Last month is not entered for Bayside yet, so its three held visits stay in the current month's list.
    expect(overview.held.filter((h) => h.client.id === clientId).map((h) => h.day)).toEqual([day(6), day(7), day(25)]);
    const count = await withTenant(t.app.db, { tenantId }, (tx) => billingHolds(tx));
    expect(count).toBe(overview.held.length);
  });

  it("BILL-05 BILL-06 the Billing home lists each center by month, the ended month still to enter, and the same held visits (D-107)", async () => {
    const home = await get<BillingHome>("/billing/home");
    expect(home.to).toBe(thisMonth());
    expect(home.months.map((m) => m.month).slice(0, 2)).toEqual([thisMonth(), lastMonth()]);
    expect(home.months).toHaveLength(4);
    expect(home.months[1]!.monthOver).toBe(true);
    expect(home.months[1]!.centers.find((c) => c.center.id === centerId)?.state).toBe("ready");
    expect(home.toEnter.map((e) => [e.month, e.center.id])).toContainEqual([lastMonth(), centerId]);
    expect(home.held.map((h) => h.visitId)).toEqual((await get<BillingOverview>("/billing")).held.map((h) => h.visitId));
    expect(home.waiting.filter((w) => w.center.id === centerId)).toEqual([]);
    // An earlier window ends on the month asked for; a month to come falls back to this one.
    expect((await get<BillingHome>(`/billing/home?to=${lastMonth()}`)).months[0]!.month).toBe(lastMonth());
    expect((await get<BillingHome>("/billing/home?to=2999-01")).to).toBe(thisMonth());
    expect((await call(app(), "/billing/home?to=soon", host)).status).toBe(400);
  });

  it("BILL-03 D-177 counts units approved in earlier months against units for all the dates, and not against units for each month", async () => {
    const [y, m] = lastMonth().split("-").map(Number) as [number, number];
    const twoAgo = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
    const bay = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items.find((c) => c.name === "Bayside Regional Center (fictional)")!;
    const svc = (await get<RegionalCenterDetail>(`/settings/regional-centers/${bay.id}`)).services[0]!;
    const client = await json<ClientDetail>(
      await send("/clients", "POST", { firstName: "Unidades", lastName: "Previas", dob: "2011-05-09", regionalCenterId: bay.id, services: ["fbs"] }),
    );
    const auth = (
      await json<ClientDetail>(
        await send(`/clients/${client.id}/authorizations`, "POST", { vendorServiceId: svc.id, number: "55500123", startDate: `${twoAgo}-01`, endDate: day(28), unitsAuthorized: 10 }),
      )
    ).authorizations[0]!;
    const staffId = (await json<StaffDetail>(await send("/staff", "POST", { title: "Staff", name: "Billing Consultant Two", email: "billing2@demo.example.test", roles: ["consultant"] }))).id;
    // For all the dates: 8 of the 10 units were approved the month before, so only 2 of this month's 4 bill.
    expect((await send(`/settings/regional-centers/${bay.id}`, "PATCH", { unitsPeriod: "total" })).status).toBe(200);
    for (const [d, units] of [[`${twoAgo}-10`, 8], [day(10), 4]] as const) {
      await withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute(sql`insert into app.visits (client_id, staff_id, authorization_id, scheduled_start, scheduled_end, check_in_at, check_out_at, check_in_method, verification, units, status)
          values (${client.id}, ${staffId}, ${auth.id}, (${d}::date + time '10:00')::timestamp::timestamptz, (${d}::date + time '11:00')::timestamp::timestamptz,
            (${d}::date + time '10:00')::timestamp::timestamptz, (${d}::date + time '11:00')::timestamp::timestamptz, 'qr', 'verified', ${units}, 'approved')`),
      );
    }
    const w = await get<Worksheet>(`/billing/${bay.id}?month=${lastMonth()}`);
    expect(w.lines.find((l) => l.client.id === client.id)?.units).toBe(2);
    expect(w.held.filter((h) => h.client.id === client.id).map((h) => [h.day, h.reason, h.units])).toEqual([[day(10), "over_units", 2]]);
    // For each month: last month has all 10 of its own, so all 4 bill.
    expect((await send(`/settings/regional-centers/${bay.id}`, "PATCH", { unitsPeriod: "month" })).status).toBe(200);
    const monthly = await get<Worksheet>(`/billing/${bay.id}?month=${lastMonth()}`);
    expect(monthly.lines.find((l) => l.client.id === client.id)?.units).toBe(4);
    expect(monthly.held.filter((h) => h.client.id === client.id)).toEqual([]);
  });

  it("BILL-08 downloads the worksheet as Excel and as PDF, privately, and audits it as an export", async () => {
    const exports = async () => {
      const [row] = await withTenant(t.app.db, { tenantId }, (tx) =>
        tx.execute<{ n: number }>(sql`select count(*)::int as n from app.audit_events where action = 'export' and entity = 'invoice'`),
      );
      return row!.n;
    };
    const before = await exports();
    const w = await get<Worksheet>(`/billing/${centerId}?month=${lastMonth()}`);
    const line = w.lines.find((l) => l.client.id === clientId)!;
    const sheet = await call(app(), `/billing/${centerId}/file?month=${lastMonth()}&format=xlsx`, host);
    expect(sheet.status).toBe(200);
    expect(sheet.headers.get("content-type")).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    expect(sheet.headers.get("cache-control")).toBe("private, no-store");
    expect(sheet.headers.get("content-disposition")).toMatch(/^attachment; filename="worksheet-.+\.xlsx"$/);
    expect(sheet.headers.get("content-disposition")).toContain(lastMonth());
    const bytes = new Uint8Array(await sheet.arrayBuffer());
    expect(String.fromCharCode(bytes[0]!, bytes[1]!)).toBe("PK");
    // The parts are stored, not compressed, so the sheet's text can be read straight from the file.
    const body = new TextDecoder().decode(bytes);
    expect(body).toContain(line.client.lastName);
    expect(body).toContain(line.authorization.number);

    const pdf = await call(app(), `/billing/${centerId}/file?month=${lastMonth()}&format=pdf`, host);
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get("content-type")).toBe("application/pdf");
    expect(new TextDecoder().decode(new Uint8Array(await pdf.arrayBuffer()).slice(0, 5))).toBe("%PDF-");
    expect((await call(app(), `/billing/${centerId}/file?month=${lastMonth()}&format=csv`, host)).status).toBe(400);

    expect(await exports()).toBe(before + 2);
  });

  it("BILL-05 APPR-06 marks the month entered once it has ended, and locks the visits on it", async () => {
    expect(await error(await send(`/billing/${centerId}/${thisMonth()}/enter`, "POST", { enteredOn: today() }))).toMatch(/once it has ended/);
    expect(await error(await send(`/billing/${centerId}/${lastMonth()}/enter`, "POST", { enteredOn: day(28) }))).toMatch(/Choose a date entered/);
    const res = await send(`/billing/${centerId}/${lastMonth()}/enter`, "POST", { enteredOn: today() });
    expect(res.status).toBe(201);
    expect(await error(await send(`/billing/${centerId}/${lastMonth()}/enter`, "POST", { enteredOn: today() }))).toMatch(/already marked entered/);

    const w = await get<Worksheet>(`/billing/${centerId}?month=${lastMonth()}`);
    expect(w.state).toBe("entered");
    expect(w.invoice?.enteredOn).toBe(today());
    expect(w.lines.find((l) => l.client.id === clientId)?.visits.map((v) => v.id)).toEqual([visitIds[0], visitIds[1]]);
    // A billed visit no longer changes.
    const change = withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.visits set units = 1 where id = ${visitIds[0]!}`));
    await expect(change).rejects.toThrow();
    // PLAT-07: and the rate the month was billed at is kept.
    const billed = (await get<RegionalCenterDetail>(`/settings/regional-centers/${centerId}`)).services.find((s) => s.rates.some((r) => r.invoiced))!;
    const kept = await call(app(), `/settings/vendor-services/${billed.id}/rates/${billed.rates.find((r) => r.invoiced)!.id}`, host, { method: "DELETE" });
    expect(kept.status).toBe(400);
    expect((await json<{ error: { code: string } }>(kept)).error.code).toBe("RATE_INVOICED");
  });

  it("BILL-06 an entered month waits on the Billing home until it is paid, and leaves the To do (D-107)", async () => {
    const home = await get<BillingHome>("/billing/home");
    expect(home.toEnter.filter((e) => e.center.id === centerId && e.month === lastMonth())).toEqual([]);
    const waiting = home.waiting.filter((w) => w.center.id === centerId);
    expect(waiting.map((w) => [w.month, w.enteredOn])).toEqual([[lastMonth(), today()]]);
    expect(waiting[0]!.amountCents).toBe(home.months[1]!.centers.find((c) => c.center.id === centerId)!.amountCents);
  });

  it("BILL-06 records what the center paid, and shows it short", async () => {
    expect(await error(await send(`/billing/${centerId}/${lastMonth()}/payment`, "POST", { paidCents: 100, paidOn: day(1), note: null }))).toMatch(/Choose a date paid/);
    const w = await get<Worksheet>(`/billing/${centerId}?month=${lastMonth()}`);
    const res = await send(`/billing/${centerId}/${lastMonth()}/payment`, "POST", { paidCents: w.totals.amountCents - 500, paidOn: today(), note: "One line held back" });
    expect(res.status).toBe(200);
    const paid = await get<Worksheet>(`/billing/${centerId}?month=${lastMonth()}`);
    expect(paid.state).toBe("paid");
    expect(paid.invoice?.paidCents).toBe(w.totals.amountCents - 500);
    expect(paid.invoice?.paymentNote).toBe("One line held back");
    expect((await get<BillingHome>("/billing/home")).waiting.filter((w) => w.center.id === centerId)).toEqual([]);
  });
});

describe("reports (DASH-01, DASH-04)", () => {
  const host = "app.demo.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const send = (path: string, method: string, body: object) => call(app(), path, host, { method, body: JSON.stringify(body) });
  const get = async <T>(path: string) => json<T>(await call(app(), path, host));
  const error = async (res: Response) => (await json<{ error: { message: string } }>(res)).error.message;
  const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const month = () => today().slice(0, 7);

  let tenantId: string;
  let staffId: string;
  let clientId: string;
  beforeAll(async () => {
    tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const bay = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items.find((c) => c.name === "Bayside Regional Center (fictional)")!;
    const svc = (await get<RegionalCenterDetail>(`/settings/regional-centers/${bay.id}`)).services[0]!;
    const client = await json<ClientDetail>(
      await send("/clients", "POST", { firstName: "Informe", lastName: "Fixture", dob: "2013-04-01", regionalCenterId: bay.id, services: ["fbs"] }),
    );
    clientId = client.id;
    const auth = (
      await json<ClientDetail>(
        await send(`/clients/${client.id}/authorizations`, "POST", { vendorServiceId: svc.id, number: "55500123", startDate: `${month()}-01`, endDate: `${month()}-28`, unitsAuthorized: 40 }),
      )
    ).authorizations[0]!;
    staffId = (await json<StaffDetail>(await send("/staff", "POST", { title: "Consultant", name: "Report Consultant", email: "report1@demo.example.test", roles: ["consultant"], region: "Report Region" }))).id;
    // One delivered visit of 2 hours on the first of this month.
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.visits (client_id, staff_id, authorization_id, scheduled_start, scheduled_end, check_in_at, check_out_at, check_in_method, verification, units, status)
        values (${clientId}, ${staffId}, ${auth.id}, (${`${month()}-01`}::date + time '09:00')::timestamp::timestamptz, (${`${month()}-01`}::date + time '11:00')::timestamp::timestamptz,
          (${`${month()}-01`}::date + time '09:00')::timestamp::timestamptz, (${`${month()}-01`}::date + time '11:00')::timestamp::timestamptz, 'qr', 'verified', 2, 'approved')`),
    );
  });

  it("DASH-04 sets an hour target from a month on, and refuses one that cannot hold", async () => {
    const saved = await json<StaffDetail>(await send(`/staff/${staffId}/hour-target`, "POST", { startsOn: month(), hours: 100 }));
    expect(saved.hourTargets).toEqual([{ startsOn: month(), hours: 100 }]);
    // Setting the same month again replaces it.
    const again = await json<StaffDetail>(await send(`/staff/${staffId}/hour-target`, "POST", { startsOn: month(), hours: 120 }));
    expect(again.hourTargets).toEqual([{ startsOn: month(), hours: 120 }]);

    const past = await send(`/staff/${staffId}/hour-target`, "POST", { startsOn: "2020-01", hours: 50 });
    expect(past.status).toBe(400);
    expect(await error(past)).toBe("Choose this month or a later one, up to a year ahead");
    expect((await send(`/staff/${staffId}/hour-target`, "POST", { startsOn: month(), hours: 301 })).status).toBe(400);
    const biller = (await json<StaffDetail>(await send("/staff", "POST", { title: "Billing", name: "Report Biller", email: "report2@demo.example.test", roles: ["billing"] }))).id;
    const wrong = await send(`/staff/${biller}/hour-target`, "POST", { startsOn: month(), hours: 80 });
    expect(await error(wrong)).toBe("Report Biller is not a consultant or BCBA, so has no hour target");
  });

  it("DASH-01 counts delivered hours against the target for the month so far, by region, person and visit", async () => {
    const all = await get<HoursReport>("/reports/hours");
    const region = all.rows.find((r) => r.key === "Report Region")!;
    expect(region.hours).toBe(2);
    // PLAT-07: a weekday holiday lowers the month's target by its share of the working days.
    const w = all.workingDays;
    const target = (120 * w.total) / (w.total + w.holidays);
    expect(region.monthTarget).toBe(Math.round(target * 10) / 10);
    expect(region.targetToDate).toBe(Math.round(((target * w.passed) / w.total) * 10) / 10);
    expect(region.verified).toBe(1);

    // DASH-04: the Staff list shows the same hours and target as the report.
    const list = await get<StaffList>("/staff");
    const listed = list.items.find((s) => s.id === staffId)!;
    expect(list.month).toBe(all.month);
    expect(listed.month).toEqual({ hours: region.hours, target: region.monthTarget });
    expect(list.items.find((s) => s.roles.length === 1 && s.roles[0] === "billing")?.month ?? null).toBeNull();

    const people = await get<HoursReport>("/reports/hours?region=Report%20Region");
    expect(people.region).toBe("Report Region");
    expect(people.rows.map((r) => r.label)).toEqual(["Report Consultant"]);

    const person = await get<HoursReport>(`/reports/hours?staff=${staffId}`);
    expect(person.person?.name).toBe("Report Consultant");
    expect(person.visits).toHaveLength(1);
    expect(person.visits[0]).toMatchObject({ day: `${month()}-01`, start: "09:00", end: "11:00", hours: 2, client: { id: clientId } });

    // A month outside the picker falls back to this month.
    expect((await get<HoursReport>("/reports/hours?month=1999-01")).month).toBe(month());
  });

  it("DASH-03 CLIENT-01 gives a supervisor their own people's hours and overdue notes, clients as initials unless the reader is on their team", async () => {
    const bcba = (await json<StaffDetail>(await send("/staff", "POST", { title: "BCBA", name: "Report Supervisor", email: "report3@demo.example.test", roles: ["bcba"] }))).id;
    const other = (await json<StaffDetail>(await send("/staff", "POST", { title: "BCBA", name: "Report Other", email: "report4@demo.example.test", roles: ["bcba"] }))).id;
    expect((await send(`/staff/${staffId}`, "PATCH", { supervisorId: bcba })).status).toBe(200);
    const as = async <T>(id: string, path: string) => json<T>(await call(app(), path, host, { headers: { "x-tendline-dev-staff": id } }));

    const team = await as<HoursReport>(bcba, "/reports/hours?team=me");
    expect(team).toMatchObject({ team: true, region: null, person: null });
    expect(team.rows.map((r) => [r.label, r.hours])).toEqual([["Report Consultant", 2]]);
    expect(team.totals.label).toBe("Team total");
    expect((await as<HoursReport>(other, "/reports/hours?team=me")).rows).toEqual([]);

    // One note a day and more after check-out, one checked out an hour ago: only the first is overdue.
    const authId = (await get<ClientDetail>(`/clients/${clientId}`)).authorizations[0]!.id;
    await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute(sql`insert into app.visits (client_id, staff_id, authorization_id, scheduled_start, scheduled_end, check_in_at, check_out_at, check_in_method, verification, status)
        values (${clientId}, ${staffId}, ${authId}, now() - interval '${sql.raw(String(SUBMIT_OVERDUE_HOURS + 3))} hours', now() - interval '${sql.raw(String(SUBMIT_OVERDUE_HOURS + 2))} hours',
                now() - interval '${sql.raw(String(SUBMIT_OVERDUE_HOURS + 3))} hours', now() - interval '${sql.raw(String(SUBMIT_OVERDUE_HOURS + 2))} hours', 'qr', 'verified', 'in_progress'),
               (${clientId}, ${staffId}, ${authId}, now() - interval '2 hours', now() - interval '1 hour', now() - interval '2 hours', now() - interval '1 hour', 'qr', 'verified', 'in_progress')`),
    );
    const notes = await as<NotesOverdueReport>(bcba, "/reports/notes-overdue?team=me");
    expect(notes.items).toHaveLength(1);
    expect(notes.items[0]).toMatchObject({ staff: { id: staffId, name: "Report Consultant" }, client: { id: clientId, name: "I.F." }, sentBack: false });
    expect(JSON.stringify(notes)).not.toMatch(/Informe|Fixture/);
    // CLIENT-01: the Owner, and the client's own BCBA, read the full name.
    const owned = (await get<NotesOverdueReport>("/reports/notes-overdue")).items.find((n) => n.client.id === clientId)!;
    expect(owned.client.name).not.toBe("I.F.");
    expect(owned.client.name).toMatch(/^\S.*, \S/);
    const [before] = await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ bcba_id: string | null }>(sql`select bcba_id from app.clients where id = ${clientId}`));
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.clients set bcba_id = ${bcba} where id = ${clientId}`));
    expect((await as<NotesOverdueReport>(bcba, "/reports/notes-overdue?team=me")).items[0]!.client.name).toBe(owned.client.name);
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.clients set bcba_id = ${before!.bcba_id} where id = ${clientId}`));
    expect((await as<NotesOverdueReport>(other, "/reports/notes-overdue?team=me")).items).toEqual([]);
    // Without team, everyone the reader may see.
    expect((await get<NotesOverdueReport>("/reports/notes-overdue")).items.map((n) => n.staff.id)).toContain(staffId);
    // D-42: the agency sets the deadline. Two days, and the note is not overdue yet.
    expect((await send("/settings/rules", "PATCH", { submitOverdueHours: 48 })).status).toBe(200);
    expect(await as<NotesOverdueReport>(bcba, "/reports/notes-overdue?team=me")).toEqual({ hours: 48, items: [] });
    expect((await send("/settings/rules", "PATCH", { submitOverdueHours: 2 })).status).toBe(400);
    expect((await send("/settings/rules", "PATCH", { submitOverdueHours: 24 })).status).toBe(200);
  });

  it("DASH-01 answers every report, and audits each read without names", async () => {
    const ending = await get<AuthorizationsReport>("/reports/authorizations?days=90");
    expect(ending.days).toBe(90);
    expect(ending.items.some((a) => a.client.id === clientId)).toBe(today() <= `${month()}-28`);
    expect((await get<BillingReport>("/reports/billing?months=12")).months).toBe(12);
    expect(Array.isArray((await get<CredentialsReport>("/reports/credentials")).rows)).toBe(true);
    for (const name of ["verification", "referrals", "crisis"]) expect((await call(app(), `/reports/${name}`, host)).status).toBe(200);
    expect((await call(app(), "/reports/nothing", host)).status).toBe(404);

    const rows = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: Record<string, unknown> }>(sql`select detail from app.audit_events where entity = 'report' order by at`),
    );
    expect(rows.map((r) => r.detail.report)).toEqual(expect.arrayContaining(["hours", "authorizations", "billing", "credentials", "verification", "referrals", "crisis"]));
    expect(JSON.stringify(rows)).not.toContain("Informe");
  });

  it("REF-05 CLIENT-01 names a referral in the month's list in full for the Owner, by initials for billing, and keeps initials for the export", async () => {
    const referral = await withTenant(t.app.db, { tenantId }, async (tx) => {
      const rc = (await tx.execute<{ id: string }>(sql`select id from app.regional_centers limit 1`))[0]!.id;
      return (
        await tx.execute<{ id: string }>(sql`insert into app.referrals (received_at, respond_by, source, regional_center_id, coordinator_name, first_name, last_name, dob, reason, service, city)
          values (now() - interval '1 minute', now() + interval '4 hours', 'form', ${rc}, 'Sam Coordinator', 'Quill', 'Ostrander', '2016-02-02', 'Test', 'fbs', 'Fresno') returning id`)
      )[0]!.id;
    });
    // Someone who may read reports but is not the Owner or Operations.
    const biller = await withTenant(t.app.db, { tenantId }, async (tx) => (await tx.execute<{ id: string }>(sql`select id from app.staff where active and roles = '{billing}' limit 1`))[0]!.id);
    const path = `/reports/referrals?month=${month()}`;
    const owner = (await get<ReferralsReport>(path)).referrals.find((x) => x.id === referral)!;
    expect(owner).toMatchObject({ initials: "Q.O.", name: "Ostrander, Quill" });
    const billing = (await json<ReferralsReport>(await call(app(), path, host, { headers: { "x-tendline-dev-staff": biller } }))).referrals.find((x) => x.id === referral)!;
    expect(billing).toMatchObject({ initials: "Q.O.", name: "Q.O." });
  });

  it("DASH-05 records a report read for the monthly PDF as an export, and an unknown format as a look", async () => {
    expect((await call(app(), `/reports/crisis?month=${month()}&export=pdf`, host)).status).toBe(200);
    expect((await call(app(), `/reports/crisis?month=${month()}&export=docx`, host)).status).toBe(200);
    const [look, exported] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ action: string; detail: Record<string, unknown> }>(
        sql`select action, detail from app.audit_events where entity = 'report' and detail->>'report' = 'crisis' order by at desc limit 2`,
      ),
    );
    expect(exported).toMatchObject({ action: "export", detail: { format: "pdf" } });
    expect(look).toMatchObject({ action: "view" });
    expect(look!.detail.format).toBeUndefined();
  });
});

describe("holidays (PLAT-07)", () => {
  const host = "app.demo.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const send = (path: string, method: string, body?: object, as = host) =>
    call(app(), path, as, body === undefined ? { method } : { method, body: JSON.stringify(body) });
  const page = async (year: number, as = host) => json<HolidaysPage>(await call(app(), `/settings/holidays?year=${year}`, as));
  const thisYear = Number(new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }).slice(0, 4));
  const later = thisYear + 3;

  it("PLAT-07 adds, renames and removes a holiday after today, one a day", async () => {
    const empty = await page(later);
    expect(empty.holidays).toEqual([]);
    expect(empty.years).toEqual(expect.arrayContaining([thisYear, thisYear + 1]));

    const added = await send("/settings/holidays", "POST", { day: `${later}-08-13`, name: "Staff training day" });
    expect(added.status).toBe(201);
    const [h] = (await json<HolidaysPage>(added)).holidays;
    expect(h).toMatchObject({ day: `${later}-08-13`, name: "Staff training day", visits: 0 });

    // PLAT-07 VISIT-35: the week of visits names it.
    expect((await json<VisitWeek>(await call(app(), `/visits/week?week=${later}-08-13`, host))).holidays).toContainEqual({ day: `${later}-08-13`, name: "Staff training day" });
    const twice = await send("/settings/holidays", "POST", { day: `${later}-08-13`, name: "Again" });
    expect(twice.status).toBe(400);
    expect((await json<{ error: { message: string } }>(twice)).error.message).toMatch(/already a holiday/);
    expect((await send("/settings/holidays", "POST", { day: `${thisYear - 1}-08-13`, name: "Past" })).status).toBe(400);
    expect((await send("/settings/holidays", "POST", { day: `${later}-02-30`, name: "No such day" })).status).toBe(400);

    const renamed = await json<HolidaysPage>(await send(`/settings/holidays/${h!.id}`, "PATCH", { name: "Training day" }));
    expect(renamed.holidays[0]!.name).toBe("Training day");
    expect((await send(`/settings/holidays/${h!.id}`, "DELETE")).status).toBe(200);
    expect((await page(later)).holidays).toEqual([]);
  });

  it("PLAT-07 keeps holidays up to today as they are", async () => {
    const past = (await page(2026)).holidays.find((x) => x.day === "2026-01-01")!;
    expect(past).toBeDefined();
    expect((await send(`/settings/holidays/${past.id}`, "PATCH", { name: "Changed" })).status).toBe(400);
    expect((await send(`/settings/holidays/${past.id}`, "DELETE")).status).toBe(400);
  });

  it("PLAT-07 copies the year before onto this year's dates, skipping days already there", async () => {
    await send("/settings/holidays", "POST", { day: `${later - 1}-09-06`, name: "Labor Day" });
    await send("/settings/holidays", "POST", { day: `${later - 1}-11-25`, name: "Thanksgiving" });
    const preview = await page(later);
    expect(preview.copy.map((x) => x.name)).toEqual(["Labor Day", "Thanksgiving"]);
    const copied = await send("/settings/holidays/copy", "POST", { year: later });
    expect(copied.status).toBe(201);
    const after = await json<HolidaysPage>(copied);
    expect(after.holidays).toHaveLength(2);
    // Labor Day is the first Monday of September; Thanksgiving the fourth Thursday of November.
    for (const x of after.holidays) expect(new Date(`${x.day}T00:00:00Z`).getUTCDay()).toBe(x.name === "Labor Day" ? 1 : 4);
    expect(after.copy.every((x) => x.skip === "taken")).toBe(true);
    expect((await send("/settings/holidays/copy", "POST", { year: later })).status).toBe(400);
  });

  it("PLAT-07 DASH-04 switches whether holidays lower hour targets", async () => {
    expect((await page(later)).rules.holidaysLowerTargets).toBe(true);
    const off = await send("/settings/rules", "PATCH", { holidaysLowerTargets: false });
    expect(await json<AgencyRules>(off)).toMatchObject({ holidaysLowerTargets: false });
    expect((await json<HoursReport>(await call(app(), "/reports/hours", host))).holidaysLowerTargets).toBe(false);
    expect((await send("/settings/rules", "PATCH", { holidaysLowerTargets: "no" })).status).toBe(400);
    await send("/settings/rules", "PATCH", { holidaysLowerTargets: true });
    expect((await page(later)).rules.holidaysLowerTargets).toBe(true);
  });

  it("PLAT-07 does not show or change another agency's holidays", async () => {
    const demo = (await page(2026)).holidays[0]!;
    expect((await page(2026, "app.tk.localhost")).holidays.map((x) => x.id)).not.toContain(demo.id);
    expect((await send(`/settings/holidays/${demo.id}`, "PATCH", { name: "X" }, "app.tk.localhost")).status).toBe(404);
    expect((await send(`/settings/holidays/${demo.id}`, "DELETE", undefined, "app.tk.localhost")).status).toBe(404);
  });
});

describe("payroll (PAY-01, PAY-02)", () => {
  const host = "app.demo.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const send = (path: string, method: string, body?: object) => call(app(), path, host, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
  const get = async <T>(path: string) => json<T>(await call(app(), path, host));
  const linesFor = (d: PayPeriodDetail, staffId: string) => d.lines.filter((l) => l.staff.id === staffId);
  const error = async (res: Response) => (await json<{ error: { message: string } }>(res)).error.message;

  let tenantId: string;
  let staffId: string;
  let waitingVisit: string;
  beforeAll(async () => {
    tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const bay = (await get<{ items: RegionalCenterSummary[] }>("/settings/regional-centers")).items.find((c) => c.name === "Bayside Regional Center (fictional)")!;
    const svc = (await get<RegionalCenterDetail>(`/settings/regional-centers/${bay.id}`)).services[0]!;
    const client = await json<ClientDetail>(await send("/clients", "POST", { firstName: "Nomina", lastName: "Fixture", dob: "2014-03-03", regionalCenterId: bay.id, services: ["fbs"] }));
    const auth = (
      await json<ClientDetail>(
        await send(`/clients/${client.id}/authorizations`, "POST", { vendorServiceId: svc.id, number: "55500777", startDate: "2025-12-01", endDate: "2026-01-31", unitsAuthorized: 40 }),
      )
    ).authorizations[0]!;
    staffId = (await json<StaffDetail>(await send("/staff", "POST", { title: "Consultant", name: "Pay Consultant", email: "pay1@demo.example.test", roles: ["consultant"], region: "Pay Region" }))).id;
    const visit = (day: string, from: string, to: string, status: string) => sql`
      insert into app.visits (client_id, staff_id, authorization_id, scheduled_start, scheduled_end, check_in_at, check_out_at, check_in_method, verification, units, status)
      values (${client.id}, ${staffId}, ${auth.id}, (${day}::date + ${from}::time)::timestamp::timestamptz, (${day}::date + ${to}::time)::timestamp::timestamptz,
        (${day}::date + ${from}::time)::timestamp::timestamptz, (${day}::date + ${to}::time)::timestamp::timestamptz, 'qr', 'verified', 2, ${status})
      returning id`;
    await withTenant(t.app.db, { tenantId }, async (tx) => {
      // Two approved visits on Jan 5: 2 hours with a 12.5 mile drive at $0.70, then 1.5 hours.
      const [first] = await tx.execute<{ id: string }>(visit("2026-01-05", "09:00", "11:00", "approved"));
      await tx.execute(sql`insert into app.trips (visit_id, from_kind, calculated_miles, claimed_miles, rate_mills) values (${first!.id}, 'home', 12.5, 12.5, 700)`);
      await tx.execute(visit("2026-01-05", "13:00", "14:30", "approved"));
      // Before the first pay period: paid outside Tendline, so never in a period.
      await tx.execute(visit("2025-12-29", "09:00", "10:00", "approved"));
      // One still waiting for review on Jan 6.
      const [waiting] = await tx.execute<{ id: string }>(visit("2026-01-06", "09:00", "10:00", "submitted"));
      waitingVisit = waiting!.id;
    });
  });

  it("PAY-01 totals approved hours and mileage by person, day and pay code, and counts visits still waiting", async () => {
    const made = await send("/payroll", "POST", { startsOn: "2026-01-01", endsOn: "2026-01-14" });
    expect(made.status).toBe(201);
    const period = await json<PayPeriodDetail>(made);
    expect(period.status).toBe("open");
    expect(linesFor(period, staffId)).toEqual([
      { staff: { id: staffId, name: "Pay Consultant" }, day: "2026-01-05", payCode: expect.any(String), visits: 2, hours: 3.5, miles: 12.5, mileageCents: 875, unratedMiles: 0, expensesCents: 0, late: false },
    ]);
    expect(period.waiting).toBeGreaterThanOrEqual(1);
    expect((await send("/payroll", "POST", { startsOn: "2026-01-10", endsOn: "2026-01-20" })).status).toBe(400);
    expect((await send("/payroll", "POST", { startsOn: "2026-01-15", endsOn: "2026-03-01" })).status).toBe(400);
    // No file until the period is exported and locked.
    expect((await call(app(), `/payroll/${period.id}/file`, host)).status).toBe(400);
  });

  it("PAY-01 D-108 names the period to export with what still waits in it", async () => {
    const before = await get<PayrollOverview>("/payroll");
    const first = before.periods.find((p) => p.startsOn === "2026-01-01")!;
    expect(before.toExport).toMatchObject({ id: first.id, waiting: expect.any(Number), openSessions: expect.any(Number), waitingTime: expect.any(Number), waitingTimeOff: expect.any(Number), late: 0 });
    expect(before.toExport!.waiting).toBeGreaterThanOrEqual(1);
  });

  it("PAY-02 locks an exported period, and a visit approved later goes to the next one as a late line", async () => {
    const { periods } = await get<PayrollOverview>("/payroll");
    const first = periods.find((p) => p.startsOn === "2026-01-01")!;
    const exported = await json<PayPeriodDetail>(await send(`/payroll/${first.id}/export`, "POST"));
    expect(exported.status).toBe("exported");
    expect(linesFor(exported, staffId)).toHaveLength(1);
    expect((await send(`/payroll/${first.id}/export`, "POST")).status).toBe(400);
    expect((await send(`/payroll/${first.id}`, "DELETE")).status).toBe(400);

    const file = await call(app(), `/payroll/${first.id}/file`, host);
    expect(file.headers.get("content-disposition")).toContain("payroll-2026-01-01-to-2026-01-14.csv");
    const csv = await file.text();
    expect(csv).toContain("Pay Consultant,pay1@demo.example.test,2026-01-05,");
    expect(csv).toContain(",2,3.50,12.5,8.75,0.00,No");

    // Q-09: totals by person, with the payroll ID and the agency's earning codes.
    expect((await send(`/staff/${staffId}`, "PATCH", { payrollId: "E-1042" })).status).toBe(200);
    const other = await json<StaffDetail>(await send("/staff", "POST", { title: "Consultant", name: "Pay Other", email: "pay2@demo.example.test", roles: ["consultant"] }));
    const taken = await send(`/staff/${other.id}`, "PATCH", { payrollId: "E-1042" });
    expect(taken.status).toBe(400);
    expect((await json<{ error: { message: string } }>(taken)).error.message).toMatch(/Pay Consultant already has payroll ID E-1042/);
    expect((await send("/settings/rules", "PATCH", { payrollLayout: "earnings", payrollMileageCode: "MILES" })).status).toBe(200);
    expect((await send("/settings/rules", "PATCH", { payrollExpenseCode: "has space" })).status).toBe(400);
    const totals = (await (await call(app(), `/payroll/${first.id}/file`, host)).text()).split(/\r\n/);
    expect(totals[0]).toBe("Employee ID,Employee,Employee email,Earning code,Hours,Miles,Amount,Period start,Period end");
    const mine = totals.filter((r) => r.startsWith("E-1042,"));
    expect(mine).toEqual([
      expect.stringMatching(/^E-1042,Pay Consultant,pay1@demo\.example\.test,[^,]+,3\.50,,,2026-01-01,2026-01-14$/),
      "E-1042,Pay Consultant,pay1@demo.example.test,MILES,,12.5,8.75,2026-01-01,2026-01-14",
    ]);
    const page = await get<PayrollFilePage>("/settings/payroll-file");
    expect(page).toMatchObject({ layout: "earnings", mileageCode: "MILES", expenseCode: "REIMB" });
    expect(page.missing.map((p) => p.id)).toContain(other.id);
    expect(page.missing.map((p) => p.id)).not.toContain(staffId);
    await send("/settings/rules", "PATCH", { payrollLayout: "detail", payrollMileageCode: "MILEAGE" });

    // The waiting visit is approved after the export.
    await withTenant(t.app.db, { tenantId }, (tx) => tx.execute(sql`update app.visits set status = 'approved' where id = ${waitingVisit}`));
    const after = await json<PayPeriodDetail>(await call(app(), `/payroll/${first.id}`, host));
    expect(linesFor(after, staffId)).toHaveLength(1);

    // D-108: the next periods are made on the next read, each as long as the last, up to the one holding today.
    // Two reads at once take turns, so neither makes a period the other has made.
    const [overview] = await Promise.all([get<PayrollOverview>("/payroll"), get<PayrollOverview>("/payroll")]);
    const made = overview.periods.filter((p) => p.startsOn > "2026-01-01").reverse();
    expect(made[0]).toMatchObject({ startsOn: "2026-01-15", endsOn: "2026-01-28", status: "open" });
    for (const [i, p] of made.entries()) {
      expect((Date.parse(p.endsOn) - Date.parse(p.startsOn)) / 86_400_000).toBe(13);
      if (i > 0) expect(Date.parse(p.startsOn) - Date.parse(made[i - 1]!.endsOn)).toBe(86_400_000);
    }
    expect(made.at(-1)!.startsOn <= overview.today && overview.today <= made.at(-1)!.endsOn).toBe(true);
    // A second read makes none.
    expect((await get<PayrollOverview>("/payroll")).periods).toHaveLength(overview.periods.length);
    const audits = await t.owner.db.execute<{ n: number }>(
      sql`select count(*)::int as n from app.audit_events where tenant_id = ${tenantId} and entity = 'pay_period' and action = 'create' and (detail->>'auto')::boolean`,
    );
    expect(audits[0]!.n).toBe(made.length);

    // The oldest open period that has ended is the one to export: it holds the late line.
    const second = await json<PayPeriodDetail>(await call(app(), `/payroll/${made[0]!.id}`, host));
    expect(linesFor(second, staffId)).toEqual([expect.objectContaining({ day: "2026-01-06", hours: 1, late: true })]);
    expect(overview.toExport).toMatchObject({ id: made[0]!.id, late: 1 });
    // An open period made by mistake can be removed, and is not made again: only periods after the last are made.
    expect((await send(`/payroll/${second.id}`, "DELETE")).status).toBe(204);
    expect((await get<PayrollOverview>("/payroll")).periods.some((p) => p.startsOn === "2026-01-15")).toBe(false);
  });

  it("PAY-03 sends an exported period to the payroll provider once, with the payroll_direct switch on", async () => {
    const payroll = testPayroll();
    const direct = (p: PayrollPusher | null = payroll) => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, payroll: p });
    const push = (id: string, p?: PayrollPusher | null) => call(direct(p), `/payroll/${id}/push`, host, { method: "POST" });
    const view = async (id: string) => json<PayPeriodDetail>(await call(direct(), `/payroll/${id}`, host));
    const flag = (on: boolean) => t.owner.db.execute(sql`update platform.tenants set feature_flags = feature_flags || jsonb_build_object('payroll_direct', ${on}::boolean) where id = ${tenantId}`);
    const was = (await t.owner.db.execute<{ on: boolean | null }>(sql`select (feature_flags->>'payroll_direct')::boolean as on from platform.tenants where id = ${tenantId}`))[0]!.on;
    const first = (await get<PayrollOverview>("/payroll")).periods.find((p) => p.startsOn === "2026-01-01")!;
    await flag(false);
    try {
      expect((await push(first.id)).status).toBe(404);
      expect((await view(first.id)).direct).toBeNull();
      await flag(true);
      expect((await push(first.id, null)).status).toBe(404);
      const d = await view(first.id);
      expect(d).toMatchObject({ direct: { provider: "Test payroll" }, pushed: null });

      // An open period is not sent.
      const open = (await get<PayrollOverview>("/payroll")).periods.find((p) => p.status === "open")!;
      expect(await error(await push(open.id))).toMatch(/Export and lock/);

      // Everyone on it needs a payroll ID.
      const people = [...new Set(d.lines.map((l) => l.staff.id))];
      expect((await send(`/staff/${staffId}`, "PATCH", { payrollId: null })).status).toBe(200);
      expect(await error(await push(first.id))).toMatch(/no payroll ID/);
      for (const [i, id] of people.entries()) expect((await send(`/staff/${id}`, "PATCH", { payrollId: id === staffId ? "E-1042" : `P3-${i}` })).status).toBe(200);

      // The provider refuses: nothing is kept.
      expect((await push(first.id, testPayroll({ fail: true }))).status).toBe(503);
      expect((await view(first.id)).pushed).toBeNull();

      const sent = await json<PayPeriodDetail>(await push(first.id));
      expect(sent.pushed).toMatchObject({ provider: "Test payroll", reference: "TEST-1", by: null });
      expect(payroll.pushes).toHaveLength(1);
      const batch = payroll.pushes[0]!;
      expect(batch).toMatchObject({ periodId: first.id, startsOn: "2026-01-01", endsOn: "2026-01-14", mileageCode: "MILEAGE" });
      expect(batch.lines).toContainEqual(expect.objectContaining({ payrollId: "E-1042", email: "pay1@demo.example.test", day: "2026-01-05", hours: 3.5, mileageCents: 875 }));
      // Staff data only: no client and no names.
      expect(JSON.stringify(batch)).not.toMatch(/Nomina|Fixture|Pay Consultant/);
      expect(await error(await push(first.id))).toMatch(/already sent to Test payroll/);
      expect(payroll.pushes).toHaveLength(1);
    } finally {
      await flag(was ?? false);
    }
  });

  it("PAY-01 keeps payroll to Owner, Operations and Billing (D-58)", async () => {
    const consultant = await call(app(), "/payroll", host, { headers: { "x-tendline-dev-staff": staffId } });
    expect(consultant.status).toBe(403);
    const billing = (await json<StaffDetail>(await send("/staff", "POST", { title: "Billing specialist", name: "Pay Billing", email: "paybill@demo.example.test", roles: ["billing"], region: "PB" }))).id;
    expect((await call(app(), "/payroll", host, { headers: { "x-tendline-dev-staff": billing } })).status).toBe(200);
  });
});

describe("private-pay invoices (BILL-07)", () => {
  const host = "app.demo.localhost";
  const mail = memoryEmail();
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, email: mail });
  const send = (path: string, method: string, body?: object) => call(app(), path, host, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
  const get = async <T>(path: string) => json<T>(await call(app(), path, host));

  let customerId: string;
  let today: string;
  beforeAll(async () => {
    const made = await send("/private-pay/customers", "POST", { name: "Sunrise Group Home (fictional)", email: "ap@sunrise.example.test", city: "Fresno", state: "ca", zip: "93701", termsDays: 15 });
    expect(made.status).toBe(201);
    customerId = (await json<{ id: string }>(made)).id;
    today = (await get<CustomerDetail>(`/private-pay/customers/${customerId}`)).today;
  });

  it("BILL-07 keeps customers by name, with rates per service that only change from tomorrow on", async () => {
    expect((await send("/private-pay/customers", "POST", { name: "sunrise group home (FICTIONAL)" })).status).toBe(400);
    expect((await send("/private-pay/customers", "POST", { name: "Bad Zip", zip: "9370" })).status).toBe(400);
    expect((await send(`/private-pay/customers/${customerId}/rates`, "POST", { service: "training", unit: "session", rateCents: 45000, effectiveFrom: "2026-01-01" })).status).toBe(201);
    expect((await send(`/private-pay/customers/${customerId}/rates`, "POST", { service: "consulting", unit: "hour", rateCents: 15000, effectiveFrom: "2026-01-01" })).status).toBe(201);
    // A second training rate must start after today.
    expect((await send(`/private-pay/customers/${customerId}/rates`, "POST", { service: "training", unit: "session", rateCents: 50000, effectiveFrom: today })).status).toBe(400);
    const later = await send(`/private-pay/customers/${customerId}/rates`, "POST", { service: "training", unit: "session", rateCents: 50000, effectiveFrom: "2099-01-01" });
    expect(later.status).toBe(201);
    const d = await get<CustomerDetail>(`/private-pay/customers/${customerId}`);
    expect(d.state).toBe("CA");
    expect(d.rates.map((r) => [r.service, r.rateCents])).toEqual([["consulting", 15000], ["training", 45000]]);
    expect((await send(`/private-pay/customers/${customerId}`, "PATCH", { phone: "(559) 555-0170" })).status).toBe(200);
    expect((await get<CustomerDetail>(`/private-pay/customers/${customerId}`)).phone).toBe("(559) 555-0170");
    const upcoming = d.allRates.find((r) => r.upcoming)!;
    const started = d.allRates.find((r) => r.current)!;
    expect((await send(`/private-pay/customers/${customerId}/rates/${started.id}`, "DELETE")).status).toBe(400);
    expect((await send(`/private-pay/customers/${customerId}/rates/${upcoming.id}`, "DELETE")).status).toBe(204);
  });

  it("BILL-07 prices lines at the customer's rate on their day, numbers the invoice on issue, locks it, and emails the PDF", async () => {
    const draft = await json<PrivateInvoiceDetail>(await send("/private-pay/invoices", "POST", { customerId, memo: "January training" }));
    expect(draft).toMatchObject({ status: "draft", number: null, amountCents: 0 });
    expect((await send(`/private-pay/invoices/${draft.id}`, "PATCH", { memo: "January staff training" })).status).toBe(200);
    expect((await get<PrivateInvoiceDetail>(`/private-pay/invoices/${draft.id}`)).memo).toBe("January staff training");
    // No rate before the first one starts.
    expect((await send(`/private-pay/invoices/${draft.id}/lines`, "POST", { day: "2025-12-15", service: "training", description: "Staff training", quantity: 1 })).status).toBe(400);
    expect((await send(`/private-pay/invoices/${draft.id}/issue`, "POST", { issuedOn: today, email: false })).status).toBe(400);
    await send(`/private-pay/invoices/${draft.id}/lines`, "POST", { day: "2026-01-12", service: "training", description: "Positive behavior support, 8 staff", quantity: 2 });
    const withLines = await json<PrivateInvoiceDetail>(await send(`/private-pay/invoices/${draft.id}/lines`, "POST", { day: "2026-01-20", service: "consulting", description: "Program review", quantity: 1.25 }));
    expect(withLines.lines.map((l) => [l.unit, l.rateCents, l.amountCents])).toEqual([["session", 45000, 90000], ["hour", 15000, 18750]]);
    expect(withLines.amountCents).toBe(108750);
    const preview = await call(app(), `/private-pay/invoices/${draft.id}/pdf`, host);
    expect(preview.headers.get("content-type")).toBe("application/pdf");
    expect(new TextDecoder().decode((await preview.arrayBuffer()).slice(0, 5))).toBe("%PDF-");

    const issued = await json<{ number: number; emailError: string | null }>(await send(`/private-pay/invoices/${draft.id}/issue`, "POST", { issuedOn: today, email: true }));
    expect(issued.emailError).toBeNull();
    const d = await get<PrivateInvoiceDetail>(`/private-pay/invoices/${draft.id}`);
    expect(d).toMatchObject({ status: "issued", number: issued.number, issuedOn: today, emailedTo: "ap@sunrise.example.test" });
    expect(d.dueOn! > today).toBe(true);
    const sent = mail.sent.at(-1)!;
    // A customer has no language of its own, so the demo agency's default, Spanish, speaks (PLAT-10).
    expect(sent.subject).toBe(`Factura ${issued.number} de ${sent.fromName}`);
    expect(sent.text).toContain("$1,087.50");
    expect(sent.attachments?.[0]).toMatchObject({ filename: `invoice-${issued.number}.pdf`, contentType: "application/pdf" });
    const mails = mail.sent.length;
    expect((await send(`/private-pay/invoices/${draft.id}/email`, "POST")).status).toBe(200);
    expect(mail.sent).toHaveLength(mails + 1);

    // Issued: the lines, the memo and the draft-only actions are refused.
    expect((await send(`/private-pay/invoices/${draft.id}/lines`, "POST", { day: "2026-01-21", service: "consulting", description: "More", quantity: 1 })).status).toBe(400);
    expect((await send(`/private-pay/invoices/${draft.id}/lines/${d.lines[0]!.id}`, "DELETE")).status).toBe(400);
    expect((await send(`/private-pay/invoices/${draft.id}`, "DELETE")).status).toBe(400);
    expect((await send(`/private-pay/invoices/${draft.id}/issue`, "POST", { issuedOn: today, email: false })).status).toBe(400);
    // The next one gets the next number.
    const second = await json<PrivateInvoiceDetail>(await send("/private-pay/invoices", "POST", { customerId, memo: null }));
    await send(`/private-pay/invoices/${second.id}/lines`, "POST", { day: "2026-02-02", service: "consulting", description: "Phone consult", quantity: 0.5 });
    const n2 = await json<{ number: number }>(await send(`/private-pay/invoices/${second.id}/issue`, "POST", { issuedOn: today, email: false }));
    expect(n2.number).toBe(issued.number + 1);

    // Paid, and void, close an invoice; the list shows balances by view.
    expect((await send(`/private-pay/invoices/${draft.id}/payments`, "POST", { amountCents: 108750, paidOn: today })).status).toBe(201);
    expect((await send(`/private-pay/invoices/${draft.id}/void`, "POST", { reason: "Sent twice" })).status).toBe(400);
    expect((await send(`/private-pay/invoices/${second.id}/void`, "POST", { reason: "Billed in error" })).status).toBe(200);
    expect((await send(`/private-pay/invoices/${second.id}/payments`, "POST", { amountCents: 100, paidOn: today })).status).toBe(400);
    const paid = await get<PrivatePayOverview>("/private-pay?view=paid");
    expect(paid.invoices.map((i) => i.id)).toContain(draft.id);
    expect(paid.counts.void).toBeGreaterThanOrEqual(1);

    // Paid in part: the rest is still owed, so the invoice stays open and counts in the balance until paid in full.
    const part = await json<PrivateInvoiceDetail>(await send("/private-pay/invoices", "POST", { customerId, memo: "March consulting" }));
    await send(`/private-pay/invoices/${part.id}/lines`, "POST", { day: "2026-03-02", service: "consulting", description: "Program review", quantity: 2.5 });
    await send(`/private-pay/invoices/${part.id}/issue`, "POST", { issuedOn: today, email: false });
    const before = await get<PrivatePayOverview>("/private-pay?view=open");
    expect((await send(`/private-pay/invoices/${part.id}/payments`, "POST", { amountCents: 0, paidOn: today })).status).toBe(400);
    expect((await send(`/private-pay/invoices/${part.id}/payments`, "POST", { amountCents: 30000, paidOn: "2026-01-01" })).status).toBe(400);
    expect((await send(`/private-pay/invoices/${part.id}/payments`, "POST", { amountCents: 30000, paidOn: today, note: "Check 2291" })).status).toBe(201);
    const after = await get<PrivatePayOverview>("/private-pay?view=open");
    expect(after.invoices.find((i) => i.id === part.id)).toMatchObject({ status: "paid", amountCents: 37500, owedCents: 7500 });
    expect(before.openCents - after.openCents).toBe(30000);
    expect([after.paidThisMonth.cents - before.paidThisMonth.cents, after.paidThisMonth.payments - before.paidThisMonth.payments]).toEqual([30000, 1]);
    expect((await get<PrivatePayOverview>("/private-pay?view=paid")).invoices.some((i) => i.id === part.id)).toBe(false);
    // D-109: the second payment is its own line; the first one stays.
    expect((await send(`/private-pay/invoices/${part.id}/payments`, "POST", { amountCents: 7500, paidOn: today })).status).toBe(201);
    expect((await get<PrivatePayOverview>("/private-pay?view=paid")).invoices.find((i) => i.id === part.id)?.owedCents).toBe(0);
    const both = await get<PrivateInvoiceDetail>(`/private-pay/invoices/${part.id}`);
    expect(both.payments.map((p) => [p.amountCents, p.note])).toEqual([[30000, "Check 2291"], [7500, null]]);
    expect(both.paidCents).toBe(37500);

    // A payment typed wrong is corrected, and one that is not this invoice's is removed: the total follows.
    const [first, last] = both.payments;
    expect((await send(`/private-pay/invoices/${part.id}/payments/${last!.id}`, "PATCH", { amountCents: 5000, paidOn: today })).status).toBe(200);
    expect((await get<PrivateInvoiceDetail>(`/private-pay/invoices/${part.id}`)).owedCents).toBe(2500);
    expect((await send(`/private-pay/invoices/${draft.id}/payments/${last!.id}`, "DELETE")).status).toBe(404);
    expect((await send(`/private-pay/invoices/${part.id}/payments/${last!.id}`, "DELETE")).status).toBe(204);
    expect((await send(`/private-pay/invoices/${part.id}/payments/${first!.id}`, "DELETE")).status).toBe(204);
    // With no payment left it is issued again, and can be voided.
    expect(await get<PrivateInvoiceDetail>(`/private-pay/invoices/${part.id}`)).toMatchObject({ status: "issued", paidCents: null, paidOn: null, owedCents: 37500, payments: [] });
    expect((await send(`/private-pay/invoices/${part.id}/void`, "POST", { reason: "Billed in error" })).status).toBe(200);

    // A draft made by mistake is deleted, with its lines.
    const third = await json<PrivateInvoiceDetail>(await send("/private-pay/invoices", "POST", { customerId, memo: null }));
    await send(`/private-pay/invoices/${third.id}/lines`, "POST", { day: "2026-02-03", service: "consulting", description: "Wrong customer", quantity: 1 });
    expect((await send(`/private-pay/invoices/${third.id}`, "DELETE")).status).toBe(204);
    expect((await call(app(), `/private-pay/invoices/${third.id}`, host)).status).toBe(404);
  });

  it("BILL-07 emails a reminder for a late invoice only, word for word as it was read, with the PDF (D-109)", async () => {
    const make = async (issuedOn: string) => {
      const d = await json<PrivateInvoiceDetail>(await send("/private-pay/invoices", "POST", { customerId, memo: "Reminder test" }));
      await send(`/private-pay/invoices/${d.id}/lines`, "POST", { day: "2026-03-02", service: "consulting", description: "Program review", quantity: 2 });
      expect((await send(`/private-pay/invoices/${d.id}/issue`, "POST", { issuedOn, email: false })).status).toBe(200);
      return d.id;
    };
    const fresh = await make(today);
    expect((await send(`/private-pay/invoices/${fresh}/reminder`, "POST")).status).toBe(400);

    const late = await make("2026-03-05");
    await send(`/private-pay/invoices/${late}/payments`, "POST", { amountCents: 10000, paidOn: "2026-03-10" });
    const list = await get<PrivatePayOverview>("/private-pay?view=open");
    // The most overdue first; it is due 15 days after March 5.
    expect(list.invoices.find((i) => i.id === late)).toMatchObject({ overdue: true, daysLate: Math.round((Date.parse(today) - Date.parse("2026-03-20")) / 86_400_000), owedCents: 20000, remindedOn: null });

    const preview = await get<PrivateReminderPreview>(`/private-pay/invoices/${late}/reminder`);
    expect(preview.to).toBe("ap@sunrise.example.test");
    expect(preview.text.join(" ")).toContain("$200.00");
    const before = mail.sent.length;
    expect((await send(`/private-pay/invoices/${late}/reminder`, "POST")).status).toBe(200);
    expect(mail.sent).toHaveLength(before + 1);
    const sent = mail.sent.at(-1)!;
    expect(sent.subject).toBe(preview.subject);
    for (const p of preview.text) expect(sent.text).toContain(p);
    // The number, the amount and the day only: never who it is for or what the work was.
    expect(`${sent.subject} ${sent.text}`).not.toMatch(/Sunrise|Program review|Reminder test/);
    expect(sent.attachments).toHaveLength(1);

    const d = await get<PrivateInvoiceDetail>(`/private-pay/invoices/${late}`);
    expect(d.emails).toMatchObject([{ kind: "reminder", to: "ap@sunrise.example.test" }]);
    expect(d.remindedOn).not.toBeNull();
    // A reminder is not the invoice's own email.
    expect(d.emailedTo).toBeNull();
  });

  it("BILL-07 keeps private pay to Billing, Operations and the Owner, who may add an invoice herself (D-57)", async () => {
    const consultant = (await json<StaffDetail>(await send("/staff", "POST", { title: "Consultant", name: "PP Consultant", email: "pp1@demo.example.test", roles: ["consultant"], region: "PP" }))).id;
    const owner = (await json<StaffDetail>(await send("/staff", "POST", { title: "Owner", name: "PP Owner", email: "pp2@demo.example.test", roles: ["owner"], region: "PP" }))).id;
    expect((await call(app(), "/private-pay", host, { headers: { "x-tendline-dev-staff": consultant } })).status).toBe(403);
    expect((await call(app(), "/private-pay", host, { headers: { "x-tendline-dev-staff": owner } })).status).toBe(200);
    expect((await call(app(), "/private-pay/invoices", host, { method: "POST", body: JSON.stringify({ customerId, memo: null }), headers: { "x-tendline-dev-staff": owner } })).status).toBe(201);
  });
});

describe("data export (PLAT-06)", () => {
  const host = "app.demo.localhost";
  const storage = memoryStorage();
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true, storage });
  const as = (id: string, path: string) => call(app(), path, host, { headers: { "x-tendline-dev-staff": id } });
  const person = async (name: string, roles: string[]) => {
    const res = await call(app(), "/staff", host, { method: "POST", body: JSON.stringify({ name, email: `${name.replace(/\s/g, ".").toLowerCase()}@demo.example.test`, roles, title: "Office" }) });
    expect(res.status).toBe(201);
    return json<StaffDetail>(res);
  };

  /** The parts of a stored (uncompressed) ZIP, by name. */
  function unzip(bytes: Uint8Array): Map<string, string> {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const parts = new Map<string, string>();
    let at = 0;
    while (view.getUint32(at, true) === 0x04034b50) {
      const size = view.getUint32(at + 18, true);
      const nameLength = view.getUint16(at + 26, true);
      const extra = view.getUint16(at + 28, true);
      const name = new TextDecoder().decode(bytes.slice(at + 30, at + 30 + nameLength));
      const start = at + 30 + nameLength + extra;
      parts.set(name, new TextDecoder().decode(bytes.slice(start, start + size)));
      at = start + size;
    }
    return parts;
  }

  it("PLAT-06 gives the Owner every table and file as one private ZIP, without card codes or another agency's rows, and audits it", async () => {
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const tkId = (await resolveTenant(t.app.db, "app.tk.localhost"))!.tenantId;
    const owner = await person("Export Owner", ["owner"]);
    const ops = await person("Export Ops", ["operations"]);
    const documentId = crypto.randomUUID();
    const clientId = await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [rc] = await tx.execute<{ id: string }>(sql`select id from app.regional_centers limit 1`);
      const [c] = await tx.execute<{ id: string }>(sql`
        insert into app.clients (tenant_id, first_name, last_name, dob, regional_center_id)
        values (${tenantId}, 'Exportina', 'Zebulon', '2015-04-02', ${rc!.id}) returning id`);
      await tx.execute(sql`insert into app.cards (tenant_id, client_id, token, short_code) values (${tenantId}, ${c!.id}, 'SECRETTOKENABCDEFGHJKLMNPQ', 'EXP-0001')`);
      await tx.execute(sql`
        insert into app.documents (id, tenant_id, client_id, kind, title, file_name, content_type, size_bytes, sha256, blob_key)
        values (${documentId}, ${tenantId}, ${c!.id}, 'consent', 'Consent', 'consent.pdf', 'application/pdf', 13, ${"a".repeat(64)},
          ${`tenants/${tenantId}/clients/${c!.id}/documents/${documentId}`})`);
      return c!.id;
    });
    await storage.put(`tenants/${tenantId}/clients/${clientId}/documents/${documentId}`, new TextEncoder().encode("%PDF-1.7 test"), "application/pdf");
    await withTenant(t.app.db, { tenantId: tkId }, async (tx) => {
      const [rc] = await tx.execute<{ id: string }>(sql`select id from app.regional_centers limit 1`);
      await tx.execute(sql`insert into app.clients (tenant_id, first_name, last_name, dob, regional_center_id) values (${tkId}, 'Otheragency', 'Quokka', '2014-01-01', ${rc!.id})`);
    });

    expect((await as(ops.id, "/settings/data-export")).status).toBe(403);
    expect((await as(ops.id, "/settings/data-export/history")).status).toBe(403);

    const res = await as(owner.id, "/settings/data-export");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/zip");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("content-disposition")).toMatch(/^attachment; filename="agency-data-\d{4}-\d{2}-\d{2}\.zip"$/);
    const zip = unzip(new Uint8Array(await res.arrayBuffer()));

    expect(zip.get("README.txt")).toContain("client health information");
    const clientsCsv = zip.get("tables/clients.csv")!;
    expect(clientsCsv.split("\r\n")[0]).toContain('"first_name"');
    expect(clientsCsv).toContain('"Zebulon"');
    const all = [...zip.values()].join("\n");
    expect(all).not.toContain("Quokka");
    expect(all).not.toContain(tkId);
    expect(all).not.toContain("SECRETTOKENABCDEFGHJKLMNPQ");
    expect(zip.get("tables/cards.csv")).not.toContain('"token"');
    expect(zip.get("tables/cards.csv")).toContain('"EXP-0001"');
    expect(zip.get("tables/documents.csv")).toContain(`"files/documents/${documentId}.pdf"`);
    expect(zip.get(`files/documents/${documentId}.pdf`)).toBe("%PDF-1.7 test");
    expect([...zip.keys()].filter((k) => k.startsWith("tables/")).length).toBeGreaterThan(40);

    const history = await json<DataExportRecord[]>(await as(owner.id, "/settings/data-export/history"));
    expect(history[0]).toEqual({ at: { day: expect.any(String), time: expect.stringMatching(/^\d{2}:\d{2}$/) }, by: "Export Owner" });
  });
});

describe("record retention (CLIENT-06, Q-14)", () => {
  const host = "app.demo.localhost";
  const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
  const as = (id: string, path: string, method = "GET", body?: unknown) =>
    call(app(), path, host, { method, headers: { "x-tendline-dev-staff": id }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const person = async (name: string, roles: string[]) => {
    const res = await call(app(), "/staff", host, { method: "POST", body: JSON.stringify({ name, email: `${name.replace(/\s/g, ".").toLowerCase()}@demo.example.test`, roles, title: "Office" }) });
    expect(res.status).toBe(201);
    return json<StaffDetail>(res);
  };

  it("CLIENT-06 lets the Owner alone set how long records are kept, lists those past their date and holds them", async () => {
    const tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
    const owner = await person("Retention Owner", ["owner"]);
    const ops = await person("Retention Ops", ["operations"]);
    // Discharged 8 years ago as an adult: past 7 years. Discharged 8 years ago at 7: kept until 19.
    // Discharged 30 days short of 7 years: due soon. Discharged today: kept.
    const ids = await withTenant(t.app.db, { tenantId }, async (tx) => {
      const [rc] = await tx.execute<{ id: string }>(sql`select id from app.regional_centers limit 1`);
      const add = async (last: string, dob: ReturnType<typeof sql>, discharged: ReturnType<typeof sql>) =>
        (await tx.execute<{ id: string }>(sql`
          insert into app.clients (tenant_id, first_name, last_name, dob, regional_center_id, status, discharged_at)
          values (${tenantId}, 'Kept', ${last}, (${dob})::date, ${rc!.id}, 'discharged', (${discharged})::date) returning id`))[0]!.id;
      return {
        adult: await add("Adultfixture", sql`current_date - interval '40 years'`, sql`current_date - interval '8 years'`),
        minor: await add("Minorfixture", sql`current_date - interval '15 years'`, sql`current_date - interval '8 years'`),
        soon: await add("Soonfixture", sql`current_date - interval '40 years'`, sql`current_date - interval '7 years' + interval '30 days'`),
        recent: await add("Recentfixture", sql`current_date - interval '40 years'`, sql`current_date`),
      };
    });
    const page = async () => json<RetentionPage>(await as(owner.id, "/settings/retention"));

    expect((await as(ops.id, "/settings/retention")).status).toBe(403);
    expect((await as(ops.id, "/settings/retention", "PATCH", { years: 10 })).status).toBe(403);
    expect((await as(ops.id, `/settings/retention/holds/${ids.adult}`, "PUT", { reason: "Audit" })).status).toBe(403);

    const first = await page();
    expect(first.rules).toEqual({ years: 7, minorAge: 19 });
    expect(first.due.map((r) => r.clientId)).toEqual([ids.adult]);
    expect(first.soon.map((r) => r.clientId)).toEqual([ids.soon]);
    expect(first.held).toEqual([]);
    expect(first.kept).toBe(4);

    // A hold keeps the records past their date; the reason stays out of the audit log.
    expect((await as(owner.id, `/settings/retention/holds/${ids.adult}`, "PUT", { reason: "" })).status).toBe(400);
    expect((await as(owner.id, `/settings/retention/holds/${ids.recent}`, "PUT", { reason: "Records request" })).status).toBe(200);
    const held = await json<RetentionPage>(await as(owner.id, `/settings/retention/holds/${ids.adult}`, "PUT", { reason: "Pending lawsuit" }));
    expect(held.due).toEqual([]);
    expect(held.held.map((r) => [r.name, r.hold])).toEqual([
      ["Kept Adultfixture", "Pending lawsuit"],
      ["Kept Recentfixture", "Records request"],
    ]);
    const [entry] = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: unknown }>(sql`select detail from app.audit_events where entity = 'client' and entity_id = ${ids.adult} order by at desc limit 1`),
    );
    expect(entry!.detail).toEqual({ fields: ["recordsHold"], status: "held" });
    expect((await as(owner.id, `/settings/retention/holds/${ids.adult}`, "DELETE")).status).toBe(200);
    expect((await as(owner.id, `/settings/retention/holds/${ids.recent}`, "DELETE")).status).toBe(200);

    // A client still served cannot be held.
    const active = await withTenant(t.app.db, { tenantId }, async (tx) => (await tx.execute<{ id: string }>(sql`select id from app.clients where status = 'active' limit 1`))[0]!.id);
    expect((await as(owner.id, `/settings/retention/holds/${active}`, "PUT", { reason: "Audit" })).status).toBe(404);

    // Ten years: nothing is past its date. The range is checked.
    const longer = await json<RetentionPage>(await as(owner.id, "/settings/retention", "PATCH", { years: 10 }));
    expect(longer.rules).toEqual({ years: 10, minorAge: 19 });
    expect(longer.due).toEqual([]);
    expect(longer.soon).toEqual([]);
    expect((await as(owner.id, "/settings/retention", "PATCH", { years: 4 })).status).toBe(400);
    expect((await as(owner.id, "/settings/retention", "PATCH", { minorAge: 30 })).status).toBe(400);
    // A minor age of 18 and 5 years: the child discharged at 7 is now 15, so still kept.
    const shorter = await json<RetentionPage>(await as(owner.id, "/settings/retention", "PATCH", { years: 5, minorAge: 18 }));
    expect(shorter.due.map((r) => r.clientId).sort()).toEqual([ids.adult, ids.soon].sort());
    expect(shorter.due.some((r) => r.clientId === ids.minor)).toBe(false);
    await as(owner.id, "/settings/retention", "PATCH", { years: 7, minorAge: 19 });
  });
});
