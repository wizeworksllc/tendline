// D-161: the tables of a community partner's record: who belongs there, their incidents, and the sessions for its staff.
// `short`: the first few, on Overview, with no sorting.
import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import {
  incidentSortStart,
  PARTNER_PERSON_SORT_START,
  SESSION_SORT_START,
  type FacilitySession,
  type IncidentRow,
  type IncidentSort,
  type IncidentView,
  type PartnerDetail,
  type PartnerPersonSort,
  type SessionSort,
} from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { clientLabel, kindName } from "@/lib/incidents";
import { getWords } from "@/lib/lang";
import { flagReason } from "@/lib/visits";
import { sessionOpens, sessionState } from "./partners";
import { CancelSessionDialog } from "./session-dialogs";

type Columns<K extends string> = Record<K, SortColumn<K>>;
export function personColumns(t: StaffWords): Columns<PartnerPersonSort> {
  const w = t.office.partners;
  return {
    name: { key: "name", label: w.individual, holds: "text" },
    consultant: { key: "consultant", label: w.consultant, holds: "text" },
    last: { key: "last", label: w.lastVisit, holds: "date" },
    next: { key: "next", label: w.nextVisit, holds: "date" },
  };
}
export function sessionColumns(t: StaffWords): Columns<SessionSort> {
  return {
    when: { key: "when", label: t.settings.when, holds: "date" },
    what: { key: "what", label: t.settings.facilities.what, holds: "text" },
    who: { key: "who", label: t.settings.who, holds: "text" },
    state: { key: "state", label: t.settings.facilities.state, holds: "status" },
  };
}
export function incidentColumns(t: StaffWords): Columns<Exclude<IncidentSort, "reporter">> {
  const w = t.quality.incidents;
  return {
    client: { key: "client", label: t.office.partners.individual, holds: "text" },
    kind: { key: "kind", label: t.settings.facilities.what, holds: "text" },
    when: { key: "when", label: w.colWhen, holds: "date" },
    state: { key: "state", label: w.colState, holds: "status" },
  };
}

function Head<K extends string>({ column, start, short, className }: { column: SortColumn<K>; start: string; short: boolean; className?: string }) {
  if (short) return <th scope="col" className={className}>{column.label}</th>;
  return <SortHead column={column} start={start} {...(className ? { className } : {})} />;
}

/** CLIENT-01: who belongs here, who works with them, and their visits for a reader of the schedule. */
export async function PeopleTable({ items, visits, short = false }: { items: PartnerDetail["individuals"]; visits: boolean; short?: boolean }) {
  const { t, f } = await getWords();
  const w = t.office.partners;
  const col = personColumns(t);
  const head = { start: PARTNER_PERSON_SORT_START, short };
  const quiet = <span className="text-secondary">{w.none}</span>;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.individuals}</caption>
        <thead>
          <tr>
            <Head column={col.name} {...head} />
            <Head column={col.consultant} {...head} />
            {visits && <Head column={col.last} className="@max-xl:hidden" {...head} />}
            {visits && <Head column={col.next} {...head} />}
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((x) => {
            const [first, ...others] = x.consultants;
            const name = `${x.firstName} ${x.lastName}`;
            return (
              <RowShown key={x.id} id={x.id}>
                <tr className="row-link-host">
                  <th scope="row" className="max-w-64 font-normal @max-xl:max-w-none">
                    <span className="flex min-w-0 items-center gap-3">
                      <PersonAvatar name={name} photoId={null} size="sm" label={false} className="flex-none" />
                      <span className="flex min-w-0 flex-col">
                        <Link href={`/individuals/${x.id}`} className="row-link truncate font-semibold">{name}</Link>
                        {x.uci && <span className="truncate text-sm text-secondary">UCI {x.uci}</span>}
                      </span>
                    </span>
                  </th>
                  <td className="@max-xl:basis-full">
                    {first ? (
                      <span className="flex min-w-0 items-center gap-2">
                        <PersonAvatar name={first} photoId={null} size="xs" label={false} className="flex-none" />
                        <span className="min-w-0">{others.length ? w.andMore(first, others.length) : first}</span>
                      </span>
                    ) : (
                      quiet
                    )}
                  </td>
                  {visits && <td className="whitespace-nowrap @max-xl:hidden">{x.lastVisit ? f.dateShort(x.lastVisit) : quiet}</td>}
                  {visits && (
                    <td className="whitespace-nowrap">
                      {x.nextVisit ? (
                        <span className="flex flex-col @max-xl:flex-row @max-xl:gap-x-1.5">
                          <span className="font-semibold">{f.label(f.shortDay(x.nextVisit.day))}</span>
                          <span className="text-sm text-secondary @max-xl:text-base">{f.clock(x.nextVisit.time)}</span>
                        </span>
                      ) : (
                        <span className="text-secondary">{w.noVisit}</span>
                      )}
                    </td>
                  )}
                  <OpenCell />
                </tr>
              </RowShown>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}

/** QA-01, QA-02: incidents about the individuals here, that the reader may see. A row opens the incident. */
export async function IncidentsTable({ items, today, view = "all", short = false }: { items: IncidentRow[]; today: string; view?: IncidentView; short?: boolean }) {
  const { lang, t: words, terms, f } = await getWords();
  const t = words.quality.incidents;
  const w = words.office.records.partner;
  const col = incidentColumns(words);
  const head = { start: incidentSortStart(view), short };
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{t.title}</caption>
        <thead>
          <tr>
            <Head column={col.client} {...head} />
            <Head column={col.kind} {...head} />
            <Head column={col.when} {...head} />
            <Head column={col.state} {...head} />
            <OpenHead label={words.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((x) => {
            const when = f.label(f.dayTime(x.occurredAt, today));
            const kind = kindName(x.kind, lang, terms);
            return (
              <tr key={x.id} className="row-link-host">
                <th scope="row" className="max-w-64 font-normal @max-xl:max-w-none">
                  <span className="flex min-w-0 items-center gap-3">
                    {x.client && <PersonAvatar name={`${x.client.firstName} ${x.client.lastName}`} photoId={null} size="sm" label={false} className="flex-none" />}
                    <Link href={`/incidents/${x.id}`} className="row-link min-w-0 truncate font-semibold" aria-label={`${clientLabel(x, words.quality.incidents)}: ${t.openIncident(kind, when)}`}>{clientLabel(x, words.quality.incidents)}</Link>
                  </span>
                </th>
                <td className="w-full max-w-0 min-w-36 @max-xl:max-w-none @max-xl:basis-full">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold">{kind}</span>
                    <span className="truncate text-sm text-secondary">{w.writtenBy(x.reportedBy.name)}</span>
                  </span>
                </td>
                <td className="whitespace-nowrap">{when}</td>
                <td>{x.reviewed ? <StateLabel text={t.reviewed} tone="ok" /> : <StateLabel text={t.waiting} tone="warning" />}</td>
                <OpenCell />
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}

/**
 * VISIT-10: training and consulting for the partner's own staff. On Overview a row opens what can be done to it; on the
 * tab a booked one has its two buttons, Change and Cancel, and one to fix has Fix.
 */
export async function SessionsTable({ items, canEdit, short = false }: { items: FacilitySession[]; canEdit: boolean; short?: boolean }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.office.partners;
  const col = sessionColumns(t);
  const head = { start: SESSION_SORT_START, short };
  const buttons = canEdit && !short;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.sessions}</caption>
        <thead>
          <tr>
            <Head column={col.when} {...head} />
            <Head column={col.what} {...head} />
            <Head column={col.who} {...head} />
            <Head column={col.state} {...head} />
            {buttons ? <th scope="col" className="w-px"><span className="sr-only">{t.settings.actions}</span></th> : <OpenHead label={t.shared.index.open} />}
          </tr>
        </thead>
        <tbody>
          {items.map((s) => {
            const opens = sessionOpens(s, canEdit);
            const day = f.label(f.shortDay(s.scheduledStart.day));
            const bill = s.invoice ? (s.invoice.number ? t.settings.facilities.invoiceNo(s.invoice.number) : w.onDraft) : s.status === "done" ? w.notBilled : null;
            // Under the badge: why, who entered it, or its bill. One line on Overview.
            const notes = [s.flags[0] && flagReason(s.flags[0], lang), s.held && (s.held.by ? w.heldBy(s.held.by) : w.heldByOffice), s.cancelReason].filter(Boolean);
            const link = !buttons && opens;
            return (
              <RowShown key={s.id} id={s.id}>
                <tr className={link ? "row-link-host" : undefined}>
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col">
                      {link ? <Link href={link} scroll={false} className="row-link font-semibold whitespace-nowrap">{day}</Link> : <span className="font-semibold whitespace-nowrap">{day}</span>}
                      <span className="text-sm whitespace-nowrap text-secondary">{f.clockRange((s.checkIn ?? s.scheduledStart).time, (s.checkOut ?? s.scheduledEnd).time)}</span>
                    </span>
                  </th>
                  <td className="w-full max-w-0 min-w-36 @max-xl:max-w-none @max-xl:basis-full">
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold">{terms.service[s.service]}</span>
                      {s.topic && <span className="truncate text-sm text-secondary" title={s.topic}>{s.topic}</span>}
                    </span>
                  </td>
                  <td>
                    <span className="flex min-w-0 items-center gap-2">
                      <PersonAvatar name={s.staff.name} photoId={null} size="xs" label={false} className="flex-none" />
                      <span className="min-w-0">{s.staff.name}</span>
                    </span>
                  </td>
                  <td>
                    <span className="flex flex-col items-start gap-0.5">
                      <StateLabel {...sessionState(s, lang)} />
                      {!short && notes.map((n) => <span key={String(n)} className="text-sm text-secondary">{n}</span>)}
                      {!short && bill && (s.invoice ? <Link className="link text-sm" href={`/billing/private-pay/${s.invoice.id}`}>{bill}</Link> : <span className="text-sm text-secondary">{bill}</span>)}
                    </span>
                  </td>
                  {buttons ? (
                    <td className="w-px text-end whitespace-nowrap">
                      {s.overdue && opens ? (
                        <Link href={opens} scroll={false} className="btn btn-sm max-sm:min-h-11">{w.fix}</Link>
                      ) : (
                        s.status === "scheduled" && opens && (
                          <span className="flex justify-end gap-1.5">
                            <Link href={opens} scroll={false} className="btn btn-sm max-sm:min-h-11">{t.settings.facilities.change}</Link>
                            <CancelSessionDialog session={s} />
                          </span>
                        )
                      )}
                    </td>
                  ) : link ? (
                    <OpenCell />
                  ) : (
                    <td className="@max-3xl:hidden" />
                  )}
                </tr>
              </RowShown>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
