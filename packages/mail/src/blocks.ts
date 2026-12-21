// The parts every email is made of (PLAT-10, D-38), from the "Tendline emails"
// design canvas. Each block becomes Silica email nodes for the HTML and lines
// for the plain-text twin, so the two always say the same thing.
//
// Text is written as `html` nodes with a class on each element: the class is
// what the dark-mode rules in the head reach, and Silica's own text node
// carries none. Silica draws the section, button and spacer.
import type { ButtonNode, LayoutChild, SpacerNode } from "@wizeworks/silicaui-builder/email";
import type { MailBrand } from "./brand.ts";

export type Block =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string; muted?: boolean }
  /** A real sequence of steps, numbered. */
  | { kind: "steps"; items: string[] }
  /** A code or reference shown large, with a short note beside it. */
  | { kind: "ticket"; value: string; note: string }
  /** A short date or deadline chip and one line. */
  | { kind: "callout"; chip: string; text: string; tone: "info" | "warning" }
  /** Label and value pairs. */
  | { kind: "rows"; rows: Array<[label: string, value: string]> }
  /**
   * Something to copy into another system, as a DNS record: a title, then each
   * label above its value. Values are monospace, left-aligned and on their own
   * line, and a long one breaks anywhere so it copies as one string.
   */
  | { kind: "record"; title: string; fields: Array<{ label: string; value: string }> }
  /** A list where each line has a title and a sentence under it. */
  | { kind: "items"; items: Array<{ title: string; text: string }> }
  /** The one primary action. */
  | { kind: "button"; label: string; href: string };

export const MONO = "'DM Mono', ui-monospace, Menlo, Consolas, monospace";

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Gives each node an id unique within one email. */
export type Ids = () => string;

export function spacer(id: Ids, height: number): SpacerNode {
  return { id: id(), kind: "spacer", height };
}

export function html(id: Ids, markup: string): LayoutChild {
  return { id: id(), kind: "html", html: markup };
}

const TABLE = `role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"`;

function nodes(b: Block, brand: MailBrand, id: Ids): LayoutChild[] {
  const c = brand.light;
  switch (b.kind) {
    case "heading":
      return [html(id, `<h1 class="tl-text" style="margin:0;font-size:28px;line-height:34px;font-weight:600;color:${c.text}">${esc(b.text)}</h1>`)];
    case "paragraph":
      return [html(id, `<p class="${b.muted ? "tl-muted" : "tl-text"}" style="margin:0;font-size:16px;line-height:25px;color:${b.muted ? c.muted : c.text}">${esc(b.text)}</p>`)];
    case "steps":
      return [
        html(
          id,
          `<table ${TABLE}>${b.items
            .map(
              (item, i) =>
                `<tr><td width="34" valign="top" style="padding:0 0 10px"><div class="tl-tint tl-ontint" style="width:22px;height:22px;line-height:22px;border-radius:11px;background:${c.tint};color:${c.onTint};font-size:13px;font-weight:700;text-align:center">${i + 1}</div></td><td class="tl-text" valign="top" style="padding:0 0 10px;font-size:16px;line-height:22px;color:${c.text}">${esc(item)}</td></tr>`,
            )
            .join("")}</table>`,
        ),
      ];
    case "ticket":
      return [
        html(
          id,
          `<table ${TABLE} class="tl-tint" style="background:${c.tint};border-radius:14px;border-collapse:separate"><tr><td class="tl-stack" style="padding:22px 24px"><span class="tl-text" style="font-family:${MONO};font-size:33px;line-height:40px;font-weight:500;letter-spacing:0.12em;color:${c.text}">${esc(b.value)}</span></td><td width="150" class="tl-ontint tl-stack tl-dash" style="padding:18px;border-left:2px dashed rgba(0,0,0,0.15);font-size:13px;line-height:19px;color:${c.onTint}">${esc(b.note)}</td></tr></table>`,
        ),
      ];
    case "callout": {
      const [bg, fg, cls, on] = b.tone === "warning" ? [c.warnTint, c.onWarnTint, "tl-warn", "tl-onwarn"] : [c.tint, c.onTint, "tl-tint", "tl-ontint"];
      return [
        html(
          id,
          `<table ${TABLE} class="${cls}" style="background:${bg};border-radius:12px;border-collapse:separate"><tr><td width="1" style="padding:16px 0 16px 18px;white-space:nowrap"><span class="tl-chip ${on}" style="font-family:${MONO};font-size:13px;font-weight:500;padding:4px 8px;border-radius:6px;background:${c.card};color:${fg}">${esc(b.chip)}</span></td><td class="${on}" style="padding:16px 18px 16px 14px;font-size:16px;line-height:22px;color:${fg}">${esc(b.text)}</td></tr></table>`,
        ),
      ];
    }
    case "rows":
      return [
        html(
          id,
          `<table ${TABLE} class="tl-line" style="border-top:1px solid ${c.line}">${b.rows
            .map(
              ([label, value]) =>
                `<tr><td class="tl-muted tl-line" style="padding:12px 0;border-bottom:1px solid ${c.line};font-size:16px;color:${c.muted}">${esc(label)}</td><td class="tl-text tl-line" align="right" style="padding:12px 0;border-bottom:1px solid ${c.line};font-size:16px;font-weight:600;color:${c.text}">${esc(value)}</td></tr>`,
            )
            .join("")}</table>`,
        ),
      ];
    case "record":
      return [
        html(
          id,
          `<table ${TABLE} class="tl-line" style="border:1px solid ${c.line};border-radius:12px;border-collapse:separate"><tr><td style="padding:16px 18px"><p class="tl-muted" style="margin:0 0 12px;font-size:13px;line-height:19px;font-weight:600;color:${c.muted}">${esc(b.title)}</p>${b.fields
            .map(
              (f, i) =>
                `<p class="tl-muted" style="margin:0;font-size:13px;line-height:19px;color:${c.muted}">${esc(f.label)}</p><p class="tl-text" style="margin:0 0 ${i === b.fields.length - 1 ? 0 : 12}px;font-family:${MONO};font-size:16px;line-height:22px;color:${c.text};word-break:break-all;overflow-wrap:anywhere">${esc(f.value)}</p>`,
            )
            .join("")}</td></tr></table>`,
        ),
      ];
    case "items":
      return [
        html(
          id,
          `<table ${TABLE} class="tl-line" style="border-top:1px solid ${c.line}">${b.items
            .map(
              (i) =>
                `<tr><td class="tl-line" style="padding:14px 0;border-bottom:1px solid ${c.line}"><p class="tl-text" style="margin:0;font-size:16px;line-height:22px;font-weight:600;color:${c.text}">${esc(i.title)}</p><p class="tl-muted" style="margin:4px 0 0;font-size:16px;line-height:25px;color:${c.muted}">${esc(i.text)}</p></td></tr>`,
            )
            .join("")}</table>`,
        ),
      ];
    case "button": {
      const button: ButtonNode = {
        id: id(),
        kind: "button",
        label: b.label,
        href: b.href,
        variant: "filled",
        bg: c.primary,
        color: c.onPrimary,
        radius: 8,
        align: "left",
        paddingX: 26,
        paddingY: 14,
      };
      return [button];
    }
  }
}

/** The card's children: the blocks with 20 px between them. */
export function cardNodes(blocks: Block[], brand: MailBrand, id: Ids): LayoutChild[] {
  return blocks.flatMap((b, i) => [...(i ? [spacer(id, 20)] : []), ...nodes(b, brand, id)]);
}

/** The plain-text twin of the blocks. */
export function blockText(blocks: Block[]): string {
  return blocks
    .map((b) => {
      switch (b.kind) {
        case "heading":
        case "paragraph":
          return b.text;
        case "steps":
          return b.items.map((item, i) => `${i + 1}. ${item}`).join("\n");
        case "ticket":
          return `${b.value}\n${b.note}`;
        case "callout":
          return `${b.chip}: ${b.text}`;
        case "rows":
          return b.rows.map(([label, value]) => `${label}: ${value}`).join("\n");
        case "record":
          // Each value on its own line, so a reader copies it whole.
          return [b.title, ...b.fields.map((f) => `${f.label}:\n${f.value}`)].join("\n");
        case "items":
          return b.items.map((i) => `${i.title}\n${i.text}`).join("\n\n");
        case "button":
          return `${b.label}:\n${b.href}`;
      }
    })
    .join("\n\n");
}
