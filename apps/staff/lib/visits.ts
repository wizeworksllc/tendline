// Words and numbers for visit screens (VISIT-01, VISIT-04), in the reader's
// language (NAV-12).
import type { LocalTime, ServiceUnit, VisitFlag, VisitSummary } from "@tendline/contracts";
import { LOCALES, staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";
import { otherYear } from "./format";

/** "09:04" as "9:04 AM". English only: screens use f.clock (NAV-12). */
export function clock(time: string): string {
  const [h, m] = time.split(":").map(Number) as [number, number];
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "9:00–10:30 AM", or "11:30 AM–1:00 PM" across noon. English only: screens use f.clockRange (NAV-12). */
export function clockRange(start: string, end: string): string {
  const a = clock(start);
  const b = clock(end);
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)}–${b}` : `${a}–${b}`;
}

/** "1 h 27 min", "55 min", "2 h". The same in both languages; f.duration matches it. */
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(" ");
}

/** "45 s", "2 min 05 s", "1 h 02 min": how long a timed behavior lasted (VISIT-08). The same in both languages. */
export function lasted(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m} min ${String(seconds % 60).padStart(2, "0")} s`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}

/** "1.5 h", "6 units", "1 day". English only: screens use f.units (NAV-12). */
export function unitsText(units: number, unit: ServiceUnit): string {
  const n = units.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (unit === "hour") return `${n} h`;
  if (unit === "15min") return `${n} ${units === 1 ? "unit" : "units"}`;
  if (unit === "day") return `${n} ${units === 1 ? "day" : "days"}`;
  return `${n} ${units === 1 ? "visit" : "visits"}`;
}

/** The numbers behind a flag, in a sentence. Null when the short phrase says it all. */
export function flagDetail(flag: VisitFlag, lang: Lang): string | null {
  const w = staffWords(lang).shared.visit.detail;
  const f = staffFormat(lang);
  switch (flag.code) {
    case "OUTSIDE_RADIUS":
      return flag.meters ? w.outsideRadius(flag.meters, flag.radiusMeters ?? 150) : null;
    case "LOW_GPS_ACCURACY":
      return flag.accuracyMeters ? w.lowAccuracy(flag.accuracyMeters) : null;
    case "OFF_SCHEDULE":
      return flag.minutes ? w.offSchedule(f.duration(Math.abs(flag.minutes)), flag.minutes > 0) : null;
    case "DURATION_UNUSUAL":
      return flag.minutes && flag.usualMinutes
        ? w.durationUnusual(f.duration(flag.minutes), f.duration(flag.usualMinutes[0]), f.duration(flag.usualMinutes[1]))
        : null;
    case "CLOCK_SKEW":
      return flag.minutes ? w.clockSkew(f.duration(Math.abs(flag.minutes)), flag.minutes > 0) : null;
    case "MILEAGE_EDITED":
      return flag.claimedMiles === undefined
        ? null
        : flag.workedOutMiles === null || flag.workedOutMiles === undefined
          ? w.milesNoRoad(`${f.number(flag.claimedMiles, 1)} mi`)
          : w.milesRoad(`${f.number(flag.claimedMiles, 1)} mi`, `${f.number(flag.workedOutMiles, 1)} mi`);
    case "NO_LOCATION":
      return w.noLocation;
    case "NO_ADDRESS_POINT":
      return w.noAddressPoint;
    case "UNITS_EXCEEDED":
      return flag.units ? w.unitsOver(f.units(flag.units, "15min")) : null;
    default:
      return null;
  }
}

/** Where a visit stands, as words and a tone, for the table and the record. */
export function visitState(v: Pick<VisitSummary, "status" | "verification" | "flags" | "late">, lang: Lang): { text: string; tone: Tone } {
  const k = terms(lang);
  if (v.status === "cancelled") return { text: k.visitStatus.cancelled, tone: "muted" };
  if (v.late) return { text: staffWords(lang).shared.visit.notCheckedIn, tone: "warning" };
  if (v.status === "scheduled") return { text: k.visitStatus.scheduled, tone: "muted" };
  if (v.verification === "flagged" && v.flags[0]) return { text: k.visitFlag[v.flags[0].code], tone: "warning" };
  if (v.status === "in_progress") return { text: k.visitStatus.in_progress, tone: "ok" };
  return { text: k.visitPinState.verified, tone: "ok" };
}

/** "Thursday, December 10", with the year when it is not this year. English only: screens use f.longDay (NAV-12). */
export function longDay(isoDay: string): string {
  const year = otherYear(isoDay) ? ({ year: "numeric" } as const) : {};
  return new Date(`${isoDay}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", ...year, timeZone: "UTC" });
}

/** The calendar day `n` days after `isoDay`. */
export function shiftDay(isoDay: string, n: number): string {
  const d = new Date(`${isoDay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** A flag as one short line with its number, for a table cell: "Checked in 380 m from the address". */
export function flagReason(flag: VisitFlag, lang: Lang): string {
  const w = staffWords(lang).shared.visit.reason;
  const f = staffFormat(lang);
  const named = terms(lang).visitFlag[flag.code];
  switch (flag.code) {
    case "OUTSIDE_RADIUS":
      return flag.meters ? w.outsideRadius(flag.meters) : named;
    case "LOW_GPS_ACCURACY":
      return flag.accuracyMeters ? w.lowAccuracy(flag.accuracyMeters) : named;
    case "OFF_SCHEDULE":
      return flag.minutes ? w.offSchedule(f.duration(Math.abs(flag.minutes)), flag.minutes > 0) : named;
    case "DURATION_UNUSUAL":
      return flag.minutes && flag.usualMinutes
        ? w.durationUnusual(flag.minutes > flag.usualMinutes[1], f.duration(flag.usualMinutes[0]), f.duration(flag.usualMinutes[1]))
        : named;
    case "UNITS_EXCEEDED":
      return flag.units ? w.unitsOver(f.units(flag.units, "15min")) : named;
    default:
      return named;
  }
}

/** "Today 8:00 AM", "Tomorrow 2:00 PM", "Thu 2:00 PM" within the week, else "Dec 22, 2:00 PM". */
export function upcoming(t: LocalTime, today: string, lang: Lang): string {
  const f = staffFormat(lang);
  const w = staffWords(lang).shared.when;
  const time = f.clock(t.time);
  if (t.day === today) return w.todayAt(time);
  if (t.day === shiftDay(today, 1)) return w.tomorrowAt(time);
  if (t.day > today && t.day < shiftDay(today, 7)) return `${weekdayShort(t.day, lang)} ${time}`;
  return `${monthDay(t.day, lang)}, ${time}`;
}

/** "Mon", "lun": a day of the week, short. */
export const weekdayShort = (isoDay: string, lang: Lang) =>
  new Date(`${isoDay}T00:00:00Z`).toLocaleDateString(LOCALES[lang], { weekday: "short", timeZone: "UTC" }).replace(/\./g, "");

/** "Dec 7", "7 dic": a day of the month, short, without the year. */
export const monthDay = (isoDay: string, lang: Lang) =>
  staffWords(lang).shared.crisis.monthDay(staffFormat(lang).monthShort(isoDay.slice(0, 7)), String(Number(isoDay.slice(8, 10))));

/** "Mon, Dec 7" for a table cell. English only: screens use f.shortDay (NAV-12). */
export function shortWeekday(isoDay: string): string {
  return new Date(`${isoDay}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

/** What a reviewer needs beyond the one-line reason: the limit the visit went past. */
export function flagNote(flag: VisitFlag, lang: Lang): string | null {
  const w = staffWords(lang).shared.visit.note;
  switch (flag.code) {
    case "OUTSIDE_RADIUS":
      return w.radius(flag.radiusMeters ?? 150);
    case "LOW_GPS_ACCURACY":
      return w.accuracy;
    case "DURATION_UNUSUAL":
      return flag.minutes ? w.lasted(staffFormat(lang).duration(flag.minutes)) : null;
    case "MANUAL_CHECKIN":
      return w.manual;
    default:
      return null;
  }
}
