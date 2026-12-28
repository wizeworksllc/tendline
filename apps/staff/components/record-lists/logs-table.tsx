"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { APPROVAL_SORT_START, type ApprovalItem, type ApprovalSort, type ApprovalView, type ServiceLogScope } from "@tendline/contracts";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { useWords } from "@/components/lang";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { ServiceDone } from "@/components/service-done";
import { useLogColumns } from "@/components/service-logs/usage";
import { StateLabel } from "@/components/state-label";
import { fullName } from "@/lib/clients";
import { openLogHref } from "@/lib/service-logs";
import { stageState } from "@/lib/visits";

/** Whose page it is: that person has no column. */
const MISSING = { client: "client", staff: "staff", facility: null, center: null, customer: null } satisfies Record<ServiceLogScope["of"], ApprovalSort | null>;

/**
 * D-161: the service logs inside a record, as rows of the Service logs page without the column the page itself says.
 * short: the newest few on a record's first tab, with no sorting and no consultant. A row opens the log beside the page.
 */
export function RecordLogsTable({ of, items, view = "all", short = false }: { of: ServiceLogScope["of"]; items: ApprovalItem[]; view?: ApprovalView; short?: boolean }) {
  const { lang, t: words, f } = useWords();
  const col = useLogColumns();
  const start = APPROVAL_SORT_START[view];
  const person = MISSING[of] !== "client";
  const staff = MISSING[of] !== "staff" && !short;
  const head = (key: ApprovalSort, className?: string) =>
    short ? <th scope="col" className={className}>{col[key].short ?? col[key].label}</th> : <SortHead column={col[key]} start={start} {...(className ? { className } : {})} />;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{words.visits.approvals.title}</caption>
        <thead>
          <tr>
            {person && head("client")}
            {head("visit")}
            {head("service")}
            {staff && head("staff", "@max-4xl:hidden")}
            {head("status")}
            <OpenHead label={words.serviceLogs.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((v) => {
            const name = fullName(v.client);
            const day = f.shortDay(v.scheduledStart.day);
            const state = stageState(v, lang);
            const open = (children: React.ReactNode, className: string) => (
              <Link href={openLogHref(v.id)} scroll={false} className={`row-link ${className}`} aria-label={words.visits.approvals.row(name, day, v.staff.name)}>{children}</Link>
            );
            const when = (
              <span className="flex flex-col whitespace-nowrap tabular-nums @max-xl:flex-row @max-xl:items-baseline @max-xl:gap-2">
                {person ? <span>{f.label(day)}</span> : open(f.label(day), "font-semibold")}
                <span className="text-sm text-secondary">{f.clockRange((v.checkIn ?? v.scheduledStart).time, (v.checkOut ?? v.scheduledEnd).time)}</span>
              </span>
            );
            return (
              <tr key={v.id} className="row-link-host">
                {person ? (
                  <>
                    <th scope="row" className="max-w-56 font-normal @max-xl:max-w-none">
                      <span className="flex min-w-0 items-center gap-3">
                        <PersonAvatar name={name} photoId={null} size="sm" label={false} className="flex-none" />
                        {open(name, "min-w-0 truncate font-semibold")}
                      </span>
                    </th>
                    <td>{when}</td>
                  </>
                ) : (
                  <th scope="row" className="font-normal">{when}</th>
                )}
                <td className={`w-full max-w-0 @max-xl:max-w-none @max-xl:basis-full ${short ? "min-w-40" : "min-w-48"}`}><ServiceDone visit={v} words={words} f={f} /></td>
                {staff && (
                  <td className="@max-4xl:hidden">
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      <PersonAvatar name={v.staff.name} photoId={null} size="sm" label={false} className="flex-none" />
                      {v.staff.name}
                    </span>
                  </td>
                )}
                <td>
                  <span className="flex flex-col items-start gap-0.5">
                    <StateLabel text={state.text} tone={state.tone} />
                    {staff && (
                      <span className="flex items-center gap-1.5 text-sm whitespace-nowrap text-secondary @4xl:hidden">
                        <PersonAvatar name={v.staff.name} photoId={null} size="xs" label={false} className="flex-none" />
                        {v.staff.name}
                      </span>
                    )}
                  </span>
                </td>
                <OpenCell />
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
