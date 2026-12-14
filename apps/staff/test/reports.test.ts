import { describe, expect, it } from "vitest";
import { staffFormat, staffWords, terms } from "@tendline/i18n";
import { REPORTS } from "@tendline/contracts";
import { foldEmptyMonths, monthRange } from "../lib/reports";

const row = (month: string, received: number) => ({ month, received });

describe("Reports (DASH-01, REF-05)", () => {
  it("REF-05 folds a run of months without referrals into one row, oldest to newest", () => {
    const months = [row("2026-12", 0), row("2026-11", 3), row("2026-10", 0), row("2026-09", 0), row("2026-08", 0), row("2026-07", 0), row("2026-06", 2)];
    const runs = foldEmptyMonths(months, (m) => m.received === 0, ["2026-12", null]);
    expect(runs).toEqual([
      // The month under way stays on its own, even with nothing in it yet.
      { kind: "month", row: row("2026-12", 0) },
      { kind: "month", row: row("2026-11", 3) },
      { kind: "empty", from: "2026-07", to: "2026-10" },
      { kind: "month", row: row("2026-06", 2) },
    ]);
  });

  it("REF-05 keeps the month open below the table, even when it is empty", () => {
    const runs = foldEmptyMonths([row("2026-10", 0), row("2026-09", 0)], (m) => m.received === 0, ["2026-09"]);
    expect(runs).toEqual([{ kind: "empty", from: "2026-10", to: "2026-10" }, { kind: "month", row: row("2026-09", 0) }]);
  });

  it("REF-05 says a run of months short, in both languages", () => {
    expect(monthRange("2026-07", "2026-10", "en")).toBe("Jul–Oct 2026");
    expect(monthRange("2025-11", "2026-02", "en")).toBe("Nov 2025 – Feb 2026");
    expect(monthRange("2026-10", "2026-10", "en")).toBe("Oct 2026");
    expect(staffWords("en").office.reports.referrals.noneIn(monthRange("2026-07", "2026-10", "en"))).toBe("No referrals in Jul–Oct 2026");
    expect(staffFormat("es").monthYear("2026-12")).toBe("dic 2026");
  });

  it("LMS-02 says who a course went to without repeating it", () => {
    const w = staffWords("en").office.reports.training;
    expect(w.givenToCount(2, 2)).toBe("2 staff");
    expect(w.givenToCount(2, 0)).toBe("2 people");
    expect(w.givenToCount(1, 0)).toBe("1 person");
    expect(w.givenToCount(3, 1)).toBe("3 people · 1 staff");
  });

  it("DASH-01 every report has a tab name of one or two words", () => {
    for (const lang of ["en", "es"] as const) {
      for (const r of REPORTS) expect(terms(lang).reportShort[r].split(/\s+/).length).toBeLessThanOrEqual(2);
    }
  });
});
