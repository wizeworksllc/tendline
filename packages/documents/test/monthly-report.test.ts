import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { monthlyReportPdf, type MonthlyReportSection } from "../src/index.ts";

const section = (title: string, rows: number): MonthlyReportSection => ({
  title,
  note: "What the numbers cover.",
  columns: [{ label: "Region" }, { label: "Hours", width: 70, numeric: true }],
  rows: Array.from({ length: rows }, (_, i) => [`Region ${i + 1}`, `${i} h`]),
  total: ["All", "99 h"],
  empty: "Nothing this month.",
});

describe("monthly report PDF (DASH-05)", () => {
  it("DASH-05 lays out tiles and sections over as many Letter pages as they need, titled by month", async () => {
    const bytes = await monthlyReportPdf({
      agency: "Demo Agency",
      month: "November 2026",
      status: "Whole month",
      printedOn: "Dec 10",
      tiles: [
        { label: "Hours delivered", value: "424.9 h", note: "111% of target" },
        { label: "Visits", value: "304" },
      ],
      sections: [section("Hours against target", 30), section("Referrals", 0), section("Crisis calls", 25)],
    });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getTitle()).toBe("Monthly report · November 2026");
    expect(doc.getPageCount()).toBeGreaterThan(1);
    const [width, height] = [doc.getPage(0).getWidth(), doc.getPage(0).getHeight()];
    expect([width, height]).toEqual([612, 792]);
  });
});
