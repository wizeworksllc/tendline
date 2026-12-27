import type { VisitSort } from "@tendline/contracts";
import type { Lang, StaffWords } from "@tendline/i18n";
import type { BarPeriod } from "@tendline/ui/filter-bar";
import type { SortColumn } from "@tendline/ui/list-sort";
import { shiftDay } from "@/lib/visits";

/** D-159: what the list of visits can be sorted by, for the table's column names and a phone's Sort. */
export function visitColumns(t: StaffWords): Record<VisitSort, SortColumn<VisitSort>> {
  const w = t.visits.table;
  return {
    visit: { key: "visit", label: w.visit, holds: "date" },
    client: { key: "client", label: w.client, holds: "text" },
    service: { key: "service", label: t.serviceLogs.serviceDone, short: w.service, holds: "text" },
    staff: { key: "staff", label: w.consultant, holds: "text" },
    state: { key: "state", label: w.state, holds: "status" },
  };
}

interface Days {
  from: string;
  to: string;
}
/** Monday to Sunday, around a day. */
export function weekOf(day: string): Days {
  const from = shiftDay(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
  return { from, to: shiftDay(from, 6) };
}
/** The whole month `n` months from the one a day is in. */
export function monthOf(day: string, n = 0): Days {
  const [y, m] = day.split("-").map(Number) as [number, number];
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(new Date(Date.UTC(y, m - 1 + n, 1))), to: iso(new Date(Date.UTC(y, m + n, 0))) };
}

/** VISIT-01, PAY: the days the list shows, for the search bar. A whole month steps by months; any other days by their own length. */
export function visitPeriod({ from, to }: Days, today: string, w: StaffWords["visits"]["list"], lang: Lang, dateShort: (day: string) => string): BarPeriod {
  const same = (a: Days) => a.from === from && a.to === to;
  const month = same(monthOf(from));
  const length = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  const step = (n: 1 | -1): Days => (month ? monthOf(from, n) : { from: shiftDay(from, n * length), to: shiftDay(to, n * length) });
  const week = weekOf(today);
  const choices = [
    { label: w.thisWeek, days: week },
    { label: w.nextWeek, days: weekOf(shiftDay(today, 7)) },
    { label: w.thisMonth, days: monthOf(today) },
    { label: w.lastMonth, days: monthOf(today, -1) },
  ];
  // The week it starts on stays out of the address.
  const set = (d: Days): Record<string, string> => (d.from === week.from && d.to === week.to ? { from: "", to: "" } : { from: d.from, to: d.to });
  return {
    label: w.period,
    value: `${dateShort(from)} ${w.toBetween} ${dateShort(to)}`,
    before: set(step(-1)),
    after: set(step(1)),
    choices: choices.map((c) => ({ label: c.label, changes: set(c.days), on: same(c.days) })),
    dates: { from, to, lang },
    ...(same(week) ? {} : { reset: { from: "", to: "" } }),
  };
}
