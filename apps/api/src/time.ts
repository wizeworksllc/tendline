// D-26: one clock rule for the whole API. A moment is stored in UTC. It goes
// out on the reader's clock and a time the reader types is read on that same
// clock: app.viewer_zone(), which withTenant sets from the device's zone
// (0038_viewer_zone.sql). The session TimeZone stays the agency's, so a plain
// current_date or ::date is the agency's day: use those only for a day with a
// money or legal meaning (a service date, a billing month, an hour target).
import { sql, type AnyColumn, type SQL } from "drizzle-orm";
import type { LocalTime } from "@tendline/contracts";

/** A stored moment on the reader's clock: "2026-12-10T09:04". */
export const local = (col: SQL | AnyColumn) => sql<string | null>`to_char((${col}) at time zone app.viewer_zone(), 'YYYY-MM-DD"T"HH24:MI')`;

/** The reader's calendar day a stored moment falls on: "2026-12-10". */
export const dayOf = (col: SQL | AnyColumn) => sql<string | null>`to_char((${col}) at time zone app.viewer_zone(), 'YYYY-MM-DD')`;

/** "2026-12-10T09:04" as a LocalTime. */
export const split = (v: string | null): LocalTime | null => (v ? { day: v.slice(0, 10), time: v.slice(11, 16) } : null);

/** A LocalTime as "2026-12-10T09:04", which sorts and compares as text. */
export const stamp = (t: LocalTime) => `${t.day}T${t.time}`;

/** A day and clock the reader typed, as a moment. */
export const at = (day: string, time: string) => sql`((${day}::date + ${time}::time) at time zone app.viewer_zone())`;
export const atTime = (t: LocalTime) => at(t.day, t.time);

/** The first moment of a day on the reader's clock, n days on. For "visits on this day" and week ranges. */
export const dayStart = (day: string, n = 0) => sql`((${day}::date + ${n}::int)::timestamp at time zone app.viewer_zone())`;

/** The reader's today, as text. For what the reader sees; never for billing. */
export const viewerToday = sql<string>`app.viewer_today()::text`;

/** The reader's clock right now: "2026-12-10T09:04". */
export const viewerNow = sql<string>`to_char(now() at time zone app.viewer_zone(), 'YYYY-MM-DD"T"HH24:MI')`;

/** Whole minutes from one stored moment to another, from the instants, so a clock change in between counts right. */
export const minutesApart = (a: SQL | AnyColumn, b: SQL | AnyColumn) => sql<number | null>`round(extract(epoch from ((${b}) - (${a}))) / 60)::int`;

/** A calendar day n days on: plain date arithmetic, no zone. */
export const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** The first moment of the reader's today. */
export const viewerTodayStart = sql`(app.viewer_today()::timestamp at time zone app.viewer_zone())`;

/** The agency's zone: the session TimeZone withTenant sets. For emails and PDFs, which have no reader's device. */
export const agencyZone = sql<string>`current_setting('TimeZone')`;

/** A stored moment on the agency's clock: "2026-12-10T09:04". Only for an agency-calendar rule, such as the referral clock. */
export const agencyLocal = (col: SQL | AnyColumn) => sql<string | null>`to_char(${col}, 'YYYY-MM-DD"T"HH24:MI')`;

/** "2026-12-10T09:04" on the agency's clock, as a moment. */
export const agencyAt = (stampText: string) => sql`(${stampText}::timestamp::timestamptz)`;

/**
 * A moment in words for an email or a PDF, on the agency's clock and naming it,
 * so a reader in another zone is not misled: "Wednesday, March 3 at 5:00 PM PST".
 */
export function zonedWords(at: Date, zone: string): string {
  const day = at.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: zone });
  const time = at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone, timeZoneName: "short" });
  return `${day} at ${time}`;
}
