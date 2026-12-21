// DASH-01 (D-106): the Reports home's months of numbers. Synthetic data only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import type { ReportTrends, StaffDetail } from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { trendSpans } from "../src/report-trends.ts";

let t: TestDatabase;
const host = "app.demo.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, init?: RequestInit) =>
  app().request(`http://x/api/v1${path}`, { ...init, headers: { host, "content-type": "application/json", ...init?.headers } });
const get = async <T>(path: string, headers: Record<string, string> = {}) => (await call(path, { headers })).json() as Promise<T>;
const as = (id: string) => ({ "x-tendline-dev-staff": id });

let tenantId: string;
let billing: string;
let today: string;

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({
    ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"),
    tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)),
    withLocalDomains: true,
  });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  const made = await call("/staff", { method: "POST", body: JSON.stringify({ name: "Trend Billing", email: "trend.billing@demo.example.test", roles: ["billing"], title: "Billing" }) });
  billing = ((await made.json()) as StaffDetail).id;
  today = (await withTenant(t.app.db, { tenantId }, (tx) => tx.execute<{ d: string }>(sql`select current_date::text as d`)))[0]!.d;
  await withTenant(t.app.db, { tenantId }, async (tx) => {
    const rc = (await tx.execute<{ id: string }>(sql`select id from app.regional_centers limit 1`))[0]!.id;
    // A referral today answered two hours later, and one not answered yet.
    for (const [first, answered] of [["Quill", true], ["Rowan", false]] as const) {
      await tx.execute(sql`insert into app.referrals (received_at, respond_by, responded_at, status, source, regional_center_id, coordinator_name, first_name, last_name, dob, reason, service, city)
        values (current_date::timestamp::timestamptz, current_date::timestamp::timestamptz + interval '1 day',
          ${answered ? sql`current_date::timestamp::timestamptz + interval '2 hours'` : sql`null`}, ${answered ? "contacted" : "new"},
          'form', ${rc}, 'Sam Coordinator', ${first}, 'Trendline', '2016-02-02', 'Test', 'fbs', 'Fresno')`);
    }
    // Last month billed $100.00 and paid $90.00: short by $10.00.
    await tx.execute(sql`insert into app.invoices (regional_center_id, month, lines, units, amount_cents, entered_on, paid_cents, paid_on)
      values (${rc}, date_trunc('month', current_date - interval '1 month')::date, 1, 4, 10000, current_date, 9000, current_date)`);
  });
});
afterAll(async () => {
  await t?.drop();
});

describe("Reports home (DASH-01, D-106)", () => {
  it("DASH-01 sets a range against the same days just before it, a short month cutting to its last day", () => {
    const six = trendSpans("2026-12-18", 6);
    expect(six.now).toEqual({ months: ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"], from: "2026-07-01", to: "2026-12-18" });
    expect(six.before).toEqual({ months: ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"], from: "2026-01-01", to: "2026-06-18" });
    expect(six.billNow).toEqual({ months: ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"], from: "2026-06-01", to: "2026-11-30" });
    expect(six.billBefore.months).toEqual(["2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05"]);
    expect(trendSpans("2026-05-31", 3).before).toEqual({ months: ["2025-12", "2026-01", "2026-02"], from: "2025-12-01", to: "2026-02-28" });
    expect(trendSpans("2027-01-10", 12).before.to).toBe("2026-01-10");
  });

  it("DASH-01 counts each report by month, with the months before, and audits the read with the range only", async () => {
    const r = await get<ReportTrends>("/reports/trends?months=3");
    expect(r.range).toBe(3);
    expect(r.now.months).toHaveLength(3);
    expect(r.now.to).toBe(today);
    expect(r.referrals.received.now.at(-1)).toBe(2);
    expect(r.referrals.answered.now.at(-1)).toBe(1);
    expect(r.referrals.answerMinutes.now.at(-1)).toBe(120);
    expect(r.referrals.received.before).toEqual([0, 0, 0]);
    expect(r.billing.paidCents.now.at(-1)).toBe(9000);
    expect(r.billing.shortCents.now.at(-1)).toBe(1000);
    expect(r.look).toContainEqual({ kind: "billing_short", count: 1, month: r.billing.now.months.at(-1) });
    expect(r.authorizations.weeks).toHaveLength(8);
    expect(r.authorizations.weeks[0]).toBe(today);
    // The Owner may see every report.
    expect(r.deadlines).not.toBeNull();
    expect(r.incidents).not.toBeNull();
    expect(r.supervision).not.toBeNull();
    // Counts only: no client is named.
    expect(JSON.stringify(r)).not.toMatch(/Quill|Rowan|Trendline/);
    const audited = await withTenant(t.app.db, { tenantId }, (tx) =>
      tx.execute<{ detail: Record<string, unknown> }>(sql`select detail from app.audit_events where entity = 'report' and detail->>'report' = 'trends'`),
    );
    expect(audited.map((a) => a.detail)).toContainEqual({ report: "trends", months: 3 });
  });

  it("DASH-01 falls back to 6 months, and leaves out the reports a reader's roles cannot open", async () => {
    expect((await get<ReportTrends>("/reports/trends?months=7")).range).toBe(6);
    const r = await get<ReportTrends>("/reports/trends", as(billing));
    expect(r.range).toBe(6);
    expect(r.now.months).toHaveLength(6);
    expect(r.incidents).toBeNull();
    expect(r.supervision).toBeNull();
  });
});
