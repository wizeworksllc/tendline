// One email from a template, its data and the agency (PLAT-10, D-38): the
// subject, the preheader, the HTML and its plain-text twin. The agency frame
// (header band, card edges, footer) is composed around the card by Silica, so
// a preview and a real send come out the same.
import { toEmailHtml, type EmailDocument, type EmailFrame, type LayoutChild, type SectionNode } from "@wizeworks/silicaui-builder/email";
import { mailWords, type Lang, type MailWords } from "@tendline/i18n";
import type { EmailAdapter, EmailAttachment } from "@tendline/adapter-email";
import type { MailBrand, MailColors } from "./brand.ts";
import { blockText, cardNodes, esc, html, spacer, type Block, type Ids } from "./blocks.ts";

/** Who reads it. Family mail carries the agency's crisis line. */
export type Audience = "family" | "staff" | "partner";

export interface Built {
  subject: string;
  preheader: string;
  blocks: Block[];
  /** Why this person got the email, at its foot. */
  why: string;
}

export interface Template<D> {
  id: string;
  audience: Audience;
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

function band(brand: MailBrand): string {
  const c = brand.light;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${c.primary};border-radius:16px 16px 0 0;border-collapse:separate"><tr><td class="tl-band" style="padding:20px 36px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="32" height="32" align="center" style="width:32px;height:32px;border-radius:8px;background:rgba(255,255,255,0.18);color:${c.onPrimary};font-size:13px;font-weight:700">${esc(brand.initials)}</td><td style="padding-left:12px;color:${c.onPrimary};font-size:19px;font-weight:600">${esc(brand.name)}</td></tr></table></td></tr></table>`;
}

function cardEnd(c: MailColors): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="tl-card" height="18" style="height:18px;background:${c.card};border-radius:0 0 16px 16px;font-size:0;line-height:0">&nbsp;</td></tr></table>`;
}

function footerLines(brand: MailBrand, why: string, words: MailWords): string[] {
  return [why, [brand.name, brand.address].filter(Boolean).join(", "), ...(brand.phone ? [brand.phone] : []), words.frame.poweredBy];
}

function frame(brand: MailBrand, audience: Audience, why: string, words: MailWords, id: Ids): EmailFrame {
  const c = brand.light;
  const crisis =
    audience === "family" && brand.crisisLine
      ? [
          html(
            id,
            `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="tl-card tl-line" style="background:${c.card};border:1px solid ${c.line};border-radius:12px;border-collapse:separate"><tr><td class="tl-text" style="padding:14px 18px;font-size:14px;line-height:20px;color:${c.text}">${esc(words.frame.crisis)}</td><td class="tl-text" align="right" style="padding:14px 18px;font-size:14px;font-weight:600;white-space:nowrap;color:${c.text}">${esc(brand.crisisLine)}</td></tr></table>`,
          ),
          spacer(id, 14),
        ]
      : [];
  const lines = footerLines(brand, why, words).map((line) =>
    html(id, `<p class="tl-muted" style="margin:0 0 6px;font-size:13px;line-height:19px;color:${c.muted}">${esc(line)}</p>`),
  );
  return {
    label: "Agency frame",
    header: [section(id, c.canvas, [spacer(id, 32)], { x: 0, y: 0 }), section(id, c.canvas, [html(id, band(brand))], { x: 0, y: 0 }, GUTTER)],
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
}`;
}

export function render<D>(template: Template<D>, data: D, ctx: { brand: MailBrand; language?: Lang | null }): Rendered {
  const { brand } = ctx;
  const words = mailWords(ctx.language ?? brand.language);
  const built = template.build(data, words, brand);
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
    footerLines(brand, built.why, words).join("\n"),
  ].join("\n\n");
  return {
    subject: built.subject,
    preheader: built.preheader,
    html: toEmailHtml(doc, { frame: frame(brand, template.audience, built.why, words, id), head: { css: headCss(brand) } }),
    text: `${text}\n`,
  };
}

export interface SendOptions {
  to: string;
  brand: MailBrand;
  /** The reader's own language; the agency's default when they have none. */
  language?: Lang | null;
  replyTo?: string | undefined;
  attachments?: EmailAttachment[] | undefined;
}

/** Renders the template and sends it from the agency. */
export async function sendMail<D>(email: EmailAdapter, template: Template<D>, data: D, o: SendOptions): Promise<void> {
  const m = render(template, data, { brand: o.brand, language: o.language ?? null });
  await email.send({ to: o.to, fromName: o.brand.name, replyTo: o.replyTo, subject: m.subject, text: m.text, html: m.html, attachments: o.attachments });
}
