// BILL-08: a Regional Center's billing worksheet for a month as a PDF, US
// Letter landscape, to keep or to read from while entering it in eBilling.
// It names clients: the staff app sends it as a private download only.
import { PDFDocument, StandardFonts, type PDFPage } from "pdf-lib";
import { INK, MUTED, RULE, right, text, wrap, type Fonts } from "./pdf-text.ts";
import { accentOf, drawArt, embedArt, type AgencyArt } from "./agency-art.ts";

export interface WorksheetPdfLine {
  /** "Kang, Deja". */
  client: string;
  uci: string;
  authorization: string;
  /** "047-1", the service code and sub-code. */
  serviceCode: string;
  vendorNumber: string;
  /** "3 (1.5), 5 (2), 12 (1.5)": each day of the month and its units. */
  days: string;
  units: string;
  rate: string;
  amountCents: number;
}

export interface WorksheetPdfInput {
  agency: string;
  /** WEB-08: the agency's logo, icon and wordmark, printed at the top in place of its name. */
  art?: AgencyArt | undefined;
  center: string;
  /** "December 2026". */
  month: string;
  /** "Not entered in eBilling yet", "Entered Dec 5, 2026". */
  status: string;
  /** "Dec 10, 2026". */
  printedOn: string;
  lines: WorksheetPdfLine[];
  totals: { lines: number; units: string; amountCents: number };
}

const PAGE = { width: 792, height: 612 } as const;
const MARGIN = 40;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dollars = (cents: number) => money.format(cents / 100);

/** Left edges, and right edges for the numbers. */
const COLS = {
  client: MARGIN,
  uci: MARGIN + 140,
  authorization: MARGIN + 212,
  service: MARGIN + 304,
  vendor: MARGIN + 360,
  days: MARGIN + 428,
  unitsRight: MARGIN + 600,
  rateRight: MARGIN + 652,
  amountRight: PAGE.width - MARGIN,
} as const;
const CLIENT_WIDTH = COLS.uci - COLS.client - 8;
const DAYS_WIDTH = COLS.unitsRight - 44 - COLS.days;

function head(page: PDFPage, f: Fonts, y: number): number {
  const size = 8.5;
  text(page, "Client", COLS.client, y, f.bold, size, MUTED);
  text(page, "UCI", COLS.uci, y, f.bold, size, MUTED);
  text(page, "Authorization", COLS.authorization, y, f.bold, size, MUTED);
  text(page, "Service", COLS.service, y, f.bold, size, MUTED);
  text(page, "Vendor", COLS.vendor, y, f.bold, size, MUTED);
  text(page, "Days (units)", COLS.days, y, f.bold, size, MUTED);
  right(page, "Units", COLS.unitsRight, y, f.bold, size, MUTED);
  right(page, "Rate", COLS.rateRight, y, f.bold, size, MUTED);
  right(page, "Amount", COLS.amountRight, y, f.bold, size, MUTED);
  page.drawLine({ start: { x: MARGIN, y: y - 6 }, end: { x: PAGE.width - MARGIN, y: y - 6 }, thickness: 0.75, color: RULE });
  return y - 20;
}

/** The worksheet as PDF bytes. */
export async function worksheetPdf(w: WorksheetPdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const title = `${w.center} · ${w.month}`;
  doc.setTitle(`Billing worksheet · ${title}`);
  doc.setAuthor(w.agency);
  doc.setCreator("Tendline");
  const f: Fonts = { regular: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };

  let page = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - MARGIN;
  const art = await embedArt(doc, w.art);
  if (art) drawArt(page, art, w.agency, f, { x: MARGIN, top: y + 8 });
  else text(page, w.agency, MARGIN, y - 4, f.bold, 13);
  right(page, "Billing worksheet", PAGE.width - MARGIN, y - 4, f.bold, 17, accentOf(w.art));
  // The logo stands taller than the name, so the month starts lower.
  y -= art ? 44 : 24;
  text(page, title, MARGIN, y, f.bold, 11);
  right(page, w.status, PAGE.width - MARGIN, y, f.regular, 9.5, MUTED);
  y -= 30;
  y = head(page, f, y);

  const size = 9;
  const lead = 12;
  for (const l of w.lines) {
    const client = wrap(f.regular, size, l.client, CLIENT_WIDTH);
    const days = wrap(f.regular, size, l.days, DAYS_WIDTH);
    const rows = Math.max(client.length, days.length);
    const height = (rows - 1) * lead + 17;
    if (y - height < MARGIN + 40) {
      page = doc.addPage([PAGE.width, PAGE.height]);
      y = head(page, f, PAGE.height - MARGIN);
    }
    client.forEach((c, i) => text(page, c, COLS.client, y - i * lead, i === 0 ? f.bold : f.regular, size));
    text(page, l.uci, COLS.uci, y, f.regular, size);
    text(page, l.authorization, COLS.authorization, y, f.regular, size);
    text(page, l.serviceCode, COLS.service, y, f.regular, size);
    text(page, l.vendorNumber, COLS.vendor, y, f.regular, size);
    days.forEach((d, i) => text(page, d, COLS.days, y - i * lead, f.regular, size));
    right(page, l.units, COLS.unitsRight, y, f.regular, size);
    right(page, l.rate, COLS.rateRight, y, f.regular, size);
    right(page, dollars(l.amountCents), COLS.amountRight, y, f.regular, size);
    const rule = y - (rows - 1) * lead - 6;
    page.drawLine({ start: { x: MARGIN, y: rule }, end: { x: PAGE.width - MARGIN, y: rule }, thickness: 0.5, color: RULE });
    y -= height;
  }

  if (y < MARGIN + 50) {
    page = doc.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - MARGIN;
  }
  y -= 4;
  text(page, `Total · ${w.totals.lines} ${w.totals.lines === 1 ? "line" : "lines"}`, COLS.client, y, f.bold, 10.5);
  right(page, w.totals.units, COLS.unitsRight, y, f.bold, 10.5);
  right(page, dollars(w.totals.amountCents), COLS.amountRight, y, f.bold, 10.5, INK);
  if (!w.lines.length) text(page, "No billable visits for this month.", MARGIN, y - 24, f.regular, 10, MUTED);

  const pages = doc.getPages();
  pages.forEach((p, i) => {
    text(p, `Printed ${w.printedOn} · Contains client information: keep it private and shred printed copies.`, MARGIN, MARGIN - 22, f.regular, 8, MUTED);
    right(p, `Page ${i + 1} of ${pages.length}`, PAGE.width - MARGIN, MARGIN - 22, f.regular, 8, MUTED);
  });
  return doc.save();
}
