"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { listSort, visitPageSorts, visitPageStart, type ApprovalItem, type VisitPageView } from "@tendline/contracts";
import { visitStage } from "@tendline/domain";
import { PhoneCall } from "@tendline/ui/icons";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { SortHead } from "@tendline/ui/list-page";
import { PersonAvatar } from "@/components/person-avatar";
import { useLogColumns, useUsageApp } from "@/components/service-logs/usage";
import { StateLabel } from "@/components/state-label";
import { useWords } from "@/components/lang";
import { clientLabel, fullName } from "@/lib/clients";
import { doneLine, openLogHref } from "@/lib/service-logs";
import { flagReason, stageState } from "@/lib/visits";
import { daysWaiting, waitingSince } from "../../waiting";

/**
 * D-169, VISIT-35: the visits, on the List and under the Day's timeline: when, who, the service with what was done or
 * where it stands, by whom, and its stage. In review and Sent back also say why; In review says for how long. A column's
 * name sorts the list (D-155). Where the columns do not all fit, what was done goes under the name; on a phone a row is
 * a card. The row opens the visit: one link over the whole row (D-64).
 * day: every visit is on one day, so When is only the time. fullNames: CLIENT-01, false shows initials.
 */
export function VisitRows({ items, view, today, day = false, fullNames = true }: { items: (Omit<ApprovalItem, "last"> & { last?: ApprovalItem["last"] })[]; view: VisitPageView; today: string; day?: boolean; fullNames?: boolean }) {
  const { lang, t: words, terms, f } = useWords();
  const p = words.visits.page;
  const waiting = view === "review" && !day;
  const app = useUsageApp();
  const col = useLogColumns();
  const start = day ? "visit" : visitPageStart(view);
  const sorting = { now: listSort(app.params.get("sort"), visitPageSorts(day ? "all" : view), start), start, at: app };
  const whatOf = (v: (typeof items)[number]): string | null => {
    const stage = visitStage(v);
    if (stage === "booked") return p.notStarted;
    if (stage === "late") return words.shared.visit.notCheckedIn;
    if (stage === "missed") return v.missed && terms.missedReason[v.missed.reason];
    if (stage === "cancelled") return null;
    if (stage === "now") return v.checkIn && p.checkedInAt(f.clock(v.checkIn.time));
    return doneLine(v) ?? p.noLog;
  };
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{words.visits.visits.title}</caption>
        <thead>
          <tr>
            <SortHead column={col.visit} {...sorting} />
            <SortHead column={col.client} {...sorting} />
            <SortHead column={col.service} {...sorting} className="@max-4xl:hidden" />
            <SortHead column={col.staff} {...sorting} className="@max-4xl:hidden" />
            <SortHead column={col.status} {...sorting} />
            {waiting && <SortHead column={col.waiting} {...sorting} className="text-end @max-5xl:hidden" />}
            <OpenHead label={words.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((v) => {
            const name = fullNames ? fullName(v.client) : clientLabel(v.client, false);
            const date = f.label(f.shortDay(v.scheduledStart.day));
            const time = f.clockRange((v.checkOut ? v.checkIn! : v.scheduledStart).time, (v.checkOut ?? v.scheduledEnd).time);
            const what = whatOf(v);
            const wait = waiting ? words.visits.approvals.waited(daysWaiting(waitingSince(v, v.last), today)) : null;
            const service = `${v.service.name}${v.units !== null ? ` · ${f.units(v.units, v.service.unit)}` : ` · ${f.duration(v.scheduledMinutes)}`}`;
            return (
              <tr key={v.id} className="row-link-host">
                <td className="whitespace-nowrap tabular-nums @max-xl:order-3 @max-xl:basis-full">
                  <span className="flex flex-col @max-xl:flex-row @max-xl:gap-2">
                    {!day && <span className="font-semibold @max-xl:font-normal">{date}</span>}
                    <span className={day ? "font-semibold @max-xl:font-normal" : "text-sm text-secondary @max-xl:text-base"}>{time}</span>
                    <span className="hidden truncate text-secondary @max-xl:inline">· {v.staff.name}</span>
                  </span>
                </td>
                <th scope="row" className="font-normal @4xl:max-w-56 @max-4xl:w-full @max-4xl:max-w-0 @max-xl:order-1 @max-xl:w-auto @max-xl:max-w-none @max-xl:flex-1">
                  <span className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={name} photoId={null} size="sm" label={false} className="flex-none" />
                    <span className="flex min-w-0 flex-col">
                      <Link href={openLogHref(v.id, day ? {} : { view })} scroll={false} className="row-link min-w-0 truncate font-semibold" aria-label={p.row(name, `${date}, ${time}`, v.staff.name)}>
                        {name}
                      </Link>
                      {what && <span className="hidden truncate text-sm text-secondary @xl:@max-4xl:block" title={what}>{what}</span>}
                    </span>
                  </span>
                </th>
                <td className="w-full max-w-0 min-w-56 @xl:@max-4xl:hidden @max-xl:order-4 @max-xl:max-w-none @max-xl:basis-full">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold @max-xl:hidden" title={v.service.name}>{service}</span>
                    {what && <span className="truncate text-sm text-secondary" title={what}>{what}</span>}
                  </span>
                </td>
                <td className="whitespace-nowrap @max-4xl:hidden">{v.staff.name}</td>
                <td className="@max-xl:order-2">
                  <span className="flex flex-col items-start gap-0.5">
                    <StateLabel {...stageState(v, lang)} />
                    {wait && <span className="hidden text-sm whitespace-nowrap text-secondary @max-5xl:inline">{wait}</span>}
                    <Why v={v} view={view} />
                    {/* VISIT-01: a late visit gets a way to reach the consultant at once. */}
                    {v.late && v.staff.phone && (
                      <a href={`tel:${v.staff.phone.replace(/[^\d+]/g, "")}`} className="btn btn-sm row-link-over print:hidden" aria-label={words.visits.table.callName(v.staff.name)}>
                        <PhoneCall aria-hidden />
                        {words.visits.table.call}
                      </a>
                    )}
                  </span>
                </td>
                {waiting && <td className="text-end whitespace-nowrap tabular-nums text-secondary @max-5xl:hidden">{wait}</td>}
                <OpenCell />
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}

/** APPR-02: under the badge, why it waits: the first check that failed, or what was asked when it was sent back. */
function Why({ v, view }: { v: Pick<ApprovalItem, "flags"> & { last?: ApprovalItem["last"] }; view: VisitPageView }) {
  const { lang, t: words } = useWords();
  if (view !== "review" && view !== "sent_back") return null;
  const [first, ...rest] = v.flags;
  const text = v.last && v.last.decision !== "auto_approved" && v.last.comment ? v.last.comment : first ? flagReason(first, lang) + (rest.length ? words.visits.approvals.andMore(rest.length) : "") : null;
  return text ? <span className="line-clamp-2 w-48 text-sm text-secondary @max-xl:hidden">{text}</span> : null;
}
