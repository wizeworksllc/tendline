import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { listSort, PLACE_CLIENT_SORTS, sortRows, type LocalTime, type PlaceClient, type PlaceClientSort } from "@tendline/contracts";
import { RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import type { Words } from "@/components/today/next-card";
import { clientName } from "@/lib/format";

export const PLACE_CLIENT_START: PlaceClientSort = "name";
export const placeClientColumns = ({ t }: Pick<Words, "t">): Record<PlaceClientSort, SortColumn<PlaceClientSort>> => ({
  name: { key: "name", label: t.places.individual, holds: "text" },
  last: { key: "last", label: t.places.lastVisit, holds: "date" },
  next: { key: "next", label: t.places.nextVisit, holds: "date" },
});
const moment = (x: LocalTime | null) => x && `${x.day}T${x.time}`;
/** In the order asked. Someone with no visit is last by that visit. */
export const placeClientRows = (rows: readonly PlaceClient[], sort: string | undefined) =>
  sortRows([...rows], listSort(sort, PLACE_CLIENT_SORTS, PLACE_CLIENT_START), { name: clientName, last: (c) => moment(c.lastVisit), next: (c) => moment(c.nextVisit) });

/** D-161: the reader's own individuals at a place, with their own last and next visit. A row opens the individual. short: the first few on Overview, with no sorting. */
export function PlacePeople({ rows, words, short = false }: { rows: PlaceClient[]; words: Words; short?: boolean }) {
  const { t, f } = words;
  const w = t.places;
  const columns = placeClientColumns(words);
  const head = (key: PlaceClientSort) => (short ? <th scope="col" className="whitespace-nowrap">{columns[key].label}</th> : <SortHead column={columns[key]} start={PLACE_CLIENT_START} />);
  return (
    <Card className="@container">
      <Table size="sm" stack="lg">
        <caption className="sr-only">{w.mine}</caption>
        <thead>
          <tr>
            {head("name")}
            {head("last")}
            {head("next")}
            <RowOpenHead label={t.index.open} />
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <RowShown key={c.id} id={c.id}>
              <tr className={`row-link-host ${ROW_ROOM}`}>
                <th scope="row" className="w-full font-normal">
                  <span className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={clientName(c)} size="sm" label={false} className="flex-none" />
                    <Link href={`/individuals/${c.id}`} className="row-link font-semibold">{clientName(c)}</Link>
                  </span>
                </th>
                <td data-label={w.lastVisit} className="whitespace-nowrap tabular-nums">{c.lastVisit ? f.monthDay(c.lastVisit.day) : <span className="text-secondary">{w.noVisits}</span>}</td>
                <td data-label={w.nextVisit} className="whitespace-nowrap tabular-nums">{c.nextVisit ? (
                  <span className="flex flex-col @max-lg:inline-flex @max-lg:flex-row @max-lg:gap-1.5">
                    <span className="font-semibold @max-lg:font-normal">{f.label(f.shortDay(c.nextVisit.day))}</span>
                    <span className="text-sm text-secondary">{f.clock(c.nextVisit.time)}</span>
                  </span>
                ) : <span className="text-secondary">{w.noneBooked}</span>}</td>
                <RowOpen />
              </tr>
            </RowShown>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
