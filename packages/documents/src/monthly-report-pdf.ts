// DASH-05: the owner's monthly report as a PDF, US Letter portrait. Headline
// numbers across the top, then one table a section. The staff app fills it from
// the reports the person can already see; this file only lays it out. It holds
// counts and totals, never a client's name.
import { PDFDocument, StandardFonts, type PDFPage } from "pdf-lib";
import { INK, MUTED, RULE, right, text, wrap, type Fonts } from "./pdf-text.ts";
import { accentOf, drawArt, embedArt, type AgencyArt } from "./agency-art.ts";

export interface MonthlyReportTile {
  label: string;
  value: string;
  /** A short line under the value: "92% of target so far". */
  note?: string;
}

export interface MonthlyReportColumn {
  label: string;
  /** Points. The first column takes what the others leave. */
  width?: number;
  /** Numbers line up on the right. */
  numeric?: boolean;
}

export interface MonthlyReportSection {
  title: string;
  /** One sentence under the title: what the numbers cover. */
  note?: string;
  columns: MonthlyReportColumn[];
  rows: string[][];
  /** A last row in bold. */
  total?: string[];
  /** Shown in place of the table when there are no rows. */
  empty: string;
}

export interface MonthlyReportPdfInput {
  agency: string;
  /** WEB-08: the agency's logo, icon and wordmark, printed at the top in place of its name. */
  art?: AgencyArt | undefined;
  /** "November 2026". */
  month: string;
  /** "Whole month" or "Month to date, through Dec 10". */
  status: string;
  /** "Dec 10, 2026". */
  printedOn: string;
  tiles: MonthlyReportTile[];
  sections: MonthlyReportSection[];
}

const PAGE = { width: 612, height: 792 } as const;
const MARGIN = 48;
const INNER = PAGE.width - MARGIN * 2;
const FOOT = MARGIN + 24;

/** Left edge and width of each column; numeric columns are drawn from their right edge. */
function layout(columns: MonthlyReportColumn[]): { x: number; width: number }[] {
  const fixed = columns.slice(1).reduce((n, c) => n + (c.width ?? 64), 0);
  const first = Math.max(120, INNER - fixed);
  let x = MARGIN;
  return columns.map((c, i) => {
    const width = i === 0 ? first : (c.width ?? 64);
    const at = { x, width };
    x += width;
    return at;
  });
}

/** The report as PDF bytes. */
export async function monthlyReportPdf(r: MonthlyReportPdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Monthly report · ${r.month}`);
  doc.setAuthor(r.agency);
  doc.setCreator("Tendline");
  const f: Fonts = { regular: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };

  let page: PDFPage = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - MARGIN;
  const newPage = () => {
    page = doc.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - MARGIN;
  };

  const art = await embedArt(doc, r.art);
  if (art) drawArt(page, art, r.agency, f, { x: MARGIN, top: y + 8 });
  else text(page, r.agency, MARGIN, y - 4, f.bold, 13);
  right(page, "Monthly report", PAGE.width - MARGIN, y - 4, f.bold, 17, accentOf(r.art));
  // The logo stands taller than the name, so the month starts lower.
  y -= art ? 44 : 24;
  text(page, r.month, MARGIN, y, f.bold, 11);
  right(page, r.status, PAGE.width - MARGIN, y, f.regular, 9.5, MUTED);
  y -= 26;

  // Headline numbers: up to four tiles in a row.
  const gap = 10;
  const tileWidth = (INNER - gap * 3) / 4;
  const tileHeight = 62;
  r.tiles.slice(0, 4).forEach((t, i) => {
    const x = MARGIN + i * (tileWidth + gap);
    page.drawRectangle({ x, y: y - tileHeight, width: tileWidth, height: tileHeight, borderColor: RULE, borderWidth: 0.75 });
    text(page, t.label, x + 10, y - 16, f.regular, 8.5, MUTED);
    text(page, t.value, x + 10, y - 36, f.bold, 17, INK);
    if (t.note) wrap(f.regular, 8, t.note, tileWidth - 20).slice(0, 1).forEach((line) => text(page, line, x + 10, y - 51, f.regular, 8, MUTED));
  });
  y -= tileHeight + 28;

  const size = 9;
  const lead = 12;
  for (const s of r.sections) {
    const noteLines = s.note ? wrap(f.regular, 8.5, s.note, INNER) : [];
    // Keep a section's title with its first rows.
    if (y - (34 + noteLines.length * 11 + 40) < FOOT) newPage();
    text(page, s.title, MARGIN, y, f.bold, 11.5);
    y -= 15;
    for (const line of noteLines) {
      text(page, line, MARGIN, y, f.regular, 8.5, MUTED);
      y -= 11;
    }
    y -= 6;
    if (!s.rows.length) {
      text(page, s.empty, MARGIN, y, f.regular, 9.5, MUTED);
      y -= 30;
      continue;
    }
    const cols = layout(s.columns);
    const head = () => {
      s.columns.forEach((c, i) => {
        const at = cols[i]!;
        if (c.numeric) right(page, c.label, at.x + at.width, y, f.bold, 8, MUTED);
        else text(page, c.label, at.x, y, f.bold, 8, MUTED);
      });
      page.drawLine({ start: { x: MARGIN, y: y - 6 }, end: { x: PAGE.width - MARGIN, y: y - 6 }, thickness: 0.75, color: RULE });
      y -= 19;
    };
    head();
    const drawRow = (cells: string[], bold: boolean) => {
      const first = wrap(bold ? f.bold : f.regular, size, cells[0] ?? "", cols[0]!.width - 10);
      const height = (first.length - 1) * lead + 17;
      if (y - height < FOOT) {
        newPage();
        head();
      }
      first.forEach((line, i) => text(page, line, MARGIN, y - i * lead, bold ? f.bold : f.regular, size));
      cells.slice(1).forEach((cell, k) => {
        const at = cols[k + 1]!;
        if (s.columns[k + 1]?.numeric) right(page, cell, at.x + at.width, y, bold ? f.bold : f.regular, size);
        else text(page, cell, at.x, y, bold ? f.bold : f.regular, size);
      });
      const rule = y - (first.length - 1) * lead - 6;
      page.drawLine({ start: { x: MARGIN, y: rule }, end: { x: PAGE.width - MARGIN, y: rule }, thickness: 0.5, color: RULE });
      y -= height;
    };
    for (const row of s.rows) drawRow(row, false);
    if (s.total) drawRow(s.total, true);
    y -= 18;
  }

  const pages = doc.getPages();
  pages.forEach((p, i) => {
    text(p, `Printed ${r.printedOn} · Counts and totals only: no client names.`, MARGIN, MARGIN - 22, f.regular, 8, MUTED);
    right(p, `Page ${i + 1} of ${pages.length}`, PAGE.width - MARGIN, MARGIN - 22, f.regular, 8, MUTED);
  });
  return doc.save();
}
