import { describe, expect, it } from "vitest";
import { columnName, crc32, worksheetPdf, xlsx } from "../src/index.ts";
import { PDFDocument } from "pdf-lib";

describe("xlsx (BILL-08)", () => {
  it("BILL-08 names columns past Z and checks bytes with the standard CRC-32", () => {
    expect([0, 25, 26, 51, 52].map(columnName)).toEqual(["A", "Z", "AA", "AZ", "BA"]);
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("BILL-08 writes one sheet as a ZIP with escaped text, money in dollars and the same bytes every time", () => {
    const sheet = { name: "ACRC 2026-11", title: ["Demo Agency: billing worksheet"], header: ["Client", "Units", "Amount"], rows: [["Ruiz & <Sons>", 4, { cents: 12345 }]], footer: ["Total", 4, { cents: 12345 }] };
    const a = xlsx(sheet);
    expect(String.fromCharCode(a[0]!, a[1]!)).toBe("PK");
    const text = new TextDecoder().decode(a);
    expect(text).toContain("Ruiz &amp; &lt;Sons&gt;");
    expect(text).toContain("<v>123.45</v>");
    expect(text).toContain('state="frozen"');
    expect(xlsx(sheet)).toEqual(a);
  });
});

describe("worksheetPdf (BILL-08)", () => {
  it("BILL-08 lays the worksheet out landscape and runs onto more pages for many lines", async () => {
    const line = { client: "Kang, Deja", uci: "8507466", authorization: "1301766", serviceCode: "047-1", vendorNumber: "PV1234", days: "3 (1.5), 5 (2), 12 (1.5)", units: "5", rate: "$58.20", amountCents: 29100 };
    const bytes = await worksheetPdf({ agency: "Demo Agency", center: "Central Valley RC", month: "November 2026", status: "Ready to enter in eBilling", printedOn: "Dec 10, 2026", lines: Array.from({ length: 80 }, () => line), totals: { lines: 80, units: "400", amountCents: 80 * 29100 } });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThan(1);
    const { width, height } = doc.getPage(0).getSize();
    expect(width).toBeGreaterThan(height);
    expect(doc.getTitle()).toBe("Billing worksheet · Central Valley RC · November 2026");
  });
});
