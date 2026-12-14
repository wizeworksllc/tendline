import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { VisitSummary } from "@tendline/contracts";
import { PhoneCall } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { clientInitials, listName } from "@/lib/clients";
import { visitState } from "@/lib/visits";
import { getWords } from "@/lib/lang";

/**
 * VISIT-01: visits in time order. A narrow screen stacks each visit into a
 * block; wider ones add the consultant, the check-in times and the units.
 * withDate puts the day above the time, for a list longer than one day. Clients
 * show as initials, as on the week board and the map; the link opens the record.
 * fullNames: on Today, where the reader sees only visits their role may open,
 * the client is named in full, as on the Clients list (CLIENT-01).
 */
export async function VisitsTable({ visits, header, footer, className, withDate = false, fullNames = false }: { visits: VisitSummary[]; header?: React.ReactNode; footer?: React.ReactNode; className?: string; withDate?: boolean; fullNames?: boolean }) {
  const { lang, t: words, terms, f } = await getWords();
  const t = words.visits.table;
  return (
    <Card className={className}>
      {header}
      <Table hover stack="3xl">
        <thead>
          <tr>
            <th scope="col">{withDate ? t.when : t.time}</th>
            <th scope="col">{t.client}</th>
            <th scope="col" className="hidden @3xl:table-cell">{t.consultant}</th>
            <th scope="col" className="hidden @4xl:table-cell">{t.service}</th>
            <th scope="col" className="hidden @5xl:table-cell">{t.checkedIn}</th>
            <th scope="col">{t.verification}</th>
            <th scope="col" className="hidden @4xl:table-cell text-right">{t.units}</th>
          </tr>
        </thead>
        <tbody>
          {visits.map((v) => {
            const state = visitState(v, lang);
            const length = v.minutes;
            return (
              <tr key={v.id} className="row-link-host">
                <td className="whitespace-nowrap tabular-nums">
                  {withDate && <div className="text-secondary">{f.label(f.shortDay(v.scheduledStart.day))}</div>}
                  <Link href={`/visits/${v.id}`} className="link link-hover font-semibold row-link">
                    {f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}
                  </Link>
                  <span className="text-secondary @3xl:hidden"> · {v.staff.name}</span>
                </td>
                <th scope="row">
                  <Link href={`/clients/${v.client.id}`} className="link link-hover row-link-over">{fullNames ? listName(v.client) : clientInitials(v.client)}</Link>
                </th>
                <td className="hidden @3xl:table-cell">
                  <div className="flex flex-col gap-0.5">
                    <span>{v.staff.name}</span>
                    {v.staff.region && <span className="text-secondary">{v.staff.region}</span>}
                  </div>
                </td>
                <td className="hidden @4xl:table-cell">
                  <div className="flex flex-col gap-0.5">
                    <span>{v.service.kind ? terms.service[v.service.kind] : v.service.name}</span>
                    <span className="text-secondary">{terms.visitLocation[v.location]}</span>
                  </div>
                </td>
                <td className="hidden whitespace-nowrap tabular-nums @5xl:table-cell">
                  {v.checkIn ? (
                    <div className="flex flex-col gap-0.5">
                      <span>
                        {f.clock(v.checkIn.time)}
                        {v.checkOut && `–${f.clock(v.checkOut.time)}`}
                      </span>
                      <span className="text-secondary">{length !== null ? f.duration(length) : t.stillThere}</span>
                    </div>
                  ) : (
                    <span className="text-secondary">{t.notYet}</span>
                  )}
                </td>
                <td>
                  <div className="flex flex-wrap items-center gap-2">
                    <StateLabel {...state} />
                    {/* VISIT-01: a late visit gets a way to reach the consultant at once. */}
                    {v.late && v.staff.phone && (
                      <a href={`tel:${v.staff.phone.replace(/[^\d+]/g, "")}`} className="btn btn-sm row-link-over print:hidden" aria-label={t.callName(v.staff.name)}>
                        <PhoneCall aria-hidden />
                        {t.call}
                      </a>
                    )}
                  </div>
                </td>
                <td className="hidden whitespace-nowrap text-right tabular-nums @4xl:table-cell">
                  {v.units !== null ? f.units(v.units, v.service.unit) : <span className="text-secondary">{t.noneYet}</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {footer}
    </Card>
  );
}
