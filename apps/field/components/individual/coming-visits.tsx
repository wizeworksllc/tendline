import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { MyClientVisits } from "@tendline/contracts";
import { CalendarDays, Plus } from "@tendline/ui/icons";
import { NoRows, SHORT_ROWS } from "@/components/record-lists/record-lists";
import { RecordSection } from "@/components/record-parts";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";

/**
 * VISIT-20, D-161: the team's visits still to come, soonest first. The reader's own open beside the page; a teammate's
 * says whose it is and has nothing to open. all: every one of them (`?coming=all`); else the first few.
 */
export function ComingVisits({ id, visits, all, book, words: { t, f, terms }, seeAll }: { id: string; visits: MyClientVisits; all: boolean; /** SCHED-06: the reader books visits. */ book: boolean; words: Words; seeAll: string }) {
  const w = t.clients.visits;
  const rows = all ? visits.coming : visits.coming.slice(0, SHORT_ROWS);
  return (
    <RecordSection
      id="coming-visits"
      title={w.coming}
      action={
        book && (
          <Link href={`/schedule/new?client=${id}`} scroll={false} className="btn btn-sm max-sm:min-h-11">
            <Plus aria-hidden />
            {t.schedule.book}
          </Link>
        )
      }
      all={visits.coming.length > rows.length ? { href: `/individuals/${id}?coming=all`, label: seeAll } : null}
      card={false}
    >
      {rows.length === 0 ? (
        <NoRows icon={<CalendarDays aria-hidden />} title={w.noComing} />
      ) : (
        <Card className="@container">
          <Table size="sm" stack="xl">
            <caption className="sr-only">{w.coming}</caption>
            <thead>
              <tr>
                <th scope="col">{w.visit}</th>
                <th scope="col">{w.service}</th>
                <th scope="col">{w.where}</th>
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
                        {!v.mine && <span className="text-sm text-secondary">{w.with(v.staff)}</span>}
                        {v.underWay ? <StateLabel text={t.home.checkedIn} tone="ok" size="sm" /> : v.late && <StateLabel text={t.home.lateShort} tone="warning" size="sm" />}
                      </span>
                    </td>
                    <td className="@max-xl:basis-full @max-xl:text-sm @max-xl:text-secondary">{v.facility ?? terms.visitLocation[v.location]}</td>
                    {v.mine ? <RowOpen /> : <td className="w-px @max-xl:hidden" />}
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      )}
    </RecordSection>
  );
}
