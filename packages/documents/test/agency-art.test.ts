// TEN-03, WEB-08: every PDF the agency prints or sends carries its own logo
// at the top when it has uploaded one, and its name in text when it has not.
import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { PDFDict, PDFDocument, PDFName, rgb } from "pdf-lib";
import { certificateWords, LOCALES, planPdfWords } from "@tendline/i18n";
import { accentOf, stripeOf } from "../src/agency-art.ts";
import { ACCENT, INK } from "../src/pdf-text.ts";
import { certificatePdf, crc32, themePrimary, invoicePdf, monthlyReportPdf, planPdf, renewalRequestPdf, worksheetPdf, type AgencyArt } from "../src/index.ts";

/** A plain PNG of one colour, as the API's PNG copy of a brand image is. */
function png(width: number, height: number): Uint8Array {
  const chunk = (type: string, data: Uint8Array) => {
    const body = new Uint8Array([...new TextEncoder().encode(type), ...data]);
    const out = new Uint8Array(12 + data.length);
    const v = new DataView(out.buffer);
    v.setUint32(0, data.length);
    out.set(body, 4);
    v.setUint32(8 + data.length, crc32(body));
    return out;
  };
  const head = new Uint8Array(13);
  new DataView(head.buffer).setUint32(0, width);
  new DataView(head.buffer).setUint32(4, height);
  head.set([8, 2, 0, 0, 0], 8);
  const rows = new Uint8Array(height * (1 + width * 3));
  for (let y = 0; y < height; y++) rows.fill(40, y * (1 + width * 3) + 1, (y + 1) * (1 + width * 3));
  return new Uint8Array([
    ...[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    ...chunk("IHDR", head),
    ...chunk("IDAT", new Uint8Array(deflateSync(rows))),
    ...chunk("IEND", new Uint8Array()),
  ]);
}

/** The pictures drawn on the first page. */
async function pictures(bytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(bytes);
  const xobjects = doc.getPage(0).node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict);
  return xobjects ? xobjects.keys().length : 0;
}

const LOGO: AgencyArt = { logo: png(400, 100) };
const ICON_AND_WORDMARK: AgencyArt = { icon: png(64, 64), wordmark: png(300, 60) };

const PDFS: Record<string, (art: AgencyArt | undefined) => Promise<Uint8Array>> = {
  invoice: (art) =>
    invoicePdf({
      agency: { name: "Demo Agency", phone: "(559) 555-0100", email: "billing@demo.example.test" },
      art,
      number: 1001,
      issuedOn: "2026-11-30",
      dueOn: "2026-12-30",
      memo: null,
      billTo: { name: "Sunrise Group Home (fictional)", contactName: null, addressLine: null, cityLine: null, email: null },
      lines: [{ day: "2026-11-04", description: "Staff training", quantity: "2 sessions", rate: "$450.00 / session", amountCents: 90000 }],
      totalCents: 90000,
      paidCents: null,
      paidOn: null,
      void: false,
      termsDays: 30,
    }),
  worksheet: (art) =>
    worksheetPdf({ agency: "Demo Agency", art, center: "Central Valley RC", month: "November 2026", status: "Ready", printedOn: "Dec 10, 2026", lines: [], totals: { lines: 0, units: "0", amountCents: 0 } }),
  plan: (art) =>
    planPdf({
      agency: "Demo Agency",
      art,
      title: "Crisis plan",
      kind: "Crisis plan",
      version: 1,
      status: "Final",
      draft: false,
      client: "Gaps Fixture",
      regionalCenter: null,
      dates: [["Started", "Dec 1, 2026"]],
      sections: [{ title: "Background", body: { text: "Made-up background." } }],
      signers: [],
      printedOn: "Dec 11, 2026",
      words: planPdfWords("en"),
    }),
  renewal: (art) =>
    renewalRequestPdf({
      agency: { name: "Demo Agency", phone: null },
      art,
      date: "2027-03-02",
      regionalCenter: "Central Valley Regional Center (fictional)",
      coordinator: { name: null, email: null, phone: null },
      client: { name: "Gaps Fixture", uci: null },
      authorization: { number: "4417-92", service: "Crisis consultation", serviceCode: "612-PO5", vendorNumber: "PH0001", startDate: "2027-02-01", endDate: "2027-03-12", unitsAuthorized: 60, unitsUsed: 38.5 },
      unit: "15 min",
      ask: { units: 60, startDate: "2027-03-13", endDate: "2027-04-30", reason: "Made-up reason." },
      requestedBy: "Renata Alvarez",
    }),
  monthly: (art) => monthlyReportPdf({ agency: "Demo Agency", art, month: "November 2026", status: "Whole month", printedOn: "Dec 10", tiles: [], sections: [] }),
  certificate: (art) =>
    certificatePdf({
      agency: "Demo Agency",
      art,
      person: "Rosa Sample",
      course: "Parent training",
      lessons: 4,
      completedOn: "2026-12-10",
      code: "264D395A",
      locale: LOCALES.en,
      words: certificateWords("en"),
    }),
};

describe("the agency's logo on its PDFs (TEN-03, WEB-08)", () => {
  for (const [name, make] of Object.entries(PDFS)) {
    it(`TEN-03 WEB-08 the ${name} PDF prints the agency's logo, or its icon and wordmark, and only its name without them`, async () => {
      expect(await pictures(await make(LOGO))).toBe(1);
      expect(await pictures(await make(ICON_AND_WORDMARK))).toBe(2);
      expect(await pictures(await make({ icon: png(64, 64) }))).toBe(1);
      expect(await pictures(await make(undefined))).toBe(0);
      expect(await pictures(await make({}))).toBe(0);
    });
  }
});

describe("the agency's colour on its PDFs (TEN-03)", () => {
  it("TEN-03 a PDF's title takes the agency's primary colour when it reads on white, near-black when too light, and Tendline's blue when unset", () => {
    expect(accentOf({ primary: "#0F766E" })).toEqual(rgb(15 / 255, 118 / 255, 110 / 255));
    expect(accentOf({ primary: "#036" })).toEqual(rgb(0, 0x33 / 255, 0x66 / 255));
    // A pale yellow is 1.1:1 on white: unreadable as a title.
    expect(accentOf({ primary: "#FFF59D" })).toEqual(INK);
    expect(accentOf({ primary: "not a colour" })).toEqual(ACCENT);
    expect(accentOf({})).toEqual(ACCENT);
    expect(accentOf(undefined)).toEqual(ACCENT);
  });

  it("TEN-03 the certificate's stripe has no words on it, so it takes the agency's colour even when light", () => {
    expect(stripeOf({ primary: "#FFF59D" })).toEqual(rgb(1, 0xf5 / 255, 0x9d / 255));
    expect(stripeOf({})).toEqual(ACCENT);
  });

  it("TEN-03 the primary colour is read from the stored theme's tokens, and only when it is a hex colour", () => {
    expect(themePrimary({ tokens: { "--color-primary": " #0F766E " } })).toBe("#0F766E");
    expect(themePrimary({ tokens: { "--color-primary": "oklch(50% 0.1 200)" } })).toBeUndefined();
    expect(themePrimary({ tokens: {} })).toBeUndefined();
    expect(themePrimary({})).toBeUndefined();
    expect(themePrimary(undefined)).toBeUndefined();
  });

  it("TEN-03 every PDF still renders with a colour and no images", async () => {
    for (const make of Object.values(PDFS)) expect(await pictures(await make({ primary: "#0F766E" }))).toBe(0);
  });
});
