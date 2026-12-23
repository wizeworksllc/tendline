import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CONTENT_AUDIENCES, CONTENT_FILTER_AUDIENCES } from "@tendline/contracts";
import { hoursWords, staffWords } from "@tendline/i18n";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(`${here}../${file}`, "utf8");

/** D-131, the index page standard: a list has filters, not tabs. Tabs stay only where they split a page into parts. */
describe("list pages follow the index page standard (D-131)", () => {
  it("CONTENT-01 CONTENT-02 D-131 News and library: the kind of item and who sees it are filters, not tabs and pills", () => {
    const page = read("app/library/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).not.toContain("FilterPills");
    expect(page).toContain("<LibraryToolbar");
    const filters = read("app/library/filters.tsx");
    expect(filters).toContain("<IndexFilters");
    expect(filters).toContain('{ key: "view", label: w.kindOfItem, place: "row", start: "all", options: kinds }');
    expect(filters).toContain('{ key: "audience", label: w.whoSees, place: "wide" as const, options: audiences }');
    // The search keeps its place at the row's end, with the filters on screen.
    expect(filters).toContain('<form role="search" action="/library"');
    // The audiences to filter by are a value list in contracts, not typed into the page.
    expect(page).toContain("CONTENT_FILTER_AUDIENCES.map(");
    expect(CONTENT_FILTER_AUDIENCES.every((a) => CONTENT_AUDIENCES.includes(a))).toBe(true);
  });

  it("CONTENT-10 D-131 Questions: Waiting, Answered and My questions are one filter that starts on Waiting", () => {
    const page = read("app/library/questions/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).toContain("<QuestionFilters");
    expect(read("app/library/questions/filters.tsx")).toContain('{ key: "view", label: w.shown, place: "row", start: "open", options: views }');
  });

  it("PLAT-03 D-131 Audit log: the kind of action is the first filter, the individual shows once picked, the person is in the panel", () => {
    const page = read("app/settings/audit-log/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).toContain("<AuditFilters");
    // The period and the search stay at the row's end.
    expect(page).toMatch(/<AuditFilters[\s\S]*<RangeSelect[\s\S]*<PickDatesDialog[\s\S]*<AuditSearch[\s\S]*<\/AuditFilters>/);
    const filters = read("app/settings/audit-log/filters.tsx");
    expect(filters).toContain('{ key: "view", label: w.action, place: "row", start: "all", options: actions }');
    expect(filters).toContain('key: "client", label: w.search.client, place: "row" as const');
    expect(filters).toContain('{ key: "staff", label: w.person, place: "panel"');
    // Only the individual's ID and initials: never a name in the address.
    expect(filters).toContain("{ value: client.id, label: w.client(client.initials) }");
  });

  it("PTO-02 D-131 Time off: the tabs are the page's parts, and Waiting, Approved and Declined filter the requests", () => {
    const page = read("app/time-off/page.tsx");
    expect(page).toContain('{ label: w.tabRequests, href: href("requests"), count: review.counts.waiting, current: view === "requests" }');
    expect(page).not.toContain("TIME_OFF_REVIEW_VIEWS.map((v) => ({ label:");
    expect(page).toContain("<TimeOffFilters");
    // An address from before still opens the same list.
    expect(page).toContain('redirect(raw.view === "waiting" ? "/time-off?view=requests" : `/time-off?view=requests&status=${raw.view}`)');
    expect(read("app/time-off/filters.tsx")).toContain('{ key: "status", label: w.status, place: "row", start: "waiting", options: statuses }');
  });

  it("VISIT-01 D-131 Visits list: the status and the consultant are filters; the period and the view switch keep the visits bar", () => {
    const page = read("app/visits/list/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).toContain('<LayoutSwitch current="list"');
    expect(page).toContain("<VisitListFilters");
    expect(read("app/visits/list/range-toolbar.tsx")).not.toContain("NativeSelect");
    const filters = read("app/visits/list/filters.tsx");
    expect(filters).toContain('{ key: "view", label: w.shown, place: "row", start: "all", options: statuses }');
    expect(filters).toContain('key: "staff", label: w.consultant, place: "row"');
  });

  it("BILL-07 D-131 Customers: Active and Inactive are the Status filter, kept in the address as before", () => {
    const page = read("app/billing/private-pay/customers/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).toContain("<CustomerFilters");
    expect(page).toContain('const inactive = view === "inactive";');
    const table = read("app/billing/private-pay/customers-table.tsx");
    expect(table).toContain('{ key: "view", label: w.views, place: "row", start: "active", options: statuses }');
    expect(table).toContain("<SearchInput aria-label={w.search}");
  });

  it("APPR-02 D-131 D-144 Approvals: the status starts on Needs review, the consultant is in Filters, a change closes the chosen visit, and the panel stays", () => {
    const page = read("app/approvals/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).toContain("<ListAndPanel");
    expect(page).toContain("<ApprovalFilters statuses={APPROVAL_VIEWS.map(");
    const table = read("app/approvals/approvals-table.tsx");
    expect(table).toContain('{ key: "view", label: t.status, place: "row", start: "review", resets: ["visit"], options: statuses }');
    expect(table).toContain('key: "staff", label: t.consultant, place: "panel", resets: ["visit"]');
    // D-144: the list card is narrow beside the visit, so the search fills its own line, as on Tasks.
    expect(table).toMatch(/title={t.filtersTitle}\s+fill/);
  });

  it("CONTENT-01 PLAT-03 PTO-02 VISIT-01 BILL-07 APPR-02 D-131 names each Filters panel in English and Spanish", () => {
    const en = staffWords("en");
    const es = staffWords("es");
    const titles = (w: typeof en, h: ReturnType<typeof hoursWords>) => [
      w.office.library.filtersTitle,
      w.work.questions.filtersTitle,
      w.settings.audit.filtersTitle,
      w.visits.list.filtersTitle,
      w.office.customers.filtersTitle,
      w.visits.approvals.filtersTitle,
      h.off.filtersTitle,
    ];
    const [english, spanish] = [titles(en, hoursWords("en")), titles(es, hoursWords("es"))];
    expect(english.every((x) => x.startsWith("Filter "))).toBe(true);
    expect(spanish.every((x) => x.startsWith("Filtrar "))).toBe(true);
    expect(hoursWords("es").off.tabRequests).toBe("Solicitudes");
    expect([en.settings.audit.allClients, es.settings.audit.allClients]).toEqual(["Every individual", "Todas las personas"]);
  });
});
