// PORTAL-04: a shift in words, the same on the roster, the shift's page and the confirm.
import type { PortalShift } from "@tendline/contracts";
import type { Lang, PortalWords } from "@tendline/i18n";
import { clock, label, weekday } from "@/lib/format";

/** "Mon, December 14", "7:00 AM" and "3:00 PM", or "7:00 AM (next day)" for an end past midnight. */
export function shiftWhen(s: Pick<PortalShift, "start" | "end">, lang: Lang, t: PortalWords) {
  const end = clock(s.end.time, lang);
  return {
    day: label(weekday(s.start.day, lang), lang),
    from: clock(s.start.time, lang),
    to: s.end.day === s.start.day ? end : `${end} (${t.nextDay})`,
  };
}

/** What a screen reader says for a shift: "Kou Xiong, Mon, December 14, 7:00 AM to 3:00 PM". */
export function shiftName(s: Pick<PortalShift, "name" | "start" | "end">, lang: Lang, t: PortalWords): string {
  const w = shiftWhen(s, lang, t);
  return t.shiftName(s.name, w.day, w.from, w.to);
}
