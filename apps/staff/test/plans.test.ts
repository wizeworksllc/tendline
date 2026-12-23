import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { PlanSummary } from "@tendline/contracts";
import { staffWords, terms } from "@tendline/i18n";
import { planState, planWhen } from "../lib/plans";

const TODAY = "2026-12-14";
const base: PlanSummary = {
  id: "p1",
  type: "fbs",
  title: "FBS plan",
  version: 2,
  status: "draft",
  client: { id: "c1", firstName: "Kai", lastName: "Villanueva", uci: null },
  bcba: null,
  signatures: { signed: 0, total: 2 },
  updatedAt: { day: "2026-12-11", time: "10:00" },
  sentOn: null,
  finalOn: null,
  reviewDue: null,
  reviewWaiting: null,
  sentBack: null,
  changeRequest: null,
};
// A count ("2 to sign") is not a word: D-62 limits the words around it.
const words = (s: string) => s.trim().split(/\s+/).filter((w) => !/^\d+$/.test(w)).length;
const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

describe("Plans list (CLIENT-02)", () => {
  it("CLIENT-02 D-62 every plan status badge is one or two words, in English and Spanish", () => {
    const cases: PlanSummary[] = [
      base,
      { ...base, reviewWaiting: { forMe: true, reviewer: "Priya Natarajan", from: "Lena Ochoa", askedOn: "2026-12-10" } },
      { ...base, reviewWaiting: { forMe: false, reviewer: "Priya Natarajan", from: "Lena Ochoa", askedOn: "2026-12-10" } },
      { ...base, status: "signing", signatures: { signed: 1, total: 3 } },
      { ...base, status: "signing", changeRequest: { from: "Daniel Villanueva", role: "guardian", askedOn: "2026-12-12" } },
      { ...base, status: "final", finalOn: "2026-04-29", reviewDue: "2027-06-01" },
      { ...base, status: "final", finalOn: "2026-04-29", reviewDue: "2027-01-04" },
      { ...base, status: "final", finalOn: "2025-04-29", reviewDue: "2026-12-01" },
      { ...base, status: "superseded" },
    ];
    for (const lang of ["en", "es"] as const) {
      for (const p of cases) expect(words(planState(p, TODAY, lang).text), planState(p, TODAY, lang).text).toBeLessThanOrEqual(2);
    }
  });

  it("CLIENT-02 the reviewer's name and the review date move to the last-change column", () => {
    const withReviewer = { ...base, reviewWaiting: { forMe: false, reviewer: "Priya Natarajan", from: "Lena Ochoa", askedOn: "2026-12-10" } };
    expect(planState(withReviewer, TODAY, "en").text).toBe("In review");
    expect(planWhen(withReviewer, TODAY, "en")).toBe("With Priya Natarajan since Dec 10");
    const due = { ...base, status: "final" as const, finalOn: "2026-04-29", reviewDue: "2027-01-04" };
    expect(planState(due, TODAY, "en")).toEqual({ text: "Review due", tone: "warning" });
    expect(planWhen(due, TODAY, "en")).toBe("Review by Jan 4, 2027");
  });

  it("CLIENT-02 says the counts on one short line, like Approvals", () => {
    const en = staffWords("en").clients.plans;
    expect([en.action(31), en.due(8)].join(" · ")).toBe("31 need action · 8 due for review in 30 days");
    expect(en.action(1)).toBe("1 needs action");
    expect(staffWords("es").clients.plans.due(8)).toBe("8 para revisar en 30 días");
  });

  it("CLIENT-02 D-131 follows the index page standard: Status, type and BCBA as filters, not tabs or a side list", () => {
    const page = read("../app/plans/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).not.toContain("<aside");
    // The plans coming due are the one Needs a look line, opening that status.
    expect(page).toContain('<ActList title={w.needsLook} lines={coming} />');
    expect(page).toContain('href: href({ view: "due", type: undefined })');
    const table = read("../app/plans/plans-table.tsx");
    expect(table).toContain("<IndexFilters");
    // Status first, starting on Need action; the type beside it on a wide screen; the BCBA in the panel.
    expect(table).toContain('{ key: "view", label: w.statusTabs, place: "row", start: "action", options: statuses }');
    expect(table).toContain('{ key: "type", label: w.types, place: "wide", options: types }');
    expect(table).toContain('place: "panel" as const');
    // The search words stay in the browser.
    expect(table).toContain("<SearchInput");
    expect(table).not.toContain("router.replace");
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang);
      expect(w.shared.index.withCount(terms(lang).planTypePlural.crisis, 4)).toMatch(/\(4\)$/);
      expect(w.clients.plans.filtersTitle.length).toBeGreaterThan(0);
    }
  });

  it("CLIENT-01 D-64 names clients in full and keeps one link per row", () => {
    const src = read("../app/plans/plans-table.tsx");
    expect(src).toContain("listName(p.client)");
    expect(src).not.toMatch(/<th[^>]*>\{clientInitials/);
    // One Link to the plan in a row: no second "Continue" link to the same place.
    const rowBody = src.slice(src.indexOf("<tbody>"), src.indexOf("</tbody>"));
    expect(rowBody.match(/<Link\b/g)?.length).toBe(1);
    expect(src).toContain('size="sm"');
  });
});
