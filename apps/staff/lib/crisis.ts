// Words for the crisis line screens (CRISIS-01 to CRISIS-04): when a shift or
// a call was, and where a follow-up stands.
import type { CrisisCall, LocalTime, OnCallShift } from "@tendline/contracts";
import type { Tone } from "@/components/state-label";
import { clock, shiftDay } from "./visits";
import { words } from "./words";

const weekday = (isoDay: string) => new Date(`${isoDay}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
const monthDay = (isoDay: string) => new Date(`${isoDay}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** "8 AM", "11:30 PM": whole hours without the minutes. */
export const hour = (time: string) => clock(time).replace(":00 ", " ");

/** "Mon 8 AM". */
export const at = (t: LocalTime) => `${weekday(t.day)} ${hour(t.time)}`;

/** "Mon 8 AM to Tue 8 AM". A shift that started before `from` (the week shown) names its date: "Fri, Dec 4, 8 AM to Mon 8 AM". */
export const span = (s: { start: LocalTime; end: LocalTime }, from?: string) =>
  `${from && s.start.day < from ? `${weekday(s.start.day)}, ${monthDay(s.start.day)}, ${hour(s.start.time)}` : at(s.start)} to ${at(s.end)}`;

/** "8 PM today", "8 AM tomorrow", or "Sat 8 AM" further out. */
export function soon(t: LocalTime, today: string): string {
  if (t.day === today) return `${hour(t.time)} today`;
  if (t.day === shiftDay(today, 1)) return `${hour(t.time)} tomorrow`;
  return at(t);
}

/** "Dec 7 to 13", or "Nov 30 to Dec 6" across months. */
export function weekLabel(monday: string): string {
  const sunday = shiftDay(monday, 6);
  const a = monthDay(monday);
  const b = monthDay(sunday);
  return a.split(" ")[0] === b.split(" ")[0] ? `${a} to ${b.split(" ")[1]}` : `${a} to ${b}`;
}

/** "Handoffs at 8 AM" when every shift starts at the same time, else null. */
export function handoffs(shifts: OnCallShift[]): string | null {
  const times = new Set(shifts.map((s) => s.start.time));
  return shifts.length > 1 && times.size === 1 ? `Handoffs at ${hour([...times][0]!)}` : null;
}

/** "Today, 11:42 PM", "Yesterday, 6:15 PM", "Sat, Dec 5, 2:03 AM". */
export function received(t: LocalTime, today: string): string {
  const time = clock(t.time);
  if (t.day === today) return `Today, ${time}`;
  if (t.day === shiftDay(today, -1)) return `Yesterday, ${time}`;
  return `${weekday(t.day)}, ${monthDay(t.day)}, ${time}`;
}

/** Where a call's follow-up stands, as words and a tone; null when there is none. */
export function followUpState(f: CrisisCall["followUp"]): { text: string; tone: Tone } | null {
  if (f.kind === "none") return null;
  const who = f.staff ? `, ${f.staff.name}` : "";
  if (f.doneOn) return { text: `${words.followUpKind[f.kind]} done`, tone: "ok" };
  return { text: `${words.followUpKind[f.kind]}${who}`, tone: "warning" };
}
