import type { StaffWords } from "@tendline/i18n";
import type { BarPeriod } from "@tendline/ui/filter-bar";
import { shiftDay } from "@/lib/visits";

/** The Monday of a day's week. */
export const mondayOf = (day: string) => shiftDay(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

/** D-169: the week on the board, for the search bar. This week stays out of the address. */
export function weekPeriod(week: string, today: string, w: StaffWords["visits"], label: (monday: string) => string): BarPeriod {
  const now = mondayOf(today);
  const set = (monday: string) => ({ week: monday === now ? "" : monday });
  return {
    label: w.visits.layout.week,
    value: label(week),
    before: set(shiftDay(week, -7)),
    after: set(shiftDay(week, 7)),
    choices: [
      { label: w.list.thisWeek, changes: set(now), on: week === now },
      { label: w.list.nextWeek, changes: set(shiftDay(now, 7)), on: week === shiftDay(now, 7) },
    ],
    ...(week === now ? {} : { reset: { week: "" } }),
  };
}

/** One day, on the Day view and the Map. Today stays out of the address. */
export function dayPeriod(day: string, today: string, w: StaffWords, label: (day: string) => string): BarPeriod {
  const set = (d: string) => ({ day: d === today ? "" : d });
  return {
    label: w.visits.visits.day,
    value: label(day),
    before: set(shiftDay(day, -1)),
    after: set(shiftDay(day, 1)),
    choices: [
      { label: w.common.today, changes: set(today), on: day === today },
      ...[1, 2, 3, 4, 5, 6].map((n) => shiftDay(today, n)).map((d) => ({ label: label(d), changes: set(d), on: d === day })),
    ],
    ...(day === today ? {} : { reset: { day: "" } }),
  };
}
