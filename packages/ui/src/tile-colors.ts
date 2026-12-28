import { contrastRatio, ON_PRIMARY_TEXT } from "@tendline/contracts";

/** What a tile's text must reach on its colour: above the 4.5 minimum, so a small line under a number reads well. */
const READS = 5.5;

const channels = (hex: string): number[] => {
  const h = hex.trim().slice(1);
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  return [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16));
};
const isHex = (c: string) => contrastRatio(c, "#ffffff") !== null;

/** `share` of colour `a`, the rest `b`. Both are hex. */
function mix(a: string, share: number, b: string): string {
  const to = channels(b);
  return `#${channels(a).map((v, i) => Math.round(v * share + to[i]! * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
}

/** White or near-black, whichever reads better on the colour. */
const textOn = (color: string) => [...ON_PRIMARY_TEXT].sort((a, b) => contrastRatio(color, b)! - contrastRatio(color, a)!)[0]!;

/** The colour itself, made darker until it reads on `under`. */
function darkEnough(color: string, under: string): string {
  for (let share = 1; share > 0; share -= 0.05) {
    const c = mix(color, share, "#000000");
    if (contrastRatio(c, under)! >= READS) return c;
  }
  return ON_PRIMARY_TEXT[1];
}

/**
 * D-168: the colours of the number tiles and the visits on a calendar, worked out from the agency's own two colours.
 * The main colour is the large tile, booked and done; the accent is what is happening now. An agency with no accent
 * gets a darker main colour, never Tendline's blue. Late, short and over are not here: they are the same for every
 * agency. Null when the main colour is not hex: tendline.css then mixes them in the browser.
 */
export function tileColors(primary: string, primaryContent: string, accent?: string): Record<string, string> | null {
  if (!isHex(primary)) return null;
  const now = accent && isHex(accent) ? accent : mix(primary, 0.55, "#000000");
  const step = mix(primary, 0.16, "#ffffff");
  const approved = mix(primary, 0.34, "#ffffff");
  const lightText = isHex(primaryContent) && contrastRatio(primaryContent, "#000000")! > contrastRatio(primaryContent, "#ffffff")!;
  return {
    "--tile-main": primary,
    "--tile-main-content": primaryContent,
    // A button on the large tile moves away from its text, so the text keeps reading.
    "--tile-main-soft": lightText ? mix(primary, 0.82, "#000000") : mix(primary, 0.65, "#ffffff"),
    "--tile-main-text": darkEnough(primary, "#ffffff"),
    "--tile-step": step,
    "--tile-step-content": darkEnough(primary, step),
    "--tile-approved": approved,
    "--tile-approved-content": darkEnough(primary, approved),
    "--tile-now": now,
    "--tile-now-content": textOn(now),
  };
}
