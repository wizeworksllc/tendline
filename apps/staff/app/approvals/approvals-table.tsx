"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { APPROVAL_SORT_START, approvalSorts, listSort, type ApprovalItem, type ApprovalView } from "@tendline/contracts";
import { ChevronRight } from "@tendline/ui/icons";
import { SortHead } from "@tendline/ui/list-page";
import { PersonAvatar } from "@/components/person-avatar";
import { useLogColumns, useUsageApp } from "@/components/service-logs/usage";
import { ServiceDone } from "@/components/service-done";
import { StateLabel } from "@/components/state-label";
import { fullName } from "@/lib/clients";
import { logState, openLogHref } from "@/lib/service-logs";
import { flagReason } from "@/lib/visits";
import { useWords } from "@/components/lang";
import { daysWaiting, waitingSince } from "./waiting";

/**
 * D-146: the service logs. The service and its units on one line, what was done under them in one grey line,
 * whole on hover. To review and Sent back also say why; To review says for how
 * long, the longest first. A column's name sorts the list (D-155). The row opens the log (D-64):
 * one link, stretched over the whole row, so keyboard and screen reader meet it once with the row's name.
 */
export function ApprovalsTable({ items, view, today }: { items: ApprovalItem[]; view: ApprovalView; today: string }) {
  const { lang, t: words, f } = useWords();
  const t = words.visits.approvals;
  const w = words.serviceLogs;
  const waiting = view === "review";
  const app = useUsageApp();
  const col = useLogColumns();
  const start = APPROVAL_SORT_START[view];
  const sorting = { now: listSort(app.params.get("sort"), approvalSorts(view), start), start, at: app };
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <SortHead column={col.client} {...sorting} />
            <SortHead column={col.visit} {...sorting} />
            <SortHead column={col.service} {...sorting} />
            <SortHead column={col.staff} {...sorting} className={waiting ? "@max-6xl:hidden" : "@max-4xl:hidden"} />
            <SortHead column={col.status} {...sorting} />
            {waiting && <SortHead column={col.waiting} {...sorting} className="text-end" />}
            <th className="@max-xl:hidden"><span className="sr-only">{w.open}</span></th>
          </tr>
        </thead>
        <tbody>
          {items.map((v) => {
            const from = v.checkIn ?? v.scheduledStart;
            const to = v.checkOut ?? v.scheduledEnd;
            const name = fullName(v.client);
            const state = logState(v.status, lang);
            return (
              <tr key={v.id} className="row-link-host">
                <th scope="row" className="max-w-56 font-normal @max-xl:max-w-none">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={name} photoId={null} size="sm" label={false} className="flex-none" />
                    <div className="flex min-w-0 flex-col">
                    <Link href={openLogHref(v.id, { view })} scroll={false} className="row-link min-w-0 truncate font-semibold" aria-label={t.row(name, f.shortDay(v.scheduledStart.day), v.staff.name)}>
                      {name}
                    </Link>
                    {v.client.uci && <span className="text-sm text-secondary">UCI {v.client.uci}</span>}
                    </div>
                  </div>
                </th>
                <td className="whitespace-nowrap tabular-nums">
                  <div className="flex flex-col @max-xl:flex-row @max-xl:items-baseline @max-xl:gap-2">
                    <span>{f.label(f.shortDay(v.scheduledStart.day))}</span>
                    <span className="text-sm text-secondary">{f.clockRange(from.time, to.time)}</span>
                  </div>
                </td>
                <td className="w-full max-w-0 min-w-56 @xl:@max-4xl:min-w-48 @max-xl:basis-full @max-xl:max-w-none">
                  <ServiceDone visit={v} words={words} f={f} />
                </td>
                {/* Where the columns do not all fit, the name is under the state. */}
                <td className={`whitespace-nowrap ${waiting ? "@xl:@max-6xl:hidden" : "@xl:@max-4xl:hidden"}`}>{v.staff.name}</td>
                <td>
                  <div className="flex flex-col items-start gap-0.5">
                    <StateLabel text={state.text} tone={state.tone} />
                    <span className={`hidden text-sm whitespace-nowrap text-secondary ${waiting ? "@xl:@max-6xl:inline" : "@xl:@max-4xl:inline"}`}>{v.staff.name}</span>
                    <Why v={v} view={view} />
                  </div>
                </td>
                {waiting && (
                  <td data-label={t.waitingHead} className="whitespace-nowrap text-end tabular-nums text-secondary">
                    {t.waited(daysWaiting(waitingSince(v, v.last), today))}
                  </td>
                )}
                <td className="w-8 @max-xl:hidden">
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

/** APPR-02: under the badge, why it waits: the first check that failed, or what was asked when it was sent back. */
function Why({ v, view }: { v: ApprovalItem; view: ApprovalView }) {
  const { lang, t: words } = useWords();
  if (view !== "review" && view !== "sent_back") return null;
  const [first, ...rest] = v.flags;
  const text = v.last && v.last.decision !== "auto_approved" && v.last.comment ? v.last.comment : first ? flagReason(first, lang) + (rest.length ? words.visits.approvals.andMore(rest.length) : "") : null;
  return text ? <span className="line-clamp-2 w-48 text-sm @max-xl:w-auto text-secondary">{text}</span> : null;
}
