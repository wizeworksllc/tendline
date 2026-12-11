// The agency as its emails show it (PLAT-10, D-38): its name, colours and the
// lines at the foot of every message. Mail clients cannot read CSS variables,
// so every colour here is a literal hex worked out from the agency's theme.
import type { Lang } from "@tendline/i18n";

/** What an email needs from the agency's branding and its General settings. */
export interface BrandInput {
  displayName: string;
  shortName: string | null;
  /** A Silica theme, as stored: `tokens` holds `--color-*` values, `fonts.sans.family` the face. */
  theme: Record<string, unknown>;
  defaultLanguage: Lang;
  crisisLineNumber: string | null;
  supportPhone: string | null;
  /** Where replies to the agency's mail go. */
  supportEmail: string | null;
  /** From Settings > General. */
  mainPhone: string | null;
  mailingAddress: string | null;
}

export interface MailColors {
  canvas: string;
  card: string;
  line: string;
  text: string;
  muted: string;
  primary: string;
  onPrimary: string;
  /** A wash of the primary colour, and the text that reads on it. */
  tint: string;
  onTint: string;
  warnTint: string;
  onWarnTint: string;
}

export interface MailBrand {
  name: string;
  /** Up to two letters for the mark in the header band. */
  initials: string;
  language: Lang;
  crisisLine: string | null;
  phone: string | null;
  address: string | null;
  replyTo: string | null;
  font: string;
  light: MailColors;
  /** Apple Mail and Outlook for Mac switch to these in dark mode; Gmail inverts on its own. */
  dark: MailColors;
}

/** Tendline's own tokens (packages/ui/src/tokens/tendline.css), for an agency that has not set its own. */
const TENDLINE = {
  "--color-base-100": "#FFFFFF",
  "--color-base-200": "#F5F4F1",
  "--color-base-300": "#E4E2DD",
  "--color-base-content": "#2B2B2E",
  "--color-primary": "#3D5AFE",
  "--color-primary-content": "#FFFFFF",
  "--color-secondary": "#6B6B70",
  "--color-warning": "#8A5300",
} as const;

type Token = keyof typeof TENDLINE;

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function full(hex: string): string {
  const h = hex.slice(1);
  return `#${(h.length === 3 ? [...h].map((c) => c + c).join("") : h).toUpperCase()}`;
}

/**
 * The agency's colour for a token. A theme may hold any CSS colour, and an
 * email can only carry hex: a token that is not hex keeps Tendline's colour so
 * the mail still goes out.
 */
function token(tokens: unknown, name: Token): string {
  const v = field(tokens, name);
  return typeof v === "string" && HEX.test(v.trim()) ? full(v.trim()) : TENDLINE[name];
}

/** One key of a stored JSON object, or undefined. */
function field(o: unknown, key: string): unknown {
  return o && typeof o === "object" ? (o as Record<string, unknown>)[key] : undefined;
}

/** `a` moved toward `b` by `t` (0 to 1). */
function mix(a: string, b: string, t: number): string {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const out = [0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t));
  return `#${out.map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

function initialsOf(name: string): string {
  const letters = name.replace(/[^\p{L}\p{N}\s]/gu, "").split(/\s+/).filter(Boolean);
  const two = letters.length === 1 ? letters[0]!.slice(0, 2) : letters.slice(0, 2).map((w) => w[0]).join("");
  return two.toUpperCase();
}

function familyOf(theme: Record<string, unknown>): string {
  const family = field(field(field(theme, "fonts"), "sans"), "family");
  return typeof family === "string" && family.trim() ? family : "DM Sans";
}

export function mailBrand(b: BrandInput): MailBrand {
  const t = b.theme.tokens;
  const primary = token(t, "--color-primary");
  const warning = token(t, "--color-warning");
  const card = token(t, "--color-base-100");
  const darkCard = "#2B2B2E";
  return {
    name: b.displayName,
    // "T&K" reads as TK; a one-word name gives its first two letters.
    initials: initialsOf((b.shortName ?? b.displayName).replace(/&/g, " ")),
    language: b.defaultLanguage,
    crisisLine: b.crisisLineNumber,
    phone: b.mainPhone ?? b.supportPhone,
    address: b.mailingAddress,
    replyTo: b.supportEmail,
    // Apple Mail shows the agency's face when the reader has it; Gmail and Outlook use Arial.
    font: `'${familyOf(b.theme).replace(/['"]/g, "")}', Arial, sans-serif`,
    light: {
      canvas: token(t, "--color-base-200"),
      card,
      line: token(t, "--color-base-300"),
      text: token(t, "--color-base-content"),
      muted: token(t, "--color-secondary"),
      primary,
      onPrimary: token(t, "--color-primary-content"),
      tint: mix(primary, card, 0.88),
      onTint: mix(primary, "#000000", 0.2),
      warnTint: mix(warning, card, 0.88),
      onWarnTint: warning,
    },
    dark: {
      canvas: "#1C1C1F",
      card: darkCard,
      line: "#3A3A3E",
      text: "#F1F0EC",
      muted: "#A5A5AA",
      primary,
      onPrimary: token(t, "--color-primary-content"),
      tint: mix(primary, darkCard, 0.7),
      onTint: mix(primary, "#FFFFFF", 0.75),
      warnTint: mix(warning, darkCard, 0.7),
      onWarnTint: mix(warning, "#FFFFFF", 0.75),
    },
  };
}
