// CLIENT-02: one version of a client's plan as a PDF, US Letter portrait. Built
// from the stored plan each time it is asked for, so it always matches what
// staff see. It names the client the way the plan page does; the document title
// does not, because a browser shows it in the tab and keeps it in history.
import { PDFDocument, StandardFonts, degrees, rgb, type PDFPage } from "pdf-lib";
import type { PlanPdfWords } from "@tendline/i18n";
import { MUTED, RULE, right, text, wrap, type Fonts } from "./pdf-text.ts";
import { accentOf, drawArt, embedArt, type AgencyArt } from "./agency-art.ts";

/** What a section holds, by how the template fills it; null when nothing is written yet. */
export type PlanPdfBody =
  | { text: string }
  | { items: string[] }
  | { steps: Array<{ title: string; do: string; say: string }> }
  | { rows: Array<{ label: string; detail: string }> }
  | null;

export interface PlanPdfInput {
  agency: string;
  /** WEB-08: the agency's logo, icon and wordmark, printed at the top in place of its name. */
  art?: AgencyArt | undefined;
  /** The template's name for the plan: "Crisis Prevention & Intervention Plan". */
  title: string;
  /** "Crisis plan". */
  kind: string;
  version: number;
  /** "Draft", "Waiting for signatures", "Final". */
  status: string;
  draft: boolean;
  client: string;
  /** Null leaves the row out: the family portal cannot read regional centers. */
  regionalCenter: string | null;
  /** Label and day, already written out: "Started", "Dec 1, 2026". */
  dates: Array<[string, string]>;
  sections: Array<{ title: string; body: PlanPdfBody }>;
  /** `signed` is the method and day written out, or null when not signed yet. */
  signers: Array<{ name: string; role: string; signed: string | null }>;
  /** The reader's today, written out. */
  printedOn: string;
  words: PlanPdfWords;
}

const PAGE = { width: 612, height: 792 } as const;
const MARGIN = 56;
const WIDTH = PAGE.width - 2 * MARGIN;
const LABEL_WIDTH = 150;
const FOOT = MARGIN + 18;
const BODY = 10.5;
const LEAD = 14;
const INDENT = 22;
const DRAFT_MARK = rgb(0.75, 0.75, 0.77);

/** The plan as PDF bytes. */
export async function planPdf(p: PlanPdfInput): Promise<Uint8Array> {
  const w = p.words;
  const doc = await PDFDocument.create();
  doc.setTitle(`${p.title} · ${w.version} ${p.version}`);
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
  /** Wrapped lines at x, each line moving down; a long one runs onto the next page. */
  const lines = (s: string, x: number, opts: { font?: Fonts["regular"]; size?: number; lead?: string } = {}) => {
    const font = opts.font ?? f.regular;
    const size = opts.size ?? BODY;
    const lead = opts.lead ?? "";
    const leadWidth = lead ? f.bold.widthOfTextAtSize(lead, size) : 0;
    wrap(font, size, s, PAGE.width - MARGIN - x - leadWidth).forEach((line, i) => {
      room(LEAD);
      if (i === 0 && lead) text(page, lead, x, y, f.bold, size, MUTED);
      text(page, line, x + leadWidth, y, font, size);
      y -= size + 3.5;
    });
  };
  const rule = () => {
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE.width - MARGIN, y }, thickness: 0.5, color: RULE });
  };

  // The agency's logo or name, then the plan's name.
  const art = await embedArt(doc, p.art);
  if (art) drawArt(page, art, p.agency, f, { x: MARGIN, top: y + 8 });
  else text(page, p.agency, MARGIN, y - 4, f.bold, 12, MUTED);
  y -= art ? 48 : 34;
  for (const line of wrap(f.bold, 19, p.title, WIDTH)) {
    text(page, line, MARGIN, y, f.bold, 19, accentOf(p.art));
    y -= 24;
  }
  if (p.draft) {
    y -= 2;
    lines(w.draftNote, MARGIN, { font: f.bold });
  }
  y -= 12;

  // The facts, one label and value a row.
  const facts: Array<[string, string]> = [
    [w.client, p.client],
    ...(p.regionalCenter === null ? [] : [[w.regionalCenter, p.regionalCenter] as [string, string]]),
    [w.kind, p.kind],
    [w.version, String(p.version)],
    [w.status, p.status],
    ...p.dates,
  ];
  rule();
  y -= 16;
  for (const [label, value] of facts) {
    const values = wrap(f.regular, BODY, value, WIDTH - LABEL_WIDTH);
    room(values.length * LEAD + 4);
    text(page, label, MARGIN, y, f.bold, 9.5, MUTED);
    values.forEach((l, i) => text(page, l, MARGIN + LABEL_WIDTH, y - i * LEAD, f.regular, BODY));
    y -= values.length * LEAD + 4;
  }
  y -= 6;
  rule();
  y -= 26;

  // Each section in the template's order.
  for (const s of p.sections) {
    room(48);
    for (const line of wrap(f.bold, 13, s.title, WIDTH)) {
      text(page, line, MARGIN, y, f.bold, 13);
      y -= 18;
    }
    y -= 2;
    const b = s.body;
    if (b === null) {
      lines(w.nothingYet, MARGIN, { font: f.regular });
    } else if ("text" in b) {
      for (const part of b.text.split(/\n+/).filter((x) => x.trim())) {
        lines(part, MARGIN);
        y -= 5;
      }
    } else if ("items" in b) {
      for (const item of b.items) {
        room(LEAD);
        text(page, "•", MARGIN + 4, y, f.regular, BODY);
        lines(item, MARGIN + INDENT);
        y -= 3;
      }
    } else if ("steps" in b) {
      b.steps.forEach((step, i) => {
        room(LEAD * 2);
        right(page, `${i + 1}.`, MARGIN + INDENT - 6, y, f.bold, BODY);
        lines(step.title, MARGIN + INDENT, { font: f.bold });
        if (step.do) lines(step.do, MARGIN + INDENT, { lead: w.doLabel });
        if (step.say) lines(step.say, MARGIN + INDENT, { lead: w.sayLabel });
        y -= 7;
      });
    } else {
      for (const row of b.rows) {
        const label = wrap(f.bold, 9.5, row.label, LABEL_WIDTH - 12);
        const detail = wrap(f.regular, BODY, row.detail, WIDTH - LABEL_WIDTH);
        // A row that fits a page stays whole; a longer one runs on line by line.
        room(Math.min(Math.max(label.length, detail.length) * LEAD, 200));
        const top = y;
        const first = page;
        label.forEach((l, i) => text(page, l, MARGIN, top - i * LEAD, f.bold, 9.5, MUTED));
        for (const l of detail) {
          room(LEAD);
          text(page, l, MARGIN + LABEL_WIDTH, y, f.regular, BODY);
          y -= LEAD;
        }
        y = (page === first ? Math.min(y, top - label.length * LEAD) : y) - 4;
      }
    }
    y -= 16;
  }

  // Who signs, in signing order.
  room(60);
  text(page, w.signatures, MARGIN, y, f.bold, 13);
  y -= 20;
  if (!p.signers.length) lines(w.nobodyListed, MARGIN);
  for (const s of p.signers) {
    room(LEAD * 2 + 10);
    rule();
    y -= 15;
    text(page, s.name, MARGIN, y, f.bold, BODY);
    text(page, s.role, MARGIN, y - LEAD, f.regular, 9.5, MUTED);
    right(page, s.signed ?? w.notSigned, PAGE.width - MARGIN, y, f.regular, BODY, s.signed ? undefined : MUTED);
    y -= LEAD * 2 + 2;
  }

  const pages = doc.getPages();
  pages.forEach((pg, i) => {
    if (p.draft) {
      const size = 110;
      const width = f.bold.widthOfTextAtSize(w.draftMark, size);
      // Corner to corner across the middle of the page, behind nothing important at this opacity.
      const angle = 40;
      const rad = (angle * Math.PI) / 180;
      pg.drawText(w.draftMark, {
        x: PAGE.width / 2 - (Math.cos(rad) * width) / 2 + (Math.sin(rad) * size) / 3,
        y: PAGE.height / 2 - (Math.sin(rad) * width) / 2 - (Math.cos(rad) * size) / 3,
        size,
        font: f.bold,
        color: DRAFT_MARK,
        opacity: 0.25,
        rotate: degrees(angle),
      });
    }
    pg.drawLine({ start: { x: MARGIN, y: MARGIN - 14 }, end: { x: PAGE.width - MARGIN, y: MARGIN - 14 }, thickness: 0.5, color: RULE });
    text(pg, `${p.agency} · ${w.printed(p.printedOn)}`, MARGIN, MARGIN - 28, f.regular, 8.5, MUTED);
    right(pg, w.page(i + 1, pages.length), PAGE.width - MARGIN, MARGIN - 28, f.regular, 8.5, MUTED);
  });
  return doc.save();
}
