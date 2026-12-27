import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CONTENT_AUDIENCES, CONTENT_FILTER_AUDIENCES, MESSAGE_LATE_DAYS, QUESTION_VIEWS, questionSortStart } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { lateGroups, messageState } from "../app/messages/messages";
import { visitPeriod, weekOf } from "../app/visits/~/list/filters";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(`${here}../${file}`, "utf8");

/** D-131, the index page standard: a list has filters, not tabs. Tabs stay only where they split a page into parts. */
describe("list pages follow the index page standard (D-131)", () => {
  it("CONTENT-01 CONTENT-02 D-131 News and library: the audiences to filter by are a value list, not typed into the page", () => {
    expect(read("app/library/page.tsx")).toContain("CONTENT_FILTER_AUDIENCES.map(");
    expect(CONTENT_FILTER_AUDIENCES.every((a) => CONTENT_AUDIENCES.includes(a))).toBe(true);
  });

  it("CONTENT-10 D-131 Questions start on Waiting with the longest wait first; the other views start with the newest", () => {
    expect(read("app/library/questions/page.tsx")).toContain('start: "open"');
    expect(QUESTION_VIEWS.map(questionSortStart)).toEqual(["-asked", "-asked", "asked", "-asked"]);
  });

  it("WEB-16 D-160 Messages: 3 days waiting is late in the badge and in the pill, and a done one never is", () => {
    const state = (waitedDays: number | null) => messageState({ waitedDays }, "en");
    expect([state(2).tone, state(MESSAGE_LATE_DAYS).tone, state(null).tone]).toEqual(["waiting", "warning", "ok"]);
    const [late] = lateGroups(Array.from({ length: 7 }, (_, i) => ({ id: `m${i}`, name: "Ann Lee", topic: "services" as const, waitedDays: 9 - i })), "en");
    expect(late!.title).toBe("7 messages have waited 3 days or more");
    // What was dismissed is kept in the browser: ids, never a name.
    expect(late!.ids).toEqual(["m0", "m1", "m2", "m3", "m4", "m5", "m6"]);
    expect(late!.items).toHaveLength(5);
    expect(lateGroups([], "es")[0]!.ids).toEqual([]);
  });

  it("PLAT-03 D-131 Audit log: the period, the kind of action, the individual once picked and the person are all in the search bar", () => {
    const page = read("app/settings/audit-log/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).toContain('{ key: "view", label: w.action, icon: "status", start: "all"');
    expect(page).toContain('key: "client", label: w.individual');
    expect(page).toContain('{ key: "staff", label: w.person, icon: "staff"');
    // Only the individual's ID and initials: never a name in the address.
    expect(page).toContain("{ value: log.client.id, label: w.client(log.client.initials) }");
    // Words typed go in a request's body.
    expect(read("app/settings/audit-log/actions.ts")).toContain('"/settings/audit/search", { method: "POST"');
  });

  it("PTO-02 D-131 Time off: the page's parts are a menu in the bar, and Waiting, Approved and Declined filter the requests", () => {
    const page = read("app/time-off/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).toContain('{ value: "requests", label: w.tabRequests, count: waiting.counts.waiting }');
    expect(page).toContain('{ key: "status", label: w.status, icon: "status", start: "waiting"');
    // D-159: what waits is the alert, except on the list that shows it.
    expect(page).toContain('!(view === "requests" && status === "waiting")');
    // An address from before still opens the same list.
    expect(page).toContain('redirect(raw.view === "waiting" ? "/time-off?view=requests" : `/time-off?view=requests&status=${raw.view}`)');
  });

  it("VISIT-01 PAY-01 D-159 Visits list: the dates step by their own length, a whole month by months, and this week stays out of the address", () => {
    const w = staffWords("en").visits.list;
    const period = (from: string, to: string) => visitPeriod({ from, to }, "2026-12-26", w, "en", (d) => d);
    // 2026-12-26 is a Saturday: its week is Monday 21 to Sunday 27.
    expect(weekOf("2026-12-26")).toEqual({ from: "2026-12-21", to: "2026-12-27" });
    expect(weekOf("2026-12-27")).toEqual({ from: "2026-12-21", to: "2026-12-27" });
    const week = period("2026-12-21", "2026-12-27");
    expect(week.reset).toBeUndefined();
    expect(week.after).toEqual({ from: "2026-12-28", to: "2027-01-03" });
    expect(week.choices.find((c) => c.on)?.label).toBe(w.thisWeek);
    const month = period("2027-01-01", "2027-01-31");
    expect(month.after).toEqual({ from: "2027-02-01", to: "2027-02-28" });
    expect(month.before).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(month.reset).toEqual({ from: "", to: "" });
    // A pay period of 14 days steps by 14 days.
    expect(period("2026-12-01", "2026-12-14").after).toEqual({ from: "2026-12-15", to: "2026-12-28" });
  });

  it("BILL-07 D-131 Customers: Active and Inactive are the Status filter, kept in the address as before", () => {
    const page = read("app/billing/private-pay/customers/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).toContain('const inactive = view === "inactive";');
    expect(page).toMatch(/key: "view",\s+label: w\.status,\s+icon: "status",\s+start: "active"/);
    expect(page).toContain("<ListRows");
  });

  it("APPR-02 D-131 D-146 Service logs: everyone starts on All; status, service and consultant are filters, and a log opens on its own page", () => {
    const page = read("app/approvals/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).not.toContain("<ListAndPanel");
    const top = read("components/service-logs/usage.tsx");
    expect(top).toContain("<ServiceLogBar");
    expect(top).toContain("status={{ label: t.serviceLogs.statusHead, options: APPROVAL_VIEWS");
    expect(top).toContain("consultants={{");
    // VISIT-32: one place sets the filters, so the table has none of its own.
    expect(read("app/approvals/approvals-table.tsx")).not.toContain("IndexFilters");
  });

});
