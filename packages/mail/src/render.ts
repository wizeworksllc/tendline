// One email from a template, its data and the agency (PLAT-10, D-38): the
// subject, the preheader, the HTML and its plain-text twin. The agency frame
// (header band, card edges, footer) is composed around the card by Silica, so
// a preview and a real send come out the same.
import { toEmailHtml, type EmailDocument, type EmailFrame, type LayoutChild, type SectionNode } from "@wizeworks/silicaui-builder/email";
import { mailWords, type Lang, type MailWords } from "@tendline/i18n";
import type { EmailAdapter, EmailAttachment } from "@tendline/adapter-email";
import { mailBrand, type EmailImage, type MailBrand, type MailColors } from "./brand.ts";
import { MONO, blockText, cardNodes, esc, html, spacer, type Block, type Ids } from "./blocks.ts";

/** Who reads it. Family mail carries the agency's crisis line. */
export type Audience = "family" | "staff" | "partner";

export interface Built {
  subject: string;
  preheader: string;
  blocks: Block[];
  /** Why this person got the email, at its foot. */
  why: string;
  /** A short ID shown at the right of the header band, such as a support ticket. */
  badge?: string | null | undefined;
}

export interface Template<D> {
  id: string;
  audience: Audience;
  /** Mail Tendline sends as itself, in its own look, rather than as the agency. */
  fromTendline?: boolean;
  build(data: D, words: MailWords, brand: MailBrand): Built;
}

export interface Rendered {
  subject: string;
  preheader: string;
  html: string;
  text: string;
}

const WIDTH = 600;
/** The canvas shows this much around the card, as on the design canvas. */
const GUTTER = 20;

function section(id: Ids, bg: string, children: LayoutChild[], pad: { x: number; y: number }, marginX = 0): SectionNode {
  return { id: id(), kind: "section", bg, paddingX: pad.x, paddingY: pad.y, align: "left", ...(marginX ? { marginX } : {}), children };
}

/**
 * A brand image at a height, no wider than maxWidth, with its width and height
 * set so Outlook keeps its shape. When the reader's mail blocks images, the
 * alt text shows in the band's own type.
 */
function bandImage(c: MailColors, image: EmailImage, alt: string, height: number, maxWidth: number, extra = ""): string {
  let h = height;
  let w = Math.round((height * image.width) / image.height);
  if (w > maxWidth) [w, h] = [maxWidth, Math.round((maxWidth * image.height) / image.width)];
  return `<img src="${esc(image.src)}" width="${w}" height="${h}" alt="${esc(alt)}" style="display:block;width:${w}px;height:${h}px;border:0;outline:none;color:${c.onPrimary};font-size:19px;font-weight:600${extra}">`;
}

/**
 * The agency's colour with its logo; else its icon or initials, and its
 * wordmark or name (WEB-08). Tendline's own mail is Graphite with its mark,
 * TL on Cobalt as in the console, its name and the badge. Mail clients show no
 * SVG, so the mark is drawn in the email rather than from brand/.
 */
function band(brand: MailBrand, fromTendline: boolean, badge: string | null): string {
  const c = brand.light;
  const bg = fromTendline ? c.text : c.primary;
  const { logo, icon, wordmark } = fromTendline ? { logo: null, icon: null, wordmark: null } : brand.art;
  // A phone leaves about 300 pixels inside the band.
  const markBg = fromTendline ? c.primary : "rgba(255,255,255,0.18)";
  const mark = logo
    ? ""
    : icon
      ? `<td width="32" height="32" style="width:32px;height:32px">${bandImage(c, icon, "", 32, 32, ";border-radius:8px")}</td>`
      : `<td width="32" height="32" align="center" style="width:32px;height:32px;border-radius:8px;background:${markBg};color:${c.onPrimary};font-size:13px;font-weight:700">${esc(brand.initials)}</td>`;
  const name = logo
    ? `<td>${bandImage(c, logo, brand.name, 40, 260)}</td>`
    : wordmark
      ? `<td style="padding-left:12px">${bandImage(c, wordmark, brand.name, 26, 220)}</td>`
      : `<td style="padding-left:12px;color:${c.onPrimary};font-size:19px;font-weight:600">${esc(brand.name)}</td>`;
  const right = badge ? `<td align="right" style="font-family:${MONO};font-size:13px;color:#C9C9CE">${esc(badge)}</td>` : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${bg};border-radius:16px 16px 0 0;border-collapse:separate"><tr><td class="tl-band" style="padding:20px 36px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${mark}${name}</tr></table></td>${right}</tr></table></td></tr></table>`;
}

function cardEnd(c: MailColors): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="tl-card" height="18" style="height:18px;background:${c.card};border-radius:0 0 16px 16px;font-size:0;line-height:0">&nbsp;</td></tr></table>`;
}

/** Tendline's own mail ends with why it was sent; an agency's adds its name, address and phone. */
function footerLines(brand: MailBrand, why: string, words: MailWords, fromTendline: boolean): string[] {
  if (fromTendline) return [why];
  return [why, [brand.name, brand.address].filter(Boolean).join(", "), ...(brand.phone ? [brand.phone] : []), words.frame.poweredBy];
}

interface FrameParts {
  audience: Audience;
  fromTendline: boolean;
  why: string;
  badge: string | null;
}

function frame(brand: MailBrand, f: FrameParts, words: MailWords, id: Ids): EmailFrame {
  const c = brand.light;
  const crisis =
    f.audience === "family" && !f.fromTendline && brand.crisisLine
      ? [
          html(
            id,
            `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="tl-card tl-line" style="background:${c.card};border:1px solid ${c.line};border-radius:12px;border-collapse:separate"><tr><td class="tl-text" style="padding:14px 18px;font-size:14px;line-height:20px;color:${c.text}">${esc(words.frame.crisis)}</td><td class="tl-text" align="right" style="padding:14px 18px;font-size:14px;font-weight:600;white-space:nowrap;color:${c.text}">${esc(brand.crisisLine)}</td></tr></table>`,
          ),
          spacer(id, 14),
        ]
      : [];
  const lines = footerLines(brand, f.why, words, f.fromTendline).map((line) =>
    html(id, `<p class="tl-muted" style="margin:0 0 6px;font-size:13px;line-height:19px;color:${c.muted}">${esc(line)}</p>`),
  );
  return {
    label: f.fromTendline ? "Tendline frame" : "Agency frame",
    header: [section(id, c.canvas, [spacer(id, 32)], { x: 0, y: 0 }), section(id, c.canvas, [html(id, band(brand, f.fromTendline, f.badge))], { x: 0, y: 0 }, GUTTER)],
    footer: [
      section(id, c.canvas, [html(id, cardEnd(c))], { x: 0, y: 0 }, GUTTER),
      section(id, c.canvas, [...crisis, ...lines, spacer(id, 24)], { x: GUTTER + 8, y: 24 }),
    ],
  };
}

/**
 * Apple Mail and Outlook for Mac follow these; Gmail and Outlook.com ignore
 * them and invert colours on their own. Silica's sections and body carry their
 * colour as `bgcolor`, which is what the attribute rules reach.
 */
function headCss(brand: MailBrand): string {
  const l = brand.light;
  const d = brand.dark;
  // On a phone the card's sides narrow and the ticket's note drops below its code.
  return `@media only screen and (max-width: 480px) {
  .tl-band, td[style*="padding:16px 36px"] { padding-left: 20px !important; padding-right: 20px !important; }
  .tl-stack { display: block !important; width: auto !important; }
  .tl-stack + .tl-stack { border-left: 0 !important; border-top: 2px dashed rgba(0,0,0,0.15) !important; }
}
@media (prefers-color-scheme: dark) {
  body, [bgcolor="${l.canvas}"] { background: ${d.canvas} !important; }
  [bgcolor="${l.card}"], .tl-card, .tl-chip { background: ${d.card} !important; }
  .tl-text { color: ${d.text} !important; }
  .tl-muted { color: ${d.muted} !important; }
  .tl-line { border-color: ${d.line} !important; }
  .tl-tint { background: ${d.tint} !important; }
  .tl-ontint { color: ${d.onTint} !important; }
  .tl-warn { background: ${d.warnTint} !important; }
  .tl-onwarn { color: ${d.onWarnTint} !important; }
  .tl-dash, .tl-stack.tl-dash { border-color: rgba(255,255,255,0.2) !important; }
}`;
}

/** Tendline's own look, for the mail it sends as itself (support access, for one). Its mark reads TL, as in the console. */
export const TENDLINE_BRAND: MailBrand = {
  ...mailBrand({
    displayName: "Tendline",
    shortName: null,
    theme: {},
    defaultLanguage: "en",
    crisisLineNumber: null,
    supportPhone: null,
    supportEmail: null,
    mainPhone: null,
    mailingAddress: null,
  }),
  initials: "TL",
};

export interface RenderContext {
  brand: MailBrand;
  language?: Lang | null;
  /** Send this one as Tendline, as on the operator console where no agency answers. */
  asTendline?: boolean;
}

/** The subject and body words alone, for staff to read an email before they send it (D-109). */
export function wordsOf<D>(template: Template<D>, data: D, ctx: RenderContext): { subject: string; text: string[] } {
  const built = template.build(data, mailWords(ctx.language ?? ctx.brand.language), ctx.brand);
  return { subject: built.subject, text: blockText(built.blocks).split("\n\n") };
}

export function render<D>(template: Template<D>, data: D, ctx: RenderContext): Rendered {
  const fromTendline = ctx.asTendline ?? template.fromTendline ?? false;
  const words = mailWords(ctx.language ?? ctx.brand.language);
  // The words may name the agency; the look is Tendline's when Tendline sends it.
  const built = template.build(data, words, ctx.brand);
  const brand = fromTendline ? TENDLINE_BRAND : ctx.brand;
  let n = 0;
  const id: Ids = () => `n${++n}`;
  const c = brand.light;
  const doc: EmailDocument = {
    version: "1",
    subject: built.subject,
    preheader: built.preheader,
    root: {
      id: id(),
      kind: "body",
      width: WIDTH,
      bg: c.canvas,
      contentBg: c.canvas,
      fontFamily: brand.font,
      colorScheme: "light dark",
      children: [section(id, c.card, [spacer(id, 16), ...cardNodes(built.blocks, brand, id)], { x: 36, y: 16 }, GUTTER)],
    },
  };
  const text = [
    blockText(built.blocks),
    ...(template.audience === "family" && brand.crisisLine ? [`${words.frame.crisis} ${brand.crisisLine}`] : []),
    footerLines(brand, built.why, words, fromTendline).join("\n"),
  ].join("\n\n");
  return {
    subject: built.subject,
    preheader: built.preheader,
    html: toEmailHtml(doc, { frame: frame(brand, { audience: template.audience, fromTendline, why: built.why, badge: built.badge ?? null }, words, id), head: { css: headCss(brand) } }),
    text: `${text}\n`,
  };
}

/** A person's language as email speaks it: English or Spanish, else null for the agency's default. */
export function mailLanguage(code: string | null | undefined): Lang | null {
  return code === "en" || code === "es" ? code : null;
}

export interface SendOptions {
  to: string;
  brand: MailBrand;
  /** The reader's own language; the agency's default when they have none. */
  language?: Lang | null;
  /** Where a reply goes; the agency's support address when not given. */
  replyTo?: string | undefined;
  attachments?: EmailAttachment[] | undefined;
  asTendline?: boolean;
}

/** Renders the template and sends it from the agency. */
/** What a failed send is logged as: the error's code or kind, never its message, which can hold the address. */
function failureCode(e: unknown): string {
  const code = (e as { code?: unknown } | null)?.code;
  if (typeof code === "string" || typeof code === "number") return String(code);
  return e instanceof Error ? e.name : "unknown";
}

/**
 * Renders a template and sends it (PLAT-10). Never throws: a failure is logged
 * as one line with the template and the error's code, never the address or
 * the words (no PHI in logs), and the answer is false. The caller decides what
 * a failure means, such as telling the user or trying again later.
 */
export async function sendMail<D>(email: EmailAdapter, template: Template<D>, data: D, o: SendOptions): Promise<boolean> {
  try {
    const m = render(template, data, { brand: o.brand, language: o.language ?? null, ...(o.asTendline === undefined ? {} : { asTendline: o.asTendline }) });
    const fromTendline = o.asTendline ?? template.fromTendline ?? false;
    await email.send({
      to: o.to,
      fromName: fromTendline ? "Tendline" : o.brand.name,
      replyTo: o.replyTo ?? (fromTendline ? undefined : (o.brand.replyTo ?? undefined)),
      subject: m.subject,
      text: m.text,
      html: m.html,
      attachments: o.attachments,
    });
    return true;
  } catch (e) {
    process.stderr.write(`mail: ${template.id} not sent (${failureCode(e)})\n`);
    return false;
  }
}
