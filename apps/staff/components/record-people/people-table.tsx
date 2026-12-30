"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { CLIENT_SORT_START, type ClientListEntry, type ClientSort } from "@tendline/contracts";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { useWords } from "@/components/lang";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { authState, fullName } from "@/lib/clients";
import { peopleColumns } from "./columns";

/** Whose list it is. A center's shows how much of each authorization is used. */
export type PeopleOf = "center" | "staff";

/**
 * D-161: the individuals inside a Regional Center's or a staff member's record. A row opens the individual's record.
 * short: the first few on the record's first tab, with no sorting.
 */
export function RecordPeopleTable({ of, items, today, short = false }: { of: PeopleOf; items: ClientListEntry[]; today: string; short?: boolean }) {
  const { lang, t, terms, f } = useWords();
  const w = t.office.records.people;
  const columns = peopleColumns(t);
  const head = (key: ClientSort, className?: string) =>
    short ? <th scope="col" className={className}>{columns[key].label}</th> : <SortHead column={columns[key]} start={CLIENT_SORT_START} {...(className ? { className } : {})} />;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{t.clients.list.title}</caption>
        <thead>
          <tr>
            {head("name")}
            {of === "center" && head("used", short ? "" : "@xl:@max-4xl:hidden")}
            {head("visit")}
            {head("ending")}
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((c) => {
            const next = c.nextAuthorization;
            const state = next && authState(next, today, lang);
            const under = [c.status !== "active" && terms.clientStatus[c.status], c.uci && `UCI ${c.uci}`].filter(Boolean).join(" · ");
            return (
              <tr key={c.id} className="row-link-host">
                <th scope="row" className={`font-normal ${short ? "max-w-40" : "max-w-64"} @max-xl:max-w-none`}>
                  <span className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={fullName(c)} photoId={c.photoId} size="sm" label={false} className="flex-none" />
                    <span className="flex min-w-0 flex-col">
                      <Link href={`/individuals/${c.id}`} className="row-link truncate font-semibold">{fullName(c)}</Link>
                      {under && <span className="truncate text-sm text-secondary">{under}</span>}
                    </span>
                  </span>
                </th>
                {of === "center" && (
                  <td className={short ? "" : "@xl:@max-4xl:hidden"}>{next ? <UnitsBar used={next.unitsUsed} authorized={next.unitsAuthorized} unit={next.unit} period={next.unitsPeriod} short /> : <span className="text-secondary">{t.clients.list.noOpenAuth}</span>}</td>
                )}
                <td className="whitespace-nowrap">
                  {c.nextVisit ? (
                    <span className="flex flex-col @max-xl:flex-row @max-xl:gap-x-1.5">
                      <span className="font-semibold">{f.label(f.shortDay(c.nextVisit.start.day))}</span>
                      <span className="text-sm text-secondary @max-xl:text-base">{f.clock(c.nextVisit.start.time)}</span>
                    </span>
                  ) : (
                    <span className="text-secondary">{t.clients.list.noneBooked}</span>
                  )}
                </td>
                <td>
                  <span className="flex flex-col items-start gap-1">
                    {next && state ? (
                      // The day itself, not how far off it is: "Ends Jan 14".
                      <StateLabel tone={state.tone} text={state.tone === "warning" ? t.clients.list.ends(f.dateShort(next.endDate)) : w.open} />
                    ) : (
                      <StateLabel tone={c.status === "active" ? "warning" : "muted"} text={w.noAuthorization} />
                    )}
                    {/* A middle width: the units are under the badge, for they have no room of their own. */}
                    {of === "center" && !short && next && (
                      <span className="hidden @xl:@max-4xl:block">
                        <UnitsBar used={next.unitsUsed} authorized={next.unitsAuthorized} unit={next.unit} period={next.unitsPeriod} short />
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
