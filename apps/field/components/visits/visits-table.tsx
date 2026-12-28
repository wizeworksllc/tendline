"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { myVisitStart, type MyVisitRow, type MyVisits } from "@tendline/contracts";
import { ChevronRight } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { LogNext } from "@/components/service-logs/logs-table";
import { StateLabel } from "@/components/state-label";
import { clientName } from "@/lib/format";
import { logColumns, myStage, stageTone, visitPath } from "@/lib/visits";

/**
 * D-169: the person's own visits: when, who with what was done under the name, and where each stands. A row opens the
 * visit beside the list (D-64); a column's name sorts it (D-155). In a narrow space each row is a card: the face, the
 * name and the state, then the day, then what was done.
 */
export function VisitsTable({ list }: { list: Pick<MyVisits, "items" | "view" | "today"> }) {
  const { lang, t, terms, f } = useWords();
  const w = t.serviceLogs;
  const col = logColumns({ lang, t });
  const start = myVisitStart(list.view);
  /** What was done, or what there is to say before it is written. */
  const line = ({ visit: v, servicesPerformed }: MyVisitRow, stage: ReturnType<typeof myStage>) =>
    servicesPerformed ?? (stage === "now" && v.checkIn ? w.checkedIn(f.clock(v.checkIn.time)) : stage === "log" || stage === "sent_back" ? w.noLog : v.service.name);
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <SortHead column={{ ...col.visit, label: w.when }} start={start} />
            <SortHead column={{ ...col.client, label: w.personDone }} start={start} />
            <SortHead column={col.status} start={start} />
            <th className="@max-xl:hidden"><span className="sr-only">{w.open}</span></th>
          </tr>
        </thead>
        <tbody>
          {list.items.map((n) => {
            const v = n.visit;
            const stage = myStage(v);
            const name = clientName(v.client);
            const from = v.checkIn ?? v.scheduledStart;
            const to = v.checkOut ?? v.scheduledEnd;
            const day = f.label(f.shortDay(v.scheduledStart.day));
            const times = f.clockRange(from.time, to.time);
            return (
              <tr key={v.id} className="row-link-host @max-xl:pe-10">
                <td className="whitespace-nowrap tabular-nums @max-xl:hidden">
                  <div className="flex flex-col">
                    <span className="font-semibold">{day}</span>
                    <span className="text-sm text-secondary">{times}</span>
                  </div>
                </td>
                <th scope="row" className="w-full max-w-0 min-w-56 font-normal @max-xl:max-w-none @max-xl:min-w-0 @max-xl:flex-1 @max-xl:basis-0">
                  <div className="flex min-w-0 items-center gap-3 @max-xl:items-start">
                    <PersonAvatar name={name} size="sm" label={false} className="flex-none" />
                    <span className="flex min-w-0 flex-col">
                      <Link href={visitPath(v)} scroll={false} className="row-link truncate font-semibold" aria-label={w.row(name, f.shortDay(v.scheduledStart.day))}>
                        {name}
                      </Link>
                      <span className="text-sm whitespace-nowrap tabular-nums @xl:hidden">{f.label(f.monthDay(v.scheduledStart.day))}, {times}</span>
                      <span className="truncate text-sm text-secondary" title={n.servicesPerformed ?? undefined}>{line(n, stage)}</span>
                    </span>
                  </div>
                </th>
                <td className="@max-xl:self-start">
                  <div className="flex flex-col items-start gap-0.5 whitespace-nowrap @max-xl:items-end">
                    <StateLabel text={terms.visitStage[stage]} tone={stageTone(stage)} />
                    {(stage === "log" || stage === "sent_back") && n.group && <LogNext row={{ ...n, group: n.group }} today={list.today} />}
                  </div>
                </td>
                <td className="w-8 @max-xl:absolute @max-xl:end-4 @max-xl:top-1/2 @max-xl:-translate-y-1/2">
                  <ChevronRight aria-hidden className="size-4 text-secondary" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
