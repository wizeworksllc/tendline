// TEN-03, WEB-08: the agency's own logo at the top of the PDFs it sends out
// and prints. pdf-lib embeds PNG and JPEG only, so the images come as the PNG
// copies kept for email: the ones drawn for light backgrounds, as paper is.
import { rgb, type PDFDocument, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import { contrastRatio, TEXT_CONTRAST_MIN } from "@tendline/contracts";
import { ACCENT, INK, printable, type Fonts } from "./pdf-text.ts";

/**
 * The agency's uploaded brand images as PNG bytes, and its primary colour.
 * No images: its name prints as text, as before. No colour: Tendline's blue.
 */
export interface AgencyArt {
  logo?: Uint8Array;
  icon?: Uint8Array;
  wordmark?: Uint8Array;
  /** "#rrggbb" or "#rgb": the agency's primary colour, from its theme. */
  primary?: string | undefined;
}

/** The primary colour in a stored Silica theme ({ tokens: { "--color-primary" } }), or undefined. */
export function themePrimary(theme: unknown): string | undefined {
  const tokens = theme && typeof theme === "object" ? (theme as { tokens?: unknown }).tokens : undefined;
  const v = tokens && typeof tokens === "object" ? (tokens as Record<string, unknown>)["--color-primary"] : undefined;
  return typeof v === "string" && contrastRatio(v, "#FFFFFF") !== null ? v.trim() : undefined;
}

function colourOf(hex: string): RGB {
  const h = hex.trim().slice(1);
  const six = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  const ch = (i: number) => Number.parseInt(six.slice(i, i + 2), 16) / 255;
  return rgb(ch(0), ch(2), ch(4));
}

/**
 * TEN-03: the colour of a PDF's title. The agency's primary colour when it
 * reads on white paper (WCAG AA, 4.5:1); near-black when it is too light to
 * read; Tendline's blue when the agency has set none.
 */
export function accentOf(art: AgencyArt | undefined): RGB {
  const ratio = art?.primary ? contrastRatio(art.primary, "#FFFFFF") : null;
  if (ratio === null || !art?.primary) return ACCENT;
  return ratio >= TEXT_CONTRAST_MIN ? colourOf(art.primary) : INK;
}

/** A band with no words on it, as the certificate's top stripe: the agency's colour as it is. */
export function stripeOf(art: AgencyArt | undefined): RGB {
  return art?.primary && contrastRatio(art.primary, "#FFFFFF") !== null ? colourOf(art.primary) : ACCENT;
}

export interface EmbeddedArt {
  logo?: PDFImage;
  icon?: PDFImage;
  wordmark?: PDFImage;
}

/** The art embedded in the document once, or null when the agency has none. */
export async function embedArt(doc: PDFDocument, art: AgencyArt | undefined): Promise<EmbeddedArt | null> {
  if (!art?.logo && !art?.icon && !art?.wordmark) return null;
  const out: EmbeddedArt = {};
  if (art.logo) out.logo = await doc.embedPng(art.logo);
  if (art.icon) out.icon = await doc.embedPng(art.icon);
  if (art.wordmark) out.wordmark = await doc.embedPng(art.wordmark);
  return out;
}

/** How tall the row of art is, in points (about 10.5 mm), and the space below it before the next line. */
export const ART_ROW = 30;
export const ART_DROP = ART_ROW + 14;

const GAP = 8;
const NAME_SIZE = 13;

/** An image's size at a height, no wider than maxWidth. */
function fitted(image: PDFImage, height: number, maxWidth: number) {
  const width = (height * image.width) / image.height;
  return width > maxWidth ? { width: maxWidth, height: (maxWidth * image.height) / image.width } : { width, height };
}

/**
 * The agency's mark and name as a row whose top is at `top`: the logo; else
 * the icon with the wordmark, or with the name in text; else the wordmark.
 * From x, or centred on x.
 */
export function drawArt(page: PDFPage, art: EmbeddedArt, name: string, f: Fonts, at: { x: number; top: number; centre?: boolean; height?: number }): void {
  const h = at.height ?? ART_ROW;
  const mid = at.top - h / 2;
  if (art.logo) {
    const size = fitted(art.logo, h, h * 8);
    page.drawImage(art.logo, { x: at.centre ? at.x - size.width / 2 : at.x, y: mid - size.height / 2, ...size });
    return;
  }
  const icon = art.icon ? fitted(art.icon, h, h) : null;
  const word = art.wordmark ? fitted(art.wordmark, h * 0.62, h * 6) : null;
  const shown = printable(f.bold, name);
  const nameWidth = word || !icon ? 0 : f.bold.widthOfTextAtSize(shown, NAME_SIZE);
  const total = (icon ? icon.width : 0) + (icon && (word || nameWidth) ? GAP : 0) + (word ? word.width : nameWidth);
  let x = at.centre ? at.x - total / 2 : at.x;
  if (icon && art.icon) {
    page.drawImage(art.icon, { x, y: mid - icon.height / 2, ...icon });
    x += icon.width + GAP;
  }
  if (word && art.wordmark) page.drawImage(art.wordmark, { x, y: mid - word.height / 2, ...word });
  else if (nameWidth) page.drawText(shown, { x, y: mid - NAME_SIZE * 0.35, size: NAME_SIZE, font: f.bold, color: INK });
}
