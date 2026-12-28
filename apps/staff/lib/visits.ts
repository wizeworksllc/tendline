// Words and numbers for visit screens (VISIT-01, VISIT-04), in the reader's
// language (NAV-12).
import type { LocalTime, VisitFlag, VisitStage, VisitStatus, VisitSummary } from "@tendline/contracts";
import { visitStage } from "@tendline/domain";
import { LOCALES, staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";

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

/** The tone of a visit's status alone, for a note's badge. */
export const STATUS_TONE: Record<VisitStatus, Tone> = {
  scheduled: "muted",
  in_progress: "ok",
  submitted: "warning",
  approved: "ok",
  sent_back: "warning",
  billed: "ok",
  locked: "muted",
  cancelled: "muted",
  missed: "warning",
};

/** Where a visit stands, as words and a tone, for the table and the record. */
export function visitState(v: Pick<VisitSummary, "status" | "verification" | "flags" | "late">, lang: Lang): { text: string; tone: Tone } {
  const k = terms(lang);
  if (v.status === "cancelled") return { text: k.visitStatus.cancelled, tone: "muted" };
  if (v.status === "missed") return { text: k.visitStatus.missed, tone: "warning" };
  if (v.late) return { text: staffWords(lang).shared.visit.notCheckedIn, tone: "warning" };
  if (v.status === "scheduled") return { text: k.visitStatus.scheduled, tone: "muted" };
  // D-62: a badge says the check in a word or two; the row or the record gives the reason.
  if (v.verification === "flagged" && v.flags[0]) return { text: k.visitFlagShort[v.flags[0].code], tone: "warning" };
  if (v.status === "in_progress") return { text: k.visitStatus.in_progress, tone: "ok" };
  return { text: k.visitPinState.verified, tone: "ok" };
}

const STAGE_TONE: Record<VisitStage, Tone> = {
  booked: "muted",
  late: "warning",
  now: "waiting",
  log: "warning",
  review: "waiting",
  sent_back: "warning",
  approved: "ok",
  billed: "ok",
  missed: "warning",
  cancelled: "muted",
};
/** D-169: where a visit stands, from booked to billed: the one badge of the Visits list, its panel and the Day view. */
export function stageState(v: Parameters<typeof visitStage>[0], lang: Lang): { text: string; tone: Tone; booked: boolean } {
  const stage = visitStage(v);
  return { text: terms(lang).visitStage[stage], tone: STAGE_TONE[stage], booked: stage === "booked" };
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

/**
 * VISIT-01: the hours a day timeline shows. One hour before the first visit
 * starts to one hour after the last ends, and never less than 8 hours, so a
 * block is wide enough to read its time and client. Minutes after midnight in,
 * whole hours out, inside the day.
 */
export function timelineHours(spans: readonly { start: number; end: number }[]): { first: number; last: number } {
  if (!spans.length) return { first: 8, last: 16 };
  let first = Math.max(0, Math.floor(Math.min(...spans.map((s) => s.start)) / 60) - 1);
  let last = Math.min(24, Math.ceil(Math.max(...spans.map((s) => s.end)) / 60) + 1);
  // Widen to 8 hours: later first, then earlier if the day ends.
  if (last - first < 8) last = Math.min(24, first + 8);
  if (last - first < 8) first = Math.max(0, last - 8);
  return { first, last };
}

/** "850 m", "13.1 km": a distance as a person reads it (VISIT-02). */
export function distance(meters: number, lang: Lang): string {
  const f = staffFormat(lang);
  const m = Math.round(meters);
  return m < 1000 ? `${f.number(m)} m` : `${f.number(m / 1000, 1)} km`;
}

/** VISIT-01: a visit shows its state on the week board only when it is not plain booked. */
export const showsState = (v: Pick<VisitSummary, "status" | "late">) => v.status !== "scheduled" || v.late;

/** The narrowest the day timeline's hours get, in px: 56rem less the 11rem name column, at 1280 px. */
export const TIMELINE_MIN_PX = 720;
/** A block is never narrower than this, in px (6.5rem): room for "Zepeda, N." over "9:00 AM". */
export const BLOCK_MIN_PX = 104;

/**
 * VISIT-01: the lane of each block on one consultant's row. A block is as wide
 * as its booked time, but never under BLOCK_MIN_PX, so its client and time
 * read inside it. Where two blocks would then overlap at the narrowest the
 * timeline gets, the later one takes the next lane down and the row grows.
 */
export function blockLanes(
  blocks: readonly { id: string; start: number; end: number }[],
  hours: { first: number; last: number },
  px = TIMELINE_MIN_PX,
): Map<string, number> {
  const perMinute = px / ((hours.last - hours.first) * 60);
  const x = (m: number) => (m - hours.first * 60) * perMinute;
  const lanes: number[] = []; // where each lane's last block ends, in px
  const out = new Map<string, number>();
  for (const b of [...blocks].sort((p, q) => p.start - q.start)) {
    const left = x(b.start);
    const right = Math.max(x(b.end), left + BLOCK_MIN_PX);
    let lane = lanes.findIndex((end) => end + 4 <= left);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = right;
    out.set(b.id, lane);
  }
  return out;
}
