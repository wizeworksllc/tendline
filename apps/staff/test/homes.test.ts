import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { homeParts, staffWords } from "@tendline/i18n";
import { todoAll } from "../lib/home";

const read = (path: string) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

/** D-132: every office home, and whether it has panels besides To do (Reports has graph panels of its own). */
const HOMES: { path: string; panels: boolean }[] = [
  // D-173: Today is a page of numbers, with its own order below.
  { path: "app/billing/page.tsx", panels: true },
  { path: "app/billing/payroll/page.tsx", panels: true },
  { path: "app/billing/private-pay/page.tsx", panels: true },
  { path: "app/reports/page.tsx", panels: false },
];

describe("office homes follow the home page standard (D-132)", () => {
  it.each(HOMES)("DASH-01 BILL-05 PAY-01 $path has To do first, from the shared parts, and no Needs a look box", ({ path, panels }) => {
    const page = read(path);
    expect(page).toContain("<HomeTodo");
    expect(page).not.toMatch(/<ActList\b/);
    if (panels) expect(page).toContain("<HomePanels");
    // To do comes before the numbers and the panels.
    const todo = page.indexOf("<HomeTodo");
    for (const later of ["<StatStrip", "<ListTiles", "<HomePanels"]) {
      if (page.includes(later)) expect(page.indexOf(later)).toBeGreaterThan(todo);
    }
  });

  it("DASH-01 D-173 Today shows its numbers with To do in them, then the panels no card covers", () => {
    const page = read("app/today/page.tsx");
    const order = ["<BoardRangeSwitch", "<TodayNumbers", "<BoardPanels"].map((x) => page.indexOf(x));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const cards = read("app/today/board.tsx");
    for (const part of ["<BoardHero", "<BoardTodo", "<MonthCard", "<BusyCard"]) expect(cards).toContain(part);
    // A role with no dashboards keeps the home page standard.
    expect(page).toContain("<HomeTodo");
    for (const panel of ["TodayVisits", "ReferralsOnClock", "WaitingReview", "AuthEnding"]) expect(page).toMatch(new RegExp(`!board && [^\\n]*(\\n\\s*<Suspense[^\\n]*\\n\\s*)?[^\\n]*<${panel}\\b`));
  });

  it("DASH-01 a home's parts come from the app's one wrapper of @tendline/ui/home-parts", () => {
    for (const { path } of HOMES) expect(read(path)).toMatch(/from "@\/components\/home-parts"/);
    expect(read("components/home-parts.tsx")).toContain('from "@tendline/ui/home-parts"');
  });

  it("DASH-01 D-63 Today keeps no layout of its own: no even rows, no phone summary card, no Stats of its own", () => {
    const page = read("app/today/page.tsx");
    expect(page).not.toMatch(/panelRows|<Stats\b|@lg:hidden|<Collapse\b/);
    expect(read("app/today/panels.tsx")).not.toMatch(/function Panel\b|PanelHead/);
  });

  it("DASH-01 each of Today's own-data panels loads on its own Suspense", () => {
    const page = read("app/today/page.tsx");
    for (const panel of ["FromOffice", "TeamHours", "TeamSupervision", "NotesOverdue", "MyReportsDuePanel", "ReferralsOnClock"]) {
      expect(page).toMatch(new RegExp(`<Suspense fallback=\\{loading\\}>\\s*<${panel}\\b`));
    }
  });

  it("DASH-01 the on-call name in the strip wraps to two lines and is never cut", () => {
    const parts = read("../../packages/ui/src/components/home-parts/home-parts.tsx");
    const number = parts.slice(parts.indexOf("export function HomeNumber"));
    expect(number).toContain("line-clamp-2");
    expect(read("app/today/page.tsx")).toContain('wrap={x.key === "on_call"}');
  });

  it("DASH-01 See all on To do opens the same home with every job, keeping its other choices", () => {
    expect(todoAll("/today")).toBe("/today?todo=all");
    expect(todoAll("/billing", { to: "2026-10", held: undefined })).toBe("/billing?to=2026-10&todo=all");
  });

  it("DASH-01 the home words are the shared ones, in English and Spanish", () => {
    expect(staffWords("en").shared.home).toBe(homeParts.en);
    expect(staffWords("es").shared.home).toBe(homeParts.es);
  });
});
