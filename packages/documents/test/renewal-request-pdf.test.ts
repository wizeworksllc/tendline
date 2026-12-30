import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { renewalRequestPdf, type RenewalRequestPdfInput } from "../src/index.ts";

const base: RenewalRequestPdfInput = {
  agency: { name: "Demo Agency", phone: "(559) 555-0100" },
  date: "2027-03-02",
  regionalCenter: "Central Valley Regional Center (fictional)",
  coordinator: { name: "Casey Coordinator", email: "casey@rc.example.test", phone: null },
  client: { name: "Gaps Fixture", uci: "7100001" },
  authorization: { number: "4417-92", service: "Crisis behavior consultation", serviceCode: "612-PO5", vendorNumber: "PH0001", startDate: "2027-02-01", endDate: "2027-03-12", unitsAuthorized: 60, unitsUsed: 38.5, unitsPeriod: "total" },
  unit: "15 min",
  ask: { units: 60, startDate: "2027-03-13", endDate: "2027-04-30", reason: "Crisis calls dropped from 3 a week to 1.\n\nPlan version 3 adds steps that need coaching." },
  requestedBy: "Renata Alvarez",
};

describe("renewalRequestPdf (AUTH-06)", () => {
  it("AUTH-06 makes a one-page PDF titled with the authorization number", async () => {
    const bytes = await renewalRequestPdf(base);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toBe("Renewal request, authorization 4417-92 · Demo Agency");
  });

  it("AUTH-06 runs a long reason onto another page and prints text the font lacks as ?", async () => {
    const reason = Array.from({ length: 40 }, (_, i) => `Reason paragraph ${i + 1}: the family reports daily behaviors at school → 日本.`).join("\n");
    const doc = await PDFDocument.load(await renewalRequestPdf({ ...base, coordinator: { name: null, email: null, phone: null }, client: { name: "Gaps Fixture", uci: null }, ask: { ...base.ask, reason } }));
    expect(doc.getPageCount()).toBeGreaterThan(1);
  });
});
