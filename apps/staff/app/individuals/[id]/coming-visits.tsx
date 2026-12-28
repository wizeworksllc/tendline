import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { VisitRange, VisitSort, VisitSummary } from "@tendline/contracts";
import { visitPlaceText, type StaffWords } from "@tendline/i18n";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import type { SortColumn } from "@tendline/ui/list-sort";
import { rangeVisits } from "@/app/visits/data";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { getWords } from "@/lib/lang";
import { shiftDay } from "@/lib/visits";

/** The next visit first. */
export const COMING_START = "visit";
/** Visits are booked at most a few months ahead; this many days holds every one. */
const AHEAD_DAYS = 730;

/** D-161: an individual's booked visits from today on that are not late. */
export async function comingVisits(client: string, today: string, asked: { staff?: string | undefined; sort?: string | undefined; size?: string | undefined; page?: string | undefined } = {}): Promise<Pick<VisitRange, "items" | "total" | "page">> {
  const list = await rangeVisits({ client, view: "upcoming", from: today, to: shiftDay(today, AHEAD_DAYS), ...asked, sort: asked.sort ?? COMING_START });
  if ("error" in list) throw new Error("GET /visits/range refused the coming visits");
  return list;
}

export function comingColumns(t: StaffWords): SortColumn<VisitSort>[] {
  const w = t.visits.table;
  return [
    { key: "visit", label: w.visit, holds: "date" },
    { key: "service", label: w.service, holds: "text" },
    { key: "staff", label: w.consultant, holds: "text" },
  ];
}

/** VISIT-01, D-161: when, the service and where, and who comes. A row opens the visit beside the page. short: Overview's few, with no sorting. */
export async function ComingVisitsTable({ visits, short = false }: { visits: VisitSummary[]; short?: boolean }) {
  const { t, lang, f } = await getWords();
  return (
    <Card>
      <Table size="sm" stack="xl">
        <caption className="sr-only">{t.clients.record.comingVisits}</caption>
        <thead>
          <tr>
            {comingColumns(t).map((c) => (short ? <th key={c.key} scope="col">{c.label}</th> : <SortHead key={c.key} column={c} start={COMING_START} />))}
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {visits.map((v) => (
            <tr key={v.id} className="row-link-host">
              <th scope="row" className="font-normal whitespace-nowrap tabular-nums">
                <span className="flex flex-col @max-xl:flex-row @max-xl:items-baseline @max-xl:gap-2">
                  <Link href={`/visits/${v.id}`} scroll={false} className="row-link font-semibold">{f.label(f.shortDay(v.scheduledStart.day))}</Link>
                  <span className="text-sm text-secondary">{f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}</span>
                </span>
              </th>
              <td className="w-full max-w-0 min-w-44 @max-xl:max-w-none @max-xl:basis-full">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold">{v.service.name}</span>
                  <span className="text-sm text-secondary">{visitPlaceText(v, lang)}</span>
                </span>
              </td>
              <td>
                <span className="flex items-center gap-2 whitespace-nowrap">
                  <PersonAvatar name={v.staff.name} photoId={null} size="sm" label={false} className="flex-none" />
                  {v.staff.name}
                </span>
              </td>
              <OpenCell />
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
