import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { VISIT_SORT_START, type VisitSort, type VisitSummary } from "@tendline/contracts";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { ServiceDone } from "@/components/service-done";
import { StateLabel } from "@/components/state-label";
import { clientInitials, fullName } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { visitState } from "@/lib/visits";
import { visitColumns } from "./filters";

/**
 * VISIT-01, D-159: one row a visit: when, who, the service with what was done, the consultant and where it stands.
 * fullNames: CLIENT-01, an Owner or Operations sees each client in full; anyone else by initials, with no UCI.
 */
export async function VisitListTable({ visits, fullNames }: { visits: VisitSummary[]; fullNames: boolean }) {
  const { lang, t, terms, f } = await getWords();
  const columns = visitColumns(t);
  const head = (key: VisitSort, className?: string) => <SortHead column={columns[key]} start={VISIT_SORT_START} {...(className ? { className } : {})} />;
  return (
    <Card className="@container">
      <Table size="sm" stack="2xl">
        <caption className="sr-only">{t.visits.visits.title}</caption>
        <thead>
          <tr>
            {head("visit")}
            {head("client")}
            {head("service")}
            {head("staff", "hidden @4xl:table-cell")}
            {head("state")}
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {visits.map((v) => {
            const who = fullNames ? fullName(v.client) : clientInitials(v.client);
            return (
              <tr key={v.id} className="row-link-host">
                <td className="whitespace-nowrap">
                  <Link href={`/visits/${v.id}`} className="link link-hover row-link font-semibold">{f.label(f.shortDay(v.scheduledStart.day))}</Link>
                  <div className="text-sm text-secondary tabular-nums">{f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}</div>
                </td>
                <th scope="row" className="font-normal">
                  <span className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={who} photoId={null} size="sm" label={false} className="flex-none" />
                    <span className="flex min-w-0 flex-col">
                      <Link href={`/individuals/${v.client.id}`} className="link link-hover row-link-over truncate font-semibold">{who}</Link>
                      <span className="text-sm whitespace-nowrap text-secondary">{fullNames && v.client.uci ? `UCI ${v.client.uci}` : terms.visitLocation[v.location]}</span>
                    </span>
                  </span>
                </th>
                <td className="w-full max-w-0 min-w-56 @max-2xl:basis-full @max-2xl:max-w-none">
                  <ServiceDone visit={v} words={t} f={f} />
                  <span className="text-sm text-secondary @4xl:hidden">{v.staff.name}</span>
                </td>
                <td className="hidden whitespace-nowrap @4xl:table-cell">{v.staff.name}</td>
                <td className="whitespace-nowrap"><StateLabel {...visitState(v, lang)} /></td>
                <OpenCell />
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
