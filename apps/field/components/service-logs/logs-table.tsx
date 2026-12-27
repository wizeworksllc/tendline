"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { MY_LOG_SORT_START, type MyLogSort, type MyServiceLogRow, type MyServiceLogs, type NoteScope } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { ChevronRight } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel, statusTone } from "@/components/state-label";
import { clientName } from "@/lib/format";
import { logColumns, openLogHref } from "@/lib/service-logs";

/**
 * VISIT-19, D-148: the person's own service logs, the same table as the
 * office's: who, when, the service and its units with what was done under
 * them, and where it stands with what comes next. A row opens the log over the
 * list (D-64); a column's name sorts the list (D-155). In a narrow space each row is a card.
 * D-161, `record` is whose page it is on: an individual's own leaves them out, a place's keeps each face on a phone.
 * short is the newest few on a record's first tab, with no sorting.
 */
export function LogsTable({ list, record, short = false }: { list: Pick<MyServiceLogs, "items" | "view" | "today">; record?: NoteScope["of"]; short?: boolean }) {
  const { lang, t, terms, f } = useWords();
  const w = t.serviceLogs;
  const person = record !== "client";
  const col = logColumns({ lang, t }, record && listPageWords(lang).record.state);
  const start = MY_LOG_SORT_START[list.view];
  const head = (key: MyLogSort) => (short ? <th scope="col">{col[key].label}</th> : <SortHead column={col[key]} start={start} />);
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            {person && head("client")}
            {head("visit")}
            {head("service")}
            {head("status")}
            <th className="@max-xl:hidden"><span className="sr-only">{w.open}</span></th>
          </tr>
        </thead>
        <tbody>
          {list.items.map((n) => {
            const v = n.visit;
            const name = clientName(v.client);
            const from = v.checkIn ?? v.scheduledStart;
            const to = v.checkOut ?? v.scheduledEnd;
            const day = f.label(f.shortDay(v.scheduledStart.day));
            const open = (children: React.ReactNode) => (
              <Link href={openLogHref(v.id)} scroll={false} className="row-link whitespace-nowrap font-semibold" aria-label={w.row(name, f.shortDay(v.scheduledStart.day))}>
                {children}
              </Link>
            );
            const times = <span className="text-sm whitespace-nowrap text-secondary tabular-nums">{f.clockRange(from.time, to.time)}</span>;
            return (
              <tr key={v.id} className="row-link-host @max-xl:pe-10">
                <th scope="row" className="font-normal @max-xl:self-start @max-xl:flex-1 @max-xl:basis-0">
                  {person ? (
                    <div className="flex min-w-0 items-center gap-3">
                      <PersonAvatar name={name} size="sm" label={false} className={`flex-none ${record ? "" : "@max-xl:hidden"}`} />
                      {open(name)}
                    </div>
                  ) : (
                    <div className="flex flex-col tabular-nums">
                      {open(day)}
                      {times}
                    </div>
                  )}
                </th>
                {person && (
                  <td className="whitespace-nowrap tabular-nums @max-xl:order-2 @max-xl:basis-full">
                    <div className="flex flex-col @max-xl:flex-row @max-xl:items-baseline @max-xl:gap-2">
                      <span>{day}</span>
                      {times}
                    </div>
                  </td>
                )}
                <td className="w-full max-w-0 min-w-56 @max-xl:order-3 @max-xl:basis-full @max-xl:max-w-none">
                  <div className="flex min-w-0 flex-col">
                    <span className="flex min-w-0 whitespace-pre">
                      <span className="truncate font-semibold" title={v.service.name}>{v.service.name}</span>
                      {v.units !== null && <span className="flex-none text-secondary"> · {f.units(v.units, v.service.unit)}</span>}
                    </span>
                    <span className="truncate text-sm text-secondary" title={n.servicesPerformed ?? undefined}>{n.servicesPerformed ?? w.notWritten}</span>
                  </div>
                </td>
                {/* In a card the state is beside the name (D-148). */}
                <td className="@max-xl:order-1">
                  <div className="flex flex-col items-start gap-0.5 whitespace-nowrap @max-xl:items-end">
                    {v.status === "in_progress" ? <StateLabel text={t.visit.notSubmitted} tone="warning" /> : <StateLabel text={terms.visitStatus[v.status]} tone={statusTone(v.status)} />}
                    <Next row={n} today={list.today} />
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

/** Under the badge: when it is due, who asked for a fix, or when it was submitted or approved. */
function Next({ row: n, today }: { row: MyServiceLogRow; today: string }) {
  const { t, f } = useWords();
  const w = t.serviceLogs;
  if (n.group === "late" && n.dueAt) return <span className="text-sm font-semibold text-error">{w.wasDue(f.dayTime(n.dueAt, today))}</span>;
  const text =
    n.group === "sent_back"
      ? w.asked(n.sentBack?.by?.name.split(" ")[0] ?? f.label(w.office))
      : n.group === "to_submit"
        ? n.dueAt && w.submitBy(f.dayTime(n.dueAt, today))
        : n.group === "review"
          ? n.submittedAt && w.submitted(f.monthDay(n.submittedAt.day))
          : n.approvedAt && w.approved(f.monthDay(n.approvedAt.day));
  return text ? <span className="text-sm text-secondary">{text}</span> : null;
}
