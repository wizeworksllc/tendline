// PORTAL-04: a shift in words, the same on the roster, the shift's page and the confirm.
import type { PortalShift } from "@tendline/contracts";
import type { Lang, PortalWords } from "@tendline/i18n";
import { clock, label, shortClock, weekday } from "@/lib/format";

/** "Mon, December 14", "7:00 AM" and "3:00 PM", or "7:00 AM (next day)" for an end past midnight. */
export function shiftWhen(s: Pick<PortalShift, "start" | "end">, lang: Lang, t: PortalWords) {
  const end = clock(s.end.time, lang);
  return {
    day: label(weekday(s.start.day, lang), lang),
    from: clock(s.start.time, lang),
    to: s.end.day === s.start.day ? end : `${end} (${t.nextDay})`,
  };
}

/**
 * A shift's times in a narrow cell (the Week grid, a Day timeline bar): "11 PM" and "7 AM", and whether the end is
 * the next day, which the cell marks with a moon. The full times are in the link's name (`shiftName`).
 */
export function shortWhen(s: Pick<PortalShift, "start" | "end">, lang: Lang) {
  return { from: shortClock(s.start.time, lang), to: shortClock(s.end.time, lang), nextDay: s.end.day !== s.start.day };
}

/** "Itzel" from "Itzel Navarro": a name in a Month day, where the full name is the link's name. */
export const firstName = (name: string) => name.trim().split(/\s+/, 1)[0]!;

/** What a screen reader says for a shift: "Kou Xiong, Mon, December 14, 7:00 AM to 3:00 PM". */
export function shiftName(s: Pick<PortalShift, "name" | "start" | "end">, lang: Lang, t: PortalWords): string {
  const w = shiftWhen(s, lang, t);
  return t.shiftName(s.name, w.day, w.from, w.to);
}
