// GOAL-05 (D-72): chosen goals for a period as a PDF, US Letter portrait. Each
// goal gets its facts, a line chart drawn from the same values the staff app
// draws (values from @tendline/domain, through the API), its changes and its
// values. It names the client inside; the document title does not, because a
// browser shows it in the tab and keeps it in history.
import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";
import type { GoalsPdfWords } from "@tendline/i18n";
import { MUTED, RULE, right, text, wrap, type Fonts } from "./pdf-text.ts";
import { accentOf, drawArt, embedArt, type AgencyArt } from "./agency-art.ts";

export interface GoalsPdfGoal {
  name: string;
  /** Label and value rows, already written out: "Method", "Percent of trials correct". */
  facts: Array<[string, string]>;
  target: number;
  /** "%", " min", "/h" or "". */
  unit: string;
  /** In visit order. `day` is written out for the table; `at` is the ISO day for the chart. */
  points: Array<{ at: string; day: string; value: number }>;
  /** Where the goal changed: ISO day and a short line. */
  changes: Array<{ at: string; day: string; what: string }>;
}

export interface GoalsPdfInput {
  agency: string;
  art?: AgencyArt | undefined;
  client: string;
  uci: string | null;
  /** "Sep 1, 2026 to Dec 17, 2026". */
  period: string;
  /** ISO days the chart's x axis runs between. */
  from: string;
  to: string;
  goals: GoalsPdfGoal[];
  printedOn: string;
  words: GoalsPdfWords;
}

const PAGE = { width: 612, height: 792 } as const;
const MARGIN = 56;
const WIDTH = PAGE.width - 2 * MARGIN;
const LABEL_WIDTH = 130;
const FOOT = MARGIN + 18;
const BODY = 10;
const LEAD = 13.5;
const CHART = { height: 150, axis: 34 } as const;
const GRID = rgb(0.93, 0.93, 0.92);
const TARGET = rgb(0.55, 0.55, 0.57);
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
const number = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** The goals as PDF bytes. */
export async function goalsPdf(p: GoalsPdfInput): Promise<Uint8Array> {
  const w = p.words;
  const doc = await PDFDocument.create();
  doc.setTitle(w.title);
  doc.setAuthor(p.agency);
  doc.setCreator("Tendline");
  const f: Fonts = { regular: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };
  const accent = accentOf(p.art);

  let page: PDFPage = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - MARGIN;
  const room = (needed: number) => {
    if (y - needed >= FOOT + 12) return;
    page = doc.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - MARGIN;
  };
  const rule = () => page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE.width - MARGIN, y }, thickness: 0.5, color: RULE });
  const facts = (rows: Array<[string, string]>) => {
    for (const [label, value] of rows) {
      const values = wrap(f.regular, BODY, value, WIDTH - LABEL_WIDTH);
      room(values.length * LEAD + 4);
      text(page, label, MARGIN, y, f.bold, 9.5, MUTED);
      values.forEach((l, i) => text(page, l, MARGIN + LABEL_WIDTH, y - i * LEAD, f.regular, BODY));
      y -= values.length * LEAD + 3;
    }
  };

  const art = await embedArt(doc, p.art);
  if (art) drawArt(page, art, p.agency, f, { x: MARGIN, top: y + 8 });
  else text(page, p.agency, MARGIN, y - 4, f.bold, 12, MUTED);
  y -= art ? 48 : 34;
  text(page, w.title, MARGIN, y, f.bold, 19, accent);
  y -= 22;
  rule();
  y -= 16;
  facts([[w.client, p.client], ...(p.uci ? [[w.uci, p.uci] as [string, string]] : []), [w.period, p.period]]);
  y -= 6;
  rule();
  y -= 26;

  const x0 = dayNumber(p.from);
  const span = Math.max(1, dayNumber(p.to) - x0);
  for (const g of p.goals) {
    room(70 + CHART.height);
    for (const line of wrap(f.bold, 13, g.name, WIDTH)) {
      text(page, line, MARGIN, y, f.bold, 13);
      y -= 18;
    }
    facts(g.facts);
    y -= 10;

    // The chart: values as a line with dots, the target as a dashed line, a tick where the goal changed.
    if (g.points.length) {
      room(CHART.height + 30);
      const top = y;
      const bottom = y - CHART.height;
      const left = MARGIN + CHART.axis;
      const width = WIDTH - CHART.axis;
      const max = Math.max(g.target, ...g.points.map((pt) => pt.value)) * 1.15 || 1;
      const yOf = (v: number) => bottom + (v / max) * CHART.height;
      const xOf = (iso: string) => left + ((dayNumber(iso) - x0) / span) * width;
      for (let i = 0; i <= 4; i++) {
        const v = (max / 4) * i;
        page.drawLine({ start: { x: left, y: yOf(v) }, end: { x: left + width, y: yOf(v) }, thickness: 0.4, color: GRID });
        right(page, `${number(Math.round(v * 10) / 10)}${g.unit}`, left - 4, yOf(v) - 3, f.regular, 7.5, MUTED);
      }
      page.drawLine({ start: { x: left, y: yOf(g.target) }, end: { x: left + width, y: yOf(g.target) }, thickness: 1, color: TARGET, dashArray: [4, 3] });
      for (const ch of g.changes) {
        const x = xOf(ch.at);
        if (x < left || x > left + width) continue;
        page.drawLine({ start: { x, y: bottom }, end: { x, y: top }, thickness: 0.6, color: MUTED, dashArray: [1, 2] });
      }
      g.points.forEach((pt, i) => {
        const at = { x: xOf(pt.at), y: yOf(pt.value) };
        const prev = g.points[i - 1];
        if (prev) page.drawLine({ start: { x: xOf(prev.at), y: yOf(prev.value) }, end: at, thickness: 1.5, color: accent });
        page.drawCircle({ ...at, size: 2.4, color: accent });
      });
      page.drawLine({ start: { x: left, y: bottom }, end: { x: left + width, y: bottom }, thickness: 0.6, color: MUTED });
      text(page, g.points[0]!.day, left, bottom - 12, f.regular, 7.5, MUTED);
      right(page, g.points.at(-1)!.day, left + width, bottom - 12, f.regular, 7.5, MUTED);
      y = bottom - 26;
    } else {
      room(LEAD);
      text(page, w.noData, MARGIN, y, f.regular, BODY, MUTED);
      y -= LEAD + 6;
    }

    if (g.changes.length) {
      room(LEAD * 2);
      text(page, w.changes, MARGIN, y, f.bold, 10.5);
      y -= LEAD;
      for (const ch of g.changes) {
        room(LEAD);
        text(page, ch.day, MARGIN, y, f.regular, 9.5, MUTED);
        text(page, ch.what, MARGIN + 90, y, f.regular, 9.5);
        y -= LEAD - 1;
      }
      y -= 6;
    }

    // Every value, three columns of day and value a row.
    if (g.points.length) {
      room(LEAD * 2);
      text(page, w.values, MARGIN, y, f.bold, 10.5);
      y -= LEAD;
      const col = WIDTH / 3;
      for (let i = 0; i < g.points.length; i += 3) {
        room(LEAD);
        g.points.slice(i, i + 3).forEach((pt, j) => {
          text(page, pt.day, MARGIN + j * col, y, f.regular, 9.5, MUTED);
          right(page, `${number(pt.value)}${g.unit}`, MARGIN + j * col + col - 18, y, f.regular, 9.5);
        });
        y -= LEAD - 1;
      }
    }
    y -= 10;
    room(30);
    rule();
    y -= 24;
  }

  const pages = doc.getPages();
  pages.forEach((pg, i) => {
    pg.drawLine({ start: { x: MARGIN, y: MARGIN - 14 }, end: { x: PAGE.width - MARGIN, y: MARGIN - 14 }, thickness: 0.5, color: RULE });
    text(pg, `${p.agency} · ${w.printed(p.printedOn)}`, MARGIN, MARGIN - 28, f.regular, 8.5, MUTED);
    right(pg, w.page(i + 1, pages.length), PAGE.width - MARGIN, MARGIN - 28, f.regular, 8.5, MUTED);
  });
  return doc.save();
}
