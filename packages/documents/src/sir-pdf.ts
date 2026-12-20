// D-102: the written special incident report to a Regional Center, as a PDF,
// US Letter. Built from the stored answers each time it is asked for. It names
// the individual because the Regional Center needs them, so Tendline never
// emails it: the office faxes or uploads it. Written in English, the language
// the Regional Center works in. The title and the footer never name the
// individual.
import { PDFDocument, StandardFonts } from "pdf-lib";
import { MUTED, RULE, right, text, wrap, type Fonts } from "./pdf-text.ts";
import { accentOf, drawArt, embedArt, type AgencyArt } from "./agency-art.ts";

/** One part of the report: a heading, then each answer as a label and its value. */
export interface SirPdfSection {
  heading: string;
  rows: [label: string, value: string][];
}

export interface SirPdfInput {
  agency: { name: string; address: string | null; phone: string | null };
  /** WEB-08: the agency's logo, icon and wordmark, printed at the top in place of its name. */
  art?: AgencyArt | undefined;
  /** The day it was printed. YYYY-MM-DD. */
  printedOn: string;
  /** The Regional Centers it goes to. */
  to: string[];
  /** "Sent by fax on Dec 21, 2026", or null while it is a draft. */
  sent: string | null;
  sections: SirPdfSection[];
}

const PAGE = { width: 612, height: 792 } as const;
const MARGIN = 54;
const WIDTH = PAGE.width - 2 * MARGIN;
const LABEL_WIDTH = 160;
const TITLE = "Special incident report";
const longDay = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

/** The report as PDF bytes. */
export async function sirPdf(r: SirPdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${TITLE} · ${r.agency.name}`);
  doc.setAuthor(r.agency.name);
  doc.setCreator("Tendline");
  const f: Fonts = { regular: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };
  let page = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - MARGIN;
  const room = (needed: number) => {
    if (y - needed >= MARGIN + 20) return;
    page = doc.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - MARGIN;
  };

  // The agency's logo or name, its address and phone, and the day printed.
  const art = await embedArt(doc, r.art);
  if (art) drawArt(page, art, r.agency.name, f, { x: MARGIN, top: y + 8 });
  else text(page, r.agency.name, MARGIN, y - 4, f.bold, 15);
  let under = art ? y - 36 : y - 22;
  for (const line of [r.agency.address, r.agency.phone].filter((l): l is string => Boolean(l))) {
    text(page, line, MARGIN, under, f.regular, 9.5, MUTED);
    under -= 12;
  }
  right(page, longDay.format(new Date(`${r.printedOn}T00:00:00Z`)), PAGE.width - MARGIN, y - 4, f.regular, 10.5);
  y = under - 22;

  text(page, TITLE, MARGIN, y, f.bold, 18, accentOf(r.art));
  y -= 20;
  for (const line of wrap(f.regular, 10.5, `To ${r.to.join(" and ")}`, WIDTH)) {
    text(page, line, MARGIN, y, f.regular, 10.5);
    y -= 14;
  }
  text(page, r.sent ?? "Draft: not yet sent", MARGIN, y, r.sent ? f.regular : f.bold, 10, MUTED);
  y -= 26;

  for (const s of r.sections) {
    room(48);
    text(page, s.heading, MARGIN, y, f.bold, 12);
    y -= 8;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE.width - MARGIN, y }, thickness: 0.75, color: RULE });
    y -= 16;
    for (const [label, value] of s.rows) {
      // A value keeps its own paragraphs.
      const lines = value
        .split(/\n+/)
        .filter((p) => p.trim())
        .flatMap((p) => wrap(f.regular, 10.5, p, WIDTH - LABEL_WIDTH));
      const shown = lines.length ? lines : ["None"];
      const labelLines = wrap(f.bold, 9.5, label, LABEL_WIDTH - 12);
      for (const [i, line] of shown.entries()) {
        room(16);
        if (i === 0) labelLines.forEach((l, j) => text(page, l, MARGIN, y - j * 12, f.bold, 9.5, MUTED));
        text(page, line, MARGIN + LABEL_WIDTH, y, f.regular, 10.5, lines.length ? undefined : MUTED);
        y -= 14;
      }
      y -= Math.max(0, (labelLines.length - shown.length) * 12) + 6;
    }
    y -= 12;
  }

  const pages = doc.getPages();
  pages.forEach((p, i) => {
    right(p, `Page ${i + 1} of ${pages.length}`, PAGE.width - MARGIN, MARGIN - 30, f.regular, 8.5, MUTED);
    text(p, `${TITLE} · ${r.agency.name}`, MARGIN, MARGIN - 30, f.regular, 8.5, MUTED);
  });
  return doc.save();
}
