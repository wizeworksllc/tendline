import Link from "next/link";
import { addVisitHref } from "@/lib/visits";
import { Card, Table } from "@wizeworks/silicaui-react";
import { visitPlaceText } from "@tendline/i18n";
import type { MyClientComingSort, MyClientVisits } from "@tendline/contracts";
import { CalendarDays, Plus } from "@tendline/ui/icons";
import { SortHead } from "@/components/list-parts";
import { NoRows, SHORT_ROWS } from "@/components/record-lists/record-lists";
import { RecordSection } from "@/components/record-parts";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/next-card";
import { COMING_START, comingColumns, type ComingVisit } from "@/lib/individual";

/** SCHED-06: the way to book visits with this individual chosen, for a reader who books. */
export const BookVisits = ({ id, words: { t } }: { id: string; words: Words }) => (
  <Link href={addVisitHref({ client: id })} scroll={false} className="btn btn-sm max-sm:min-h-11">
    <Plus aria-hidden />
    {t.schedule.book}
  </Link>
);

/** VISIT-20, D-161: Overview's next few of the team's visits still to come, with the way to all of them. */
export function ComingVisits({ id, visits, book, words, seeAll }: { id: string; visits: MyClientVisits; book: boolean; words: Words; seeAll: string }) {
  const w = words.t.clients.visits;
  const all = visits.coming.length ? { href: `/individuals/${id}/coming-visits`, label: seeAll } : null;
  return (
    <RecordSection id="coming-visits" title={w.coming} action={book && <BookVisits id={id} words={words} />} all={all} card={false}>
      {all ? <VisitsTable short rows={visits.coming.slice(0, SHORT_ROWS)} words={words} /> : <NoRows icon={<CalendarDays aria-hidden />} title={w.noComing} />}
    </RecordSection>
  );
}

/**
 * The visits, soonest first. The reader's own open beside the page; a teammate's says whose it is and has nothing to
 * open. short: Overview's few, with no sorting.
 */
export function VisitsTable({ rows, words, short = false }: { rows: ComingVisit[]; words: Words; short?: boolean }) {
  const { t, f, lang } = words;
  const w = t.clients.visits;
  const columns = comingColumns(words);
  const head = (key: MyClientComingSort) => (short ? <th scope="col">{columns[key].label}</th> : <SortHead column={columns[key]} start={COMING_START} />);
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.coming}</caption>
        <thead>
          <tr>
            {head("when")}
            {head("service")}
            {!short && head("who")}
            {head("where")}
            <RowOpenHead label={t.index.open} />
          </tr>
        </thead>
        <tbody>
          {rows.map((v) => {
            const day = f.label(f.shortDay(v.start.day));
            return (
              <tr key={v.id} className={v.mine ? `row-link-host ${ROW_ROOM}` : ROW_ROOM}>
                <th scope="row" className="font-normal @max-xl:basis-full">
                  <span className="flex flex-col whitespace-nowrap tabular-nums @max-xl:flex-row @max-xl:items-baseline @max-xl:gap-2">
                    {v.mine ? <Link href={`/visits/${v.id}`} scroll={false} className="row-link font-semibold" aria-label={w.openVisit(day)}>{day}</Link> : <span className="font-semibold">{day}</span>}
                    <span className="text-sm text-secondary">{f.clockRange(v.start.time, v.end.time)}</span>
                  </span>
                </th>
                <td className="w-full max-w-0 min-w-44 @max-xl:max-w-none @max-xl:basis-full">
                  <span className="flex min-w-0 flex-col items-start gap-0.5">
                    <span className="max-w-full truncate font-semibold @max-xl:font-normal" title={v.service}>{v.service}</span>
                    {short && !v.mine && <span className="text-sm text-secondary">{w.with(v.staff)}</span>}
                    {v.underWay ? <StateLabel text={t.home.checkedIn} tone="ok" size="sm" /> : v.late && <StateLabel text={t.home.lateShort} tone="warning" size="sm" />}
                  </span>
                </td>
                {!short && <td className="whitespace-nowrap @max-xl:basis-full @max-xl:text-sm @max-xl:text-secondary">{v.mine ? w.you : v.staff}</td>}
                <td className="@max-xl:basis-full @max-xl:text-sm @max-xl:text-secondary">{visitPlaceText(v, lang)}</td>
                {v.mine ? <RowOpen /> : <td className="w-px @max-xl:hidden" />}
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
