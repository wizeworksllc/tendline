import type { Authorization, ClientOverview } from "@tendline/contracts";
import { staffFormat, staffWords, type Lang } from "@tendline/i18n";
import { daysUntil } from "./format";

/** Days before an authorization ends when the office is told to ask for a renewal. */
export const RENEW_WITHIN_DAYS = 30;

/** The calendar day `days` after `isoDay`. */
function addDays(isoDay: string, days: number): string {
  const d = new Date(`${isoDay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * AUTH-06: say when an active authorization needs a renewal, in words that
 * match where it stands:
 * - its units are used up (or more were used): ask now;
 * - at the current pace its units run out before it ends: say about when;
 * - it ends within 30 days: say when, and how much is left.
 * Null when none of these is true.
 */
export function renewalNote(a: Authorization, pace: ClientOverview["pace"], today: string, lang: Lang): string | null {
  if (a.status !== "active") return null;
  const w = staffWords(lang).clients.record;
  const f = staffFormat(lang);
  const left = a.unitsAuthorized - a.unitsUsed;
  if (left <= 0) return w.usedUp(a.number, left < 0 ? f.units(-left, a.service.unit) : null);
  const days = daysUntil(a.endDate, today);
  const perWeek = pace?.authorizationId === a.id ? pace.unitsPerWeek : 0;
  const daysOfUnits = perWeek > 0 ? Math.floor((left / perWeek) * 7) : Infinity;
  if (daysOfUnits < days) return w.runsOut(a.number, f.dateShort(addDays(today, daysOfUnits)), f.dateShort(a.endDate));
  if (days > RENEW_WITHIN_DAYS) return null;
  return w.endsSoon(a.number, f.dateShort(a.endDate), f.units(left, a.service.unit), left === 1, perWeek > 0 ? f.units(perWeek, a.service.unit) : null);
}
