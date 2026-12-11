// Words for the referral screens (REF-04, REF-05): how the 24-hour clock
// stands, and how long an answer took.
import { REFERRAL_WARN_HOURS, type LocalTime, type ReferralSummary } from "@tendline/contracts";
import { clock, duration, shiftDay } from "./visits";

/** "22 h" from three hours up, "2 h 15 min" below, so the last hours read exactly. */
export const left = (minutes: number) => (minutes >= 180 ? `${Math.floor(minutes / 60)} h` : duration(Math.max(1, minutes)));

export type ClockTone = "overdue" | "soon" | "running" | "answered" | "late";
export type ClockFields = Pick<ReferralSummary, "status" | "minutesLeft" | "receivedAt" | "respondBy" | "respondedAt" | "answeredInMinutes" | "answeredLateMinutes">;

/** REF-04: where the clock stands. Amber under the warning hours, red once overdue. */
export function clockState(r: ClockFields): { text: string; tone: ClockTone } {
  if (r.respondedAt) {
    const took = r.answeredInMinutes ?? 0;
    const late = r.answeredLateMinutes ?? 0;
    return late > 0 ? { text: `Answered in ${left(took)}, ${left(late)} late`, tone: "late" } : { text: `Answered in ${left(took)}`, tone: "answered" };
  }
  const m = r.minutesLeft ?? 0;
  if (m < 0) return { text: `Overdue by ${left(-m)}`, tone: "overdue" };
  return { text: `${left(m)} left to respond`, tone: m < REFERRAL_WARN_HOURS * 60 ? "soon" : "running" };
}

/** "Adrian M.": the table's short form of a name. */
export const shortName = (r: { firstName: string; lastName: string }) => `${r.firstName} ${r.lastName.slice(0, 1)}.`;

/** "7:41 AM tomorrow", "Mon, Dec 14, 3:00 PM": when the answer is due. */
export function dueText(t: LocalTime, today: string): string {
  if (t.day === today) return `${clock(t.time)} today`;
  if (t.day === shiftDay(today, 1)) return `${clock(t.time)} tomorrow`;
  const label = new Date(`${t.day}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  return `${label}, ${clock(t.time)}`;
}
