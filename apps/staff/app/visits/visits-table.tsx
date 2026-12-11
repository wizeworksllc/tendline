import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { VisitSummary } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { clientInitials } from "@/lib/clients";
import { clock, clockRange, duration, shortWeekday, unitsText, visitState } from "@/lib/visits";
import { getWords } from "@/lib/lang";
import { words } from "@/lib/words";

/**
 * VISIT-01: visits in time order. A narrow screen stacks each visit into a
 * block; wider ones add the consultant, the check-in times and the units.
 * withDate puts the day above the time, for a list longer than one day. Clients
 * show as initials, as on the week board and the map; the link opens the record.
 */
export async function VisitsTable({ visits, header, withDate = false }: { visits: VisitSummary[]; header?: React.ReactNode; withDate?: boolean }) {
  const { lang } = await getWords();
  return (
    <Card>
      {header}
      <Table hover stack="3xl">
        <thead>
          <tr>
            <th scope="col">{withDate ? "When" : "Time"}</th>
            <th scope="col">Client</th>
            <th scope="col" className="hidden @3xl:table-cell">Consultant</th>
            <th scope="col" className="hidden @4xl:table-cell">Service</th>
            <th scope="col" className="hidden @5xl:table-cell">Checked in</th>
            <th scope="col">Verification</th>
            <th scope="col" className="hidden @4xl:table-cell text-right">Units</th>
          </tr>
        </thead>
        <tbody>
          {visits.map((v) => {
            const state = visitState(v, lang);
            const length = v.minutes;
            return (
              <tr key={v.id}>
                <td className="whitespace-nowrap tabular-nums">
                  {withDate && <div className="text-secondary">{shortWeekday(v.scheduledStart.day)}</div>}
                  <Link href={`/visits/${v.id}`} className="link link-hover font-semibold">
                    {clockRange(v.scheduledStart.time, v.scheduledEnd.time)}
                  </Link>
                  <span className="text-secondary @3xl:hidden"> · {v.staff.name}</span>
                </td>
                <th scope="row">
                  <Link href={`/clients/${v.client.id}`} className="link link-hover">{clientInitials(v.client)}</Link>
                </th>
                <td className="hidden @3xl:table-cell">{v.staff.name}</td>
                <td className="hidden @4xl:table-cell">
                  <div className="flex flex-col gap-0.5">
                    <span>{v.service.kind ? words.service[v.service.kind] : v.service.name}</span>
                    <span className="text-secondary">{words.visitLocation[v.location]}</span>
                  </div>
                </td>
                <td className="hidden whitespace-nowrap tabular-nums @5xl:table-cell">
                  {v.checkIn ? (
                    <div className="flex flex-col gap-0.5">
                      <span>
                        {clock(v.checkIn.time)}
                        {v.checkOut && `–${clock(v.checkOut.time)}`}
                      </span>
                      <span className="text-secondary">{length !== null ? duration(length) : "Still there"}</span>
                    </div>
                  ) : (
                    <span className="text-secondary">Not yet</span>
                  )}
                </td>
                <td>
                  <StateLabel {...state} />
                </td>
                <td className="hidden whitespace-nowrap text-right tabular-nums @4xl:table-cell">
                  {v.units !== null ? unitsText(v.units, v.service.unit) : <span className="text-secondary">None yet</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
