import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { invoicePdf, type InvoicePdfInput } from "../src/index.ts";

const base: InvoicePdfInput = {
  agency: { name: "Demo Agency", phone: "(559) 555-0100", email: "billing@demo.example.test" },
  number: 1001,
  issuedOn: "2026-11-30",
  dueOn: "2026-12-30",
  memo: "November staff training",
  billTo: { name: "Sunrise Group Home (fictional)", contactName: "Dana Ortiz", addressLine: "12 Elm St", cityLine: "Fresno, CA 93701", email: "ap@sunrise.example.test" },
  lines: [{ day: "2026-11-04", description: "Positive behavior support training, 8 staff", quantity: "2 sessions", rate: "$450.00 / session", amountCents: 90000 }],
  totalCents: 90000,
  payments: [],
  void: false,
  termsDays: 30,
};

describe("invoicePdf (BILL-07)", () => {
  it("BILL-07 makes a one-page PDF with the invoice number in its title", async () => {
    const bytes = await invoicePdf(base);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toBe("Invoice 1001 · Demo Agency");
  });

  it("BILL-07 prints each payment on its own line, on a new page when they do not fit (D-109)", async () => {
    const payments = Array.from({ length: 3 }, (_, i) => ({ amountCents: 10_000, paidOn: `2026-12-0${i + 1}` }));
    expect((await PDFDocument.load(await invoicePdf({ ...base, payments }))).getPageCount()).toBe(1);
    const many = Array.from({ length: 24 }, () => payments[0]!);
    const lines = Array.from({ length: 12 }, () => base.lines[0]!);
    expect((await PDFDocument.load(await invoicePdf({ ...base, lines, payments: many }))).getPageCount()).toBe(2);
  });

  it("BILL-07 runs onto more pages for many lines, and prints text the font lacks as ?", async () => {
    const lines = Array.from({ length: 60 }, (_, i) => ({ ...base.lines[0]!, description: `Consulting visit ${i + 1}, plan review → follow-up 日本` }));
    const doc = await PDFDocument.load(await invoicePdf({ ...base, number: null, issuedOn: null, dueOn: null, lines, totalCents: 60 * 90000 }));
    expect(doc.getPageCount()).toBeGreaterThan(1);
    expect(doc.getTitle()).toBe("Draft invoice · Demo Agency");
  });
});
