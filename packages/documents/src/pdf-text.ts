// Text helpers shared by the generated PDFs: the standard fonts, wrapping, and
// right-aligned numbers.
import { rgb, type PDFFont, type PDFPage } from "pdf-lib";

export const INK = rgb(0.17, 0.17, 0.18);
export const MUTED = rgb(0.42, 0.42, 0.44);
export const RULE = rgb(0.89, 0.886, 0.867);
export const ACCENT = rgb(0.133, 0.247, 0.6);

export interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
}

/** The standard fonts draw Latin text only; anything else prints as "?" rather than failing. */
export function printable(font: PDFFont, text: string): string {
  let out = "";
  for (const ch of text.replace(/\s+/g, " ")) {
    try {
      font.encodeText(ch);
      out += ch;
    } catch {
      out += "?";
    }
  }
  return out;
}

/** Words broken into lines no wider than width. A word longer than the line is cut. */
export function wrap(font: PDFFont, size: number, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of printable(font, text).split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    let rest = word;
    while (font.widthOfTextAtSize(rest, size) > width) {
      let cut = rest.length - 1;
      while (cut > 1 && font.widthOfTextAtSize(rest.slice(0, cut), size) > width) cut--;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    line = rest;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

export function text(page: PDFPage, s: string, x: number, y: number, font: PDFFont, size: number, color = INK) {
  page.drawText(printable(font, s), { x, y, size, font, color });
}

export function right(page: PDFPage, s: string, xRight: number, y: number, font: PDFFont, size: number, color = INK) {
  const t = printable(font, s);
  page.drawText(t, { x: xRight - font.widthOfTextAtSize(t, size), y, size, font, color });
}
