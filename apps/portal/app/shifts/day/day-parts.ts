// PORTAL-04: what one day of the roster covers. The Month, Week and List count a shift on the day it starts; the
// Day also shows a night shift from the day before that runs into it, so the early hours never look unstaffed.
import type { PortalShift } from "@tendline/contracts";
import { addDays } from "../place";

export const DAY_MINUTES = 24 * 60;

/** "07:30" as minutes after midnight: 450. */
export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export interface DayPart {
  shift: PortalShift;
  /** Minutes after midnight the shift covers on this day: from 0 when it came in from the day before. */
  from: number;
  /** To 1440 when it runs past midnight. */
  to: number;
  /** It started the day before. */
  carried: boolean;
  /** It goes on past the end of this day. */
  continues: boolean;
}

/**
 * The shifts that cover a day, clipped at its midnights, in time order: those that start on it, and one from the
 * day before that ends after midnight. A shift that ends at midnight exactly neither continues nor is carried in.
 */
export function dayParts(shifts: PortalShift[], day: string): DayPart[] {
  const next = addDays(day, 1);
  const endsAfter = (s: PortalShift) => s.end.day > next || (s.end.day === next && s.end.time > "00:00");
  return shifts
    .filter((s) => s.start.day === day || (s.start.day < day && (s.end.day > day || (s.end.day === day && s.end.time > "00:00"))))
    .map((s) => {
      const carried = s.start.day < day;
      const continues = endsAfter(s);
      return {
        shift: s,
        from: carried ? 0 : minutesOf(s.start.time),
        to: s.end.day === day ? minutesOf(s.end.time) : DAY_MINUTES,
        carried,
        continues,
      };
    })
    .sort((a, b) => a.from - b.from || a.to - b.to || a.shift.name.localeCompare(b.shift.name));
}
