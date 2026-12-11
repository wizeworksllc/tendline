// Words and numbers for visit screens (VISIT-01, VISIT-04).
import type { LocalTime, ServiceUnit, VisitFlag, VisitSummary } from "@tendline/contracts";
import type { Tone } from "@/components/state-label";
import { otherYear } from "./format";
import { words } from "./words";

/** "09:04" as "9:04 AM". */
export function clock(time: string): string {
  const [h, m] = time.split(":").map(Number) as [number, number];
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "9:00–10:30 AM", or "11:30 AM–1:00 PM" across noon. */
export function clockRange(start: string, end: string): string {
  const a = clock(start);
  const b = clock(end);
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)}–${b}` : `${a}–${b}`;
}

/** "1 h 27 min", "55 min", "2 h". */
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(" ");
}

/** "45 s", "2 min 05 s", "1 h 02 min": how long a timed behavior lasted (VISIT-08). */
export function lasted(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m} min ${String(seconds % 60).padStart(2, "0")} s`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}

/** "1.5 h", "6 units", "1 day": units in the words billing staff use. */
export function unitsText(units: number, unit: ServiceUnit): string {
  const n = units.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (unit === "hour") return `${n} h`;
  if (unit === "15min") return `${n} ${units === 1 ? "unit" : "units"}`;
  if (unit === "day") return `${n} ${units === 1 ? "day" : "days"}`;
  return `${n} ${units === 1 ? "visit" : "visits"}`;
}

/** The numbers behind a flag, in a sentence. Null when the short phrase says it all. */
export function flagDetail(f: VisitFlag): string | null {
  switch (f.code) {
    case "OUTSIDE_RADIUS":
      return f.meters ? `Checked in ${f.meters} m from the address on file. The radius for this address is ${f.radiusMeters ?? 150} m.` : null;
    case "LOW_GPS_ACCURACY":
      return f.accuracyMeters ? `The phone reported its location to within ${f.accuracyMeters} m. Under 100 m is needed to check the address.` : null;
    case "OFF_SCHEDULE":
      return f.minutes ? `Checked in ${duration(Math.abs(f.minutes))} ${f.minutes > 0 ? "after" : "before"} the scheduled start.` : null;
    case "DURATION_UNUSUAL":
      return f.minutes && f.usualMinutes
        ? `The visit lasted ${duration(f.minutes)}. A visit booked for this long usually lasts ${duration(f.usualMinutes[0])} to ${duration(f.usualMinutes[1])}.`
        : null;
    case "CLOCK_SKEW":
      return f.minutes ? `The phone's clock was ${duration(Math.abs(f.minutes))} ${f.minutes > 0 ? "ahead" : "behind"}.` : null;
    case "MILEAGE_EDITED":
      return f.claimedMiles === undefined
        ? null
        : f.workedOutMiles === null || f.workedOutMiles === undefined
          ? `Claimed ${f.claimedMiles} mi where no road distance could be worked out.`
          : `Claimed ${f.claimedMiles} mi. The road distance worked out was ${f.workedOutMiles} mi.`;
    case "NO_LOCATION":
      return "The phone did not share its location, so the address could not be checked.";
    case "NO_ADDRESS_POINT":
      return "The client's address is not on the map yet, so the location could not be checked.";
    case "UNITS_EXCEEDED":
      return f.units ? `This visit would use ${f.units} ${f.units === 1 ? "unit" : "units"} past the authorization.` : null;
    default:
      return null;
  }
}

/** Where a visit stands, as words and a tone, for the table and the record. */
export function visitState(v: Pick<VisitSummary, "status" | "verification" | "flags" | "late">): { text: string; tone: Tone } {
  if (v.status === "cancelled") return { text: words.visitStatus.cancelled, tone: "muted" };
  if (v.late) return { text: "Not checked in", tone: "warning" };
  if (v.status === "scheduled") return { text: words.visitStatus.scheduled, tone: "muted" };
  if (v.verification === "flagged" && v.flags[0]) return { text: words.visitFlag[v.flags[0].code], tone: "warning" };
  if (v.status === "in_progress") return { text: words.visitStatus.in_progress, tone: "ok" };
  return { text: "Verified", tone: "ok" };
}

/** "Thursday, December 10" for a page heading, with the year when it is not this year. */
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
export function flagReason(f: VisitFlag): string {
  switch (f.code) {
    case "OUTSIDE_RADIUS":
      return f.meters ? `Checked in ${f.meters} m from the address` : words.visitFlag[f.code];
    case "LOW_GPS_ACCURACY":
      return f.accuracyMeters ? `Location only known to within ${f.accuracyMeters} m` : words.visitFlag[f.code];
    case "OFF_SCHEDULE":
      return f.minutes ? `Started ${duration(Math.abs(f.minutes))} ${f.minutes > 0 ? "late" : "early"}` : words.visitFlag[f.code];
    case "DURATION_UNUSUAL":
      return f.minutes && f.usualMinutes
        ? `${f.minutes > f.usualMinutes[1] ? "Longer" : "Shorter"} than usual (usually ${duration(f.usualMinutes[0])} to ${duration(f.usualMinutes[1])})`
        : words.visitFlag[f.code];
    case "UNITS_EXCEEDED":
      return f.units ? `Would use ${f.units} ${f.units === 1 ? "unit" : "units"} past the authorization` : words.visitFlag[f.code];
    default:
      return words.visitFlag[f.code];
  }
}

/** "Today 8:00 AM", "Tomorrow 2:00 PM", "Thu 2:00 PM" within the week, else "Dec 22, 2:00 PM". */
export function upcoming(t: LocalTime, today: string): string {
  const time = clock(t.time);
  if (t.day === today) return `Today ${time}`;
  if (t.day === shiftDay(today, 1)) return `Tomorrow ${time}`;
  const d = new Date(`${t.day}T00:00:00Z`);
  const within = t.day > today && t.day < shiftDay(today, 7);
  const day = d.toLocaleDateString("en-US", within ? { weekday: "short", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" });
  return within ? `${day} ${time}` : `${day}, ${time}`;
}

/** "Mon, Dec 7" for a table cell. */
export function shortWeekday(isoDay: string): string {
  return new Date(`${isoDay}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

/** What a reviewer needs beyond the one-line reason: the limit the visit went past. */
export function flagNote(f: VisitFlag): string | null {
  switch (f.code) {
    case "OUTSIDE_RADIUS":
      return `The radius for this address is ${f.radiusMeters ?? 150} m.`;
    case "LOW_GPS_ACCURACY":
      return "Under 100 m is needed to check the address.";
    case "DURATION_UNUSUAL":
      return f.minutes ? `The visit lasted ${duration(f.minutes)}.` : null;
    case "MANUAL_CHECKIN":
      return "A manual check-in is always reviewed. The reason given is under Checks.";
    default:
      return null;
  }
}
