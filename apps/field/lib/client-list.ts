// VISIT-15, D-131: the consultant's Individuals list by its filters in the address.
import { MY_CLIENT_SHOWS, type MyClientRow, type MyClientShow } from "@tendline/contracts";

/** The Show filter from the address; anything else is the whole list. */
export const showOf = (asked: string | undefined): MyClientShow | null => MY_CLIENT_SHOWS.find((s) => s === asked) ?? null;

const isIn = (c: MyClientRow, show: MyClientShow) => (show === "no_plan" ? !c.plan : c.nextVisit === null);

/** How many individuals each Show choice holds, for the number strip and the filter. */
export const showCounts = (rows: MyClientRow[]): Record<MyClientShow, number> =>
  Object.fromEntries(MY_CLIENT_SHOWS.map((s) => [s, rows.filter((c) => isIn(c, s)).length])) as Record<MyClientShow, number>;

/** "2026-12-10T09:04" sorts as text; no visit booked goes last. */
const byNext = (a: MyClientRow, b: MyClientRow) => {
  if (!a.nextVisit || !b.nextVisit) return Number(!a.nextVisit) - Number(!b.nextVisit);
  const [x, y] = [`${a.nextVisit.day}T${a.nextVisit.time}`, `${b.nextVisit.day}T${b.nextVisit.time}`];
  return x < y ? -1 : x > y ? 1 : 0;
};

/** The rows a Show choice keeps, by name as the API sends them, or with the next visit first. */
export function clientRows<T extends MyClientRow>(rows: T[], show: MyClientShow | null, sort: string | undefined): T[] {
  const shown = show ? rows.filter((c) => isIn(c, show)) : rows;
  return sort === "next" ? [...shown].sort(byNext) : shown;
}
