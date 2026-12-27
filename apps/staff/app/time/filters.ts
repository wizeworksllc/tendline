import { TIME_PAGE_TABS, type TeamTravelSort, type TeamWeekSort, type TimePageTab, type TimeReviewSort } from "@tendline/contracts";
import { hoursWords, type Lang } from "@tendline/i18n";
import type { BarPeriod } from "@tendline/ui/filter-bar";
import type { IndexFilter } from "@tendline/ui/index-filters";
import type { SortColumn } from "@tendline/ui/list-sort";
import { plusDays, plusMonths, type Words } from "./parts";

/** What names one tab's list. Another tab starts its own again. */
const OWN = ["view", "open", "week", "team", "person", "month", "all", "sort", "size"]; // slop-ok: the address keys this page clears

/** D-103, D-159: the page's lists, as a menu at the start of the bar. */
export function tabFilter(waiting: number, lang: Lang): IndexFilter {
  const o = hoursWords(lang).office;
  const label: Record<TimePageTab, string> = { team: o.tabTeam, approve: o.tabApprove, miles: o.tabMiles, mine: o.tabMine }; // slop-ok: joins this page's words to its tabs
  return { key: "tab", label: o.view, icon: "show", menu: true, start: TIME_PAGE_TABS[0], resets: OWN, options: TIME_PAGE_TABS.map((t) => ({ value: t, label: label[t], ...(t === "approve" ? { count: waiting } : {}) })) };
}

/** A week, Monday to Sunday, with the ones beside it. `this` is the reader's own. */
export function weekPeriod({ monday, first, current }: { monday: string; first: string; current: string }, { lang, f }: Words): BarPeriod {
  const o = hoursWords(lang).office;
  const to = (m: string) => ({ week: m === current ? "" : m, open: "" });
  const last = plusDays(current, -7);
  return {
    label: o.weekNav,
    value: o.range(f.dateShort(monday), f.dateShort(plusDays(monday, 6))),
    ...(monday > first ? { before: to(plusDays(monday, -7)) } : {}),
    ...(monday < current ? { after: to(plusDays(monday, 7)) } : {}),
    choices: [
      { label: o.thisWeek, changes: to(current), on: monday === current },
      ...(last >= first ? [{ label: o.lastWeek, changes: to(last), on: monday === last }] : []),
    ],
    ...(monday === current ? {} : { reset: to(current) }),
  };
}

export function monthPeriod(month: string, today: string, { lang, f }: Words): BarPeriod {
  const o = hoursWords(lang).office;
  const now = today.slice(0, 7);
  const to = (m: string) => ({ month: m === now ? "" : m, person: "", all: "" });
  return {
    label: o.monthNav,
    value: f.label(f.month(month)),
    before: to(plusMonths(month, -1)),
    ...(month < now ? { after: to(plusMonths(month, 1)) } : {}),
    choices: [
      { label: o.thisMonth, changes: to(now), on: month === now },
      { label: o.lastMonth, changes: to(plusMonths(now, -1)), on: month === plusMonths(now, -1) },
    ],
    ...(month === now ? {} : { reset: to(now) }),
  };
}

export function reviewColumns(lang: Lang): SortColumn<TimeReviewSort>[] {
  const o = hoursWords(lang).office;
  return [
    { key: "person", label: o.person, holds: "text" },
    { key: "day", label: o.day, holds: "date" },
    { key: "length", label: o.length, holds: "number" },
  ];
}

export function weekColumns(lang: Lang): Record<TeamWeekSort, SortColumn<TeamWeekSort>> {
  const o = hoursWords(lang).office;
  return {
    name: { key: "name", label: o.person, holds: "text" },
    visits: { key: "visits", label: o.visits, holds: "number" },
    other: { key: "other", label: o.other, holds: "number" },
    total: { key: "total", label: o.total, holds: "number" },
  };
}

export function travelColumns(lang: Lang): Record<TeamTravelSort, SortColumn<TeamTravelSort>> {
  const o = hoursWords(lang).office;
  return {
    name: { key: "name", label: o.person, holds: "text" },
    trips: { key: "trips", label: o.trips, holds: "number" },
    miles: { key: "miles", label: o.miles, holds: "number" },
    mileage: { key: "mileage", label: o.mileage, holds: "number" },
    expenses: { key: "expenses", label: o.expenses, holds: "number" },
    total: { key: "total", label: o.total, holds: "number" },
  };
}
