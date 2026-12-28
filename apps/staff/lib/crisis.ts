// Words for the crisis line screens (CRISIS-01 to CRISIS-04): when a shift or
// a call was, and where a follow-up stands. In the reader's language (NAV-12).
import type { CrisisCall, LocalTime, OnCallShift } from "@tendline/contracts";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";
import { monthDay, shiftDay, weekdayShort } from "./visits";

/** "8 AM", "11:30 PM": whole hours without the minutes. */
export const hour = (time: string, lang: Lang) => staffFormat(lang).clock(time).replace(":00", "");

/** When a shift ends: "8 PM" today, "Mon 8 AM" on another day. */
export const until = (end: LocalTime, today: string, lang: Lang) => (end.day === today ? hour(end.time, lang) : at(end, lang));

/** "Mon 8 AM". */
export const at = (t: LocalTime, lang: Lang) => `${weekdayShort(t.day, lang)} ${hour(t.time, lang)}`;

/**
 * "Mon 8 AM – Tue 8 AM". A shift that started before `from` (the week shown)
 * names its date in place of the weekday, which would read as this week's:
 * "Dec 4, 8 AM – Mon 8 AM".
 */
export const span = (s: { start: LocalTime; end: LocalTime }, lang: Lang, from?: string) =>
  staffWords(lang).shared.crisis.span(startOf(s, lang, from), at(s.end, lang));

/** "Mon 8 AM", or "Dec 4, 8 AM" for a shift that started before `from`. */
const startOf = (s: { start: LocalTime }, lang: Lang, from?: string) =>
  from && s.start.day < from ? `${monthDay(s.start.day, lang)}, ${hour(s.start.time, lang)}` : at(s.start, lang);

/**
 * CRISIS-01: a shift as two set lines for a roster card, so every card breaks
 * in the same place: ["Mon 8 AM", "to Tue 8 AM"], or ["Dec 4, 8 AM", "to Mon 8 AM"]
 * for a shift that started before `from`.
 */
export const spanLines = (s: { start: LocalTime; end: LocalTime }, lang: Lang, from?: string): [string, string] => [
  startOf(s, lang, from),
  staffWords(lang).shared.crisis.until(at(s.end, lang)),
];

/**
 * CRISIS-01: where a phone's roster starts: the first slot not yet over (the
 * shift on now, or the next one), or the first of a week that is all past.
 */
export function phoneStart(slots: { end: LocalTime }[], now: LocalTime): number {
  const t = `${now.day}T${now.time}`;
  const i = slots.findIndex((s) => `${s.end.day}T${s.end.time}` > t);
  return i < 0 ? 0 : i;
}

/** "8 PM today", "8 AM tomorrow", or "Sat 8 AM" further out. */
export function soon(t: LocalTime, today: string, lang: Lang): string {
  const w = staffWords(lang).shared.when;
  if (t.day === today) return w.timeToday(hour(t.time, lang));
  if (t.day === shiftDay(today, 1)) return w.timeTomorrow(hour(t.time, lang));
  return at(t, lang);
}

/** "Dec 7 to 13", or "Nov 30 to Dec 6" across months. */
export function weekLabel(monday: string, lang: Lang): string {
  const w = staffWords(lang).shared.crisis;
  const sunday = shiftDay(monday, 6);
  if (monday.slice(0, 7) === sunday.slice(0, 7)) {
    return w.weekSameMonth(staffFormat(lang).monthShort(monday.slice(0, 7)), String(Number(monday.slice(8))), String(Number(sunday.slice(8))));
  }
  return w.weekTwoMonths(monthDay(monday, lang), monthDay(sunday, lang));
}

/** "Handoffs at 8 AM" when every shift starts at the same time, else null. */
export function handoffs(shifts: OnCallShift[], lang: Lang): string | null {
  const times = new Set(shifts.map((s) => s.start.time));
  return shifts.length > 1 && times.size === 1 ? staffWords(lang).shared.crisis.handoffs(hour([...times][0]!, lang)) : null;
}

/** "Today, 11:42 PM", "Yesterday, 6:15 PM", "Sat, Dec 5, 2:03 AM". */
export function received(t: LocalTime, today: string, lang: Lang): string {
  const w = staffWords(lang).shared.when;
  const f = staffFormat(lang);
  const time = f.clock(t.time);
  if (t.day === today) return w.today(time);
  if (t.day === shiftDay(today, -1)) return w.yesterday(time);
  // It starts its line or heading, so a Spanish weekday takes a capital (NAV-12).
  return f.label(`${f.shortDay(t.day)}, ${time}`);
}

/**
 * CRISIS-04, D-62: a call's follow-up as a one- or two-word badge ("Visit",
 * "Task done") and, apart from it, the person it is assigned to. Null when
 * there is none.
 */
export function followUpBadge(f: Omit<CrisisCall["followUp"], "taskId">, lang: Lang): { text: string; tone: Tone; who: string | null } | null {
  if (f.kind === "none") return null;
  const kind = terms(lang).followUpKind[f.kind];
  return f.doneOn
    ? { text: staffWords(lang).shared.crisis.done(kind), tone: "ok", who: f.staff?.name ?? null }
    : { text: kind, tone: "warning", who: f.staff?.name ?? null };
}

/** Where a call's follow-up stands, as words and a tone; null when there is none. */
export function followUpState(f: Omit<CrisisCall["followUp"], "taskId">, lang: Lang): { text: string; tone: Tone } | null {
  if (f.kind === "none") return null;
  const kind = terms(lang).followUpKind[f.kind];
  if (f.doneOn) return { text: staffWords(lang).shared.crisis.done(kind), tone: "ok" };
  return { text: f.staff ? `${kind}, ${f.staff.name}` : kind, tone: "warning" };
}

/**
 * CRISIS-01: how many roster cards share a row, by the roster's own width.
 * Wide (from 56rem: 1280 and up): the whole week in one even row. Middle (from
 * 32rem: a 1024 screen): two or three to a row, never a lone card on its own
 * row. Narrow (a phone): one under another. Literal class names, so Tailwind
 * finds them.
 */
const ROSTER_WIDE = ["", "@4xl:grid-cols-1", "@4xl:grid-cols-2", "@4xl:grid-cols-3", "@4xl:grid-cols-4", "@4xl:grid-cols-5", "@4xl:grid-cols-6", "@4xl:grid-cols-7"]; // slop-ok: Tailwind class names by card count, not words for people
const ROSTER_MIDDLE = ["", "@lg:grid-cols-1", "@lg:grid-cols-2", "@lg:grid-cols-3", "@lg:grid-cols-2", "@lg:grid-cols-3", "@lg:grid-cols-3", "@lg:grid-cols-4"]; // slop-ok: Tailwind class names by card count, not words for people
export const rosterColumns = (n: number) => {
  const i = Math.min(Math.max(n, 1), 7);
  return `grid grid-cols-1 gap-3 ${ROSTER_MIDDLE[i]} ${ROSTER_WIDE[i]}`;
};
