// Words for the referral screens (REF-04, REF-05): how the 24-hour clock
// stands, and how long an answer took. In the reader's language (NAV-12).
import { REFERRAL_WARN_HOURS, type LocalTime, type ReferralSummary } from "@tendline/contracts";
import { staffFormat, staffWords, type Lang } from "@tendline/i18n";
import { duration, shiftDay } from "./visits";

/** Hours past which a span reads in days: "Overdue by 5 days", not "120 h" (DASH-02). */
export const DAYS_FROM_HOURS = 48;

/** "5 days" from two days up, "22 h" from three hours, "2 h 15 min" below, so the last hours read exactly. */
export const left = (minutes: number, lang: Lang) =>
  minutes >= DAYS_FROM_HOURS * 60
    ? staffFormat(lang).days(Math.floor(minutes / (24 * 60)))
    : minutes >= 180
      ? `${Math.floor(minutes / 60)}\u00a0h`
      : duration(Math.max(1, minutes));

export type ClockTone = "overdue" | "soon" | "running" | "answered" | "late";
export type ClockFields = Pick<ReferralSummary, "status" | "minutesLeft" | "receivedAt" | "respondBy" | "respondedAt" | "answeredInMinutes" | "answeredLateMinutes">;

/** REF-04: where the clock stands. Amber under the warning hours, red once overdue. */
export function clockState(r: ClockFields, lang: Lang): { text: string; tone: ClockTone } {
  const w = staffWords(lang).shared.referral;
  if (r.respondedAt) {
    const took = r.answeredInMinutes ?? 0;
    const late = r.answeredLateMinutes ?? 0;
    return late > 0 ? { text: w.answeredLate(left(took, lang), left(late, lang)), tone: "late" } : { text: w.answered(left(took, lang)), tone: "answered" };
  }
  const m = r.minutesLeft ?? 0;
  if (m < 0) return { text: w.overdue(left(-m, lang)), tone: "overdue" };
  return { text: w.left(left(m, lang)), tone: m < REFERRAL_WARN_HOURS * 60 ? "soon" : "running" };
}

/** "Adrian M.": the table's short form of a name. */
export const shortName = (r: { firstName: string; lastName: string }) => `${r.firstName} ${r.lastName.slice(0, 1)}.`;

/** "7:41 AM tomorrow", "Mon, Dec 14, 3:00 PM": when the answer is due. */
export function dueText(t: LocalTime, today: string, lang: Lang): string {
  const w = staffWords(lang).shared.when;
  const f = staffFormat(lang);
  // Exactly midnight is the end of the day before: "Tue, Dec 15, 12:00 AM" reads as Tuesday.
  if (t.time === "00:00") {
    const before = shiftDay(t.day, -1);
    if (before === today) return w.endOfToday;
    if (before === shiftDay(today, 1)) return w.endOfTomorrow;
    return w.endOf(f.shortDay(before));
  }
  if (t.day === today) return w.timeToday(f.clock(t.time));
  if (t.day === shiftDay(today, 1)) return w.timeTomorrow(f.clock(t.time));
  return `${f.shortDay(t.day)}, ${f.clock(t.time)}`;
}

/**
 * DASH-02 D-62: the links of Today's "Referrals on the clock". One link per list:
 * when every referral on the clock is late, "See all" opens the late list and no
 * second line says the same; when only some are, "See all" opens the queue and
 * one short line opens the late ones.
 */
export function clockLinks(onClock: number, late: number): { all: string | null; late: string | null } {
  if (!onClock) return { all: null, late: null };
  const allLate = late > 0 && late === onClock;
  return { all: allLate ? "/referrals?due=late" : "/referrals", late: late > 0 && !allLate ? "/referrals?due=late" : null };
}
