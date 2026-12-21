// VISIT-16: one visit's service log as a PDF, US Letter portrait, in the
// agency's look (WEB-08): the facts of the visit, the signed note field by
// field, behaviors counted, goal data, who signed and who approved. It names
// the client inside; the document title does not, because a browser shows it
// in the tab and keeps it in history.
import { PDFDocument, StandardFonts, type PDFPage } from "pdf-lib";
import type { ServiceLogPdfWords } from "@tendline/i18n";
import { MUTED, RULE, right, text, wrap, type Fonts } from "./pdf-text.ts";
import { accentOf, drawArt, embedArt, type AgencyArt } from "./agency-art.ts";

export interface ServiceLogPdfInput {
  agency: string;
  art?: AgencyArt | undefined;
  /** Label and value rows, already written out: "Check-in", "9:02 AM · Code scan". */
  facts: Array<[string, string]>;
  /** Each section a heading and label-value rows; a section with no rows prints `empty`. */
  sections: Array<{ title: string; rows: Array<[string, string]>; empty?: string }>;
  printedOn: string;
  words: ServiceLogPdfWords;
}

const PAGE = { width: 612, height: 792 } as const;
const MARGIN = 56;
const WIDTH = PAGE.width - 2 * MARGIN;
const LABEL_WIDTH = 170;
const FOOT = MARGIN + 18;
const BODY = 10.5;
const LEAD = 14;

/** The service log as PDF bytes. */
export async function serviceLogPdf(p: ServiceLogPdfInput): Promise<Uint8Array> {
  const w = p.words;
  const doc = await PDFDocument.create();
  doc.setTitle(w.title);
  doc.setAuthor(p.agency);
  doc.setCreator("Tendline");
  const f: Fonts = { regular: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };

  let page: PDFPage = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - MARGIN;
  const room = (needed: number) => {
    if (y - needed >= FOOT + 12) return;
    page = doc.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - MARGIN;
  };
  const rule = () => page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE.width - MARGIN, y }, thickness: 0.5, color: RULE });
  /** Label and value rows; a long value runs on line by line, onto the next page if it must. */
  const rows = (list: Array<[string, string]>) => {
    for (const [label, value] of list) {
      const labels = wrap(f.bold, 9.5, label, LABEL_WIDTH - 12);
      const values = value.split(/\n+/).flatMap((part) => wrap(f.regular, BODY, part, WIDTH - LABEL_WIDTH));
      room(Math.min(Math.max(labels.length, values.length) * LEAD, 200));
      const top = y;
      const first = page;
      labels.forEach((l, i) => text(page, l, MARGIN, top - i * LEAD, f.bold, 9.5, MUTED));
      for (const l of values) {
        room(LEAD);
        text(page, l, MARGIN + LABEL_WIDTH, y, f.regular, BODY);
        y -= LEAD;
      }
      y = (page === first ? Math.min(y, top - labels.length * LEAD) : y) - 4;
    }
  };

  const art = await embedArt(doc, p.art);
  if (art) drawArt(page, art, p.agency, f, { x: MARGIN, top: y + 8 });
  else text(page, p.agency, MARGIN, y - 4, f.bold, 12, MUTED);
  y -= art ? 48 : 34;
  text(page, w.title, MARGIN, y, f.bold, 19, accentOf(p.art));
  y -= 22;
  rule();
  y -= 16;
  rows(p.facts);
  y -= 6;
  rule();
  y -= 26;

  for (const s of p.sections) {
    room(48);
    text(page, s.title, MARGIN, y, f.bold, 13);
    y -= 20;
    if (s.rows.length) rows(s.rows);
    else if (s.empty) {
      text(page, s.empty, MARGIN, y, f.regular, BODY, MUTED);
      y -= LEAD;
    }
    y -= 16;
  }

  const pages = doc.getPages();
  pages.forEach((pg, i) => {
    pg.drawLine({ start: { x: MARGIN, y: MARGIN - 14 }, end: { x: PAGE.width - MARGIN, y: MARGIN - 14 }, thickness: 0.5, color: RULE });
    text(pg, `${p.agency} · ${w.printed(p.printedOn)}`, MARGIN, MARGIN - 28, f.regular, 8.5, MUTED);
    right(pg, w.page(i + 1, pages.length), PAGE.width - MARGIN, MARGIN - 28, f.regular, 8.5, MUTED);
  });
  return doc.save();
}
