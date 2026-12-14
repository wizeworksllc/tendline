// LMS-03: a course certificate as a PDF, US Letter landscape. Built from the
// stored enrollment each time it is asked for. It names the person, the course
// and the agency, never a client.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { drawArt, embedArt, type AgencyArt } from "./agency-art.ts";

export interface CertificatePdfInput {
  agency: string;
  /** WEB-08: the agency's logo, icon and wordmark, printed at the top in place of its name. */
  art?: AgencyArt | undefined;
  person: string;
  course: string;
  lessons: number;
  /** YYYY-MM-DD. */
  completedOn: string;
  /** A short code that names this certificate, for anyone who checks it with the agency. */
  code: string;
  /** "en-US" or "es-US": how the date is written. */
  locale: string;
  words: {
    heading: string;
    certifies: string;
    completed: string;
    lessons: (n: number) => string;
    finishedOn: (day: string) => string;
    issuedBy: (agency: string) => string;
    number: (code: string) => string;
  };
}

const PAGE = { width: 792, height: 612 } as const;
const FRAME = 36;
const INK = rgb(0.17, 0.17, 0.18);
const MUTED = rgb(0.42, 0.42, 0.44);
const RULE = rgb(0.85, 0.845, 0.83);
const ACCENT = rgb(0.133, 0.247, 0.6);
/** The widest a centred line may be. */
const LINE = PAGE.width - 2 * (FRAME + 60);

/** The standard fonts draw Latin text, accents included; anything else prints as "?" rather than failing. */
function printable(font: PDFFont, text: string): string {
  let out = "";
  for (const ch of text.replace(/\s+/g, " ").trim()) {
    try {
      font.encodeText(ch);
      out += ch;
    } catch {
      out += "?";
    }
  }
  return out;
}

/** Words broken into lines no wider than width. */
function wrap(font: PDFFont, size: number, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (!line || font.widthOfTextAtSize(next, size) <= width) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function centred(page: PDFPage, s: string, y: number, font: PDFFont, size: number, color = INK) {
  page.drawText(s, { x: (PAGE.width - font.widthOfTextAtSize(s, size)) / 2, y, size, font, color });
}

/** The largest size, down to a floor, at which the text fits on one line. */
function fit(font: PDFFont, text: string, size: number, floor: number): number {
  let s = size;
  while (s > floor && font.widthOfTextAtSize(text, s) > LINE) s -= 1;
  return s;
}

/** The certificate as PDF bytes. */
export async function certificatePdf(c: CertificatePdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${c.words.heading} · ${c.course}`);
  doc.setAuthor(c.agency);
  doc.setCreator("Tendline");
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([PAGE.width, PAGE.height]);
  const day = new Intl.DateTimeFormat(c.locale, { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${c.completedOn}T00:00:00Z`));

  // A thin frame with the agency's colour along its top edge.
  page.drawRectangle({ x: FRAME, y: FRAME, width: PAGE.width - 2 * FRAME, height: PAGE.height - 2 * FRAME, borderColor: RULE, borderWidth: 1 });
  page.drawRectangle({ x: FRAME, y: PAGE.height - FRAME - 6, width: PAGE.width - 2 * FRAME, height: 6, color: ACCENT });

  // The agency's logo, centred above the heading; else its name.
  const art = await embedArt(doc, c.art);
  const agency = printable(bold, c.agency);
  if (art) drawArt(page, art, c.agency, { regular, bold }, { x: PAGE.width / 2, top: 492, centre: true, height: 36 });
  else centred(page, agency, 458, bold, fit(bold, agency, 13, 9), ACCENT);
  centred(page, printable(bold, c.words.heading), 402, bold, 30);
  centred(page, printable(regular, c.words.certifies), 354, regular, 13, MUTED);

  const person = printable(bold, c.person);
  centred(page, person, 304, bold, fit(bold, person, 34, 18));
  page.drawLine({ start: { x: PAGE.width / 2 - 190, y: 288 }, end: { x: PAGE.width / 2 + 190, y: 288 }, thickness: 0.75, color: RULE });

  centred(page, printable(regular, c.words.completed), 256, regular, 13, MUTED);
  // A long course name takes two lines, then a smaller size.
  const course = printable(bold, c.course);
  let size = 22;
  let lines = wrap(bold, size, course, LINE);
  while (lines.length > 2 && size > 14) lines = wrap(bold, --size, course, LINE);
  let y = 220;
  for (const l of lines.slice(0, 2)) {
    centred(page, l, y, bold, size);
    y -= size + 6;
  }
  centred(page, printable(regular, `${c.words.lessons(c.lessons)} · ${c.words.finishedOn(day)}`), y - 10, regular, 12, MUTED);

  // Who issued it and its code, along the bottom.
  const foot = FRAME + 22;
  page.drawText(printable(regular, c.words.issuedBy(c.agency)), { x: FRAME + 24, y: foot, size: 9.5, font: regular, color: MUTED });
  const code = printable(regular, c.words.number(c.code));
  page.drawText(code, { x: PAGE.width - FRAME - 24 - regular.widthOfTextAtSize(code, 9.5), y: foot, size: 9.5, font: regular, color: MUTED });

  return doc.save();
}

/** The certificate's code: the first part of its enrollment ID, easy to read out on the phone. */
export const certificateCode = (enrollmentId: string) => enrollmentId.replace(/-/g, "").slice(0, 8).toUpperCase();
