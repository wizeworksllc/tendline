"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { listSort, MY_LOG_SORT_START, MY_LOG_SORTS, type MyServiceLogRow, type MyServiceLogs } from "@tendline/contracts";
import { ChevronRight } from "@tendline/ui/icons";
import { SortHead } from "@tendline/ui/list-page";
import { useWords } from "@/components/lang";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel, statusTone } from "@/components/state-label";
import { useLogColumns, useUsageApp } from "./usage";
import { clientName } from "@/lib/format";
import { openLogHref } from "@/lib/service-logs";

/**
 * VISIT-19, D-148: the person's own service logs, the same table as the
 * office's: who, when, the service and its units with what was done under
 * them, and where it stands with what comes next. A row opens the log over the
 * list (D-64); a column's name sorts the list (D-155). In a narrow space each row is a card.
 */
export function LogsTable({ list }: { list: MyServiceLogs }) {
  const { t, terms, f } = useWords();
  const w = t.serviceLogs;
  const app = useUsageApp();
  const col = useLogColumns();
  const start = MY_LOG_SORT_START[list.view];
  const sorting = { now: listSort(app.params.get("sort"), MY_LOG_SORTS, start), start, at: app };
  return (
    <Card>
      <Table size="sm" stack="2xl">
        <thead>
          <tr>
            <SortHead column={col.client} {...sorting} />
            <SortHead column={col.visit} {...sorting} />
            <SortHead column={col.service} {...sorting} />
            <SortHead column={col.status} {...sorting} />
            <th className="@max-2xl:hidden"><span className="sr-only">{w.open}</span></th>
          </tr>
        </thead>
        <tbody>
          {list.items.map((n) => {
            const v = n.visit;
            const name = clientName(v.client);
            const from = v.checkIn ?? v.scheduledStart;
            const to = v.checkOut ?? v.scheduledEnd;
            const day = f.label(f.shortDay(v.scheduledStart.day));
            return (
              <tr key={v.id} className="row-link-host @max-2xl:pe-10">
                <th scope="row" className="font-normal @max-2xl:self-start @max-2xl:flex-1 @max-2xl:basis-0">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={name} size="sm" label={false} className="flex-none @max-2xl:hidden" />
                    <Link href={openLogHref(v.id)} scroll={false} className="row-link whitespace-nowrap font-semibold" aria-label={w.row(name, f.shortDay(v.scheduledStart.day))}>
                      {name}
                    </Link>
                  </div>
                </th>
                <td className="whitespace-nowrap tabular-nums @max-2xl:order-2 @max-2xl:basis-full">
                  <div className="flex flex-col @max-2xl:flex-row @max-2xl:items-baseline @max-2xl:gap-2">
                    <span>{day}</span>
                    <span className="text-sm text-secondary">{f.clockRange(from.time, to.time)}</span>
                  </div>
                </td>
                <td className="w-full max-w-0 min-w-56 @max-2xl:order-3 @max-2xl:basis-full @max-2xl:max-w-none">
                  <div className="flex min-w-0 flex-col">
                    <span className="flex min-w-0 whitespace-pre">
                      <span className="truncate font-semibold" title={v.service.name}>{v.service.name}</span>
                      {v.units !== null && <span className="flex-none text-secondary"> · {f.units(v.units, v.service.unit)}</span>}
                    </span>
                    <span className="truncate text-sm text-secondary" title={n.servicesPerformed ?? undefined}>{n.servicesPerformed ?? w.notWritten}</span>
                  </div>
                </td>
                {/* In a card the state is beside the name (D-148). */}
                <td className="@max-2xl:order-1">
                  <div className="flex flex-col items-start gap-0.5 whitespace-nowrap @max-2xl:items-end">
                    {v.status === "in_progress" ? <StateLabel text={t.visit.notSubmitted} tone="warning" /> : <StateLabel text={terms.visitStatus[v.status]} tone={statusTone(v.status)} />}
                    <Next row={n} today={list.today} />
                  </div>
                </td>
                <td className="w-8 @max-2xl:absolute @max-2xl:end-4 @max-2xl:top-1/2 @max-2xl:-translate-y-1/2">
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
