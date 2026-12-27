// VISIT-15, D-131, D-159: the consultant's Individuals list by its filters and sort in the address.
import { listSort, MY_CLIENT_SHOWS, MY_CLIENT_SORTS, sortRows, type MyClientRow, type MyClientShow, type MyClientSort } from "@tendline/contracts";
import type { FieldWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

/** The Show filter from the address; anything else is the whole list. */
export const showOf = (asked: string | undefined): MyClientShow | null => MY_CLIENT_SHOWS.find((s) => s === asked) ?? null;

const isIn = (c: MyClientRow, show: MyClientShow) => (show === "no_plan" ? !c.plan : c.nextVisit === null);

/** How many individuals each Show choice holds, for its tile and the filter. */
export const showCounts = (rows: MyClientRow[]): Record<MyClientShow, number> =>
  Object.fromEntries(MY_CLIENT_SHOWS.map((s) => [s, rows.filter((c) => isIn(c, s)).length])) as Record<MyClientShow, number>;

/** The list starts by name. */
export const CLIENT_START: MyClientSort = "name";
export const clientColumns = (t: Pick<FieldWords, "clients">): Record<MyClientSort, SortColumn<MyClientSort>> => ({
  name: { key: "name", label: t.clients.client, holds: "text" },
  next: { key: "next", label: t.clients.next, holds: "date" },
  left: { key: "left", label: t.clients.units.hours, holds: "number" },
  bcba: { key: "bcba", label: t.clients.bcba, holds: "text" },
});

/** Hours, so an authorization in 15-minute units sorts with the others. */
const leftOf = (c: MyClientRow) => (c.service ? (c.service.unit === "15min" ? c.service.left / 4 : c.service.left) : null);

/** The rows a Show choice keeps, in the order asked. Nothing booked, no authorization and no BCBA come last. */
export function clientRows<T extends MyClientRow>(rows: T[], show: MyClientShow | null, sort: string | undefined): T[] {
  return sortRows(show ? rows.filter((c) => isIn(c, show)) : rows, listSort(sort, MY_CLIENT_SORTS, CLIENT_START), {
    name: (c) => `${c.firstName} ${c.lastName}`,
    next: (c) => c.nextVisit && `${c.nextVisit.day}T${c.nextVisit.time}`,
    left: leftOf,
    bcba: (c) => c.bcba,
  });
}
