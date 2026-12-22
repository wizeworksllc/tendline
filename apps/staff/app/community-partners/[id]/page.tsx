import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Badge,
  Breadcrumb,
  Card,
  CardBody,
  EmptyState,
  Heading,
  MetadataItem,
  MetadataList,
  Stat,
  StatDesc,
  StatTitle,
  StatValue,
  Table,
} from "@wizeworks/silicaui-react";
import { facilityMapHref } from "@tendline/adapter-map";
import type { FacilityHours, FacilitySession, FacilitySessionList, PartnerDetail } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import { dayRuns, weekLines } from "@tendline/ui/week-lines";
import { CalendarDays, Clock, NotebookPen, Phone, UserRound, Users } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { getCustomers } from "@/app/billing/private-pay/data";
import { customerPage } from "@/app/billing/private-pay/customers";
import { getVerification } from "@/app/settings/visit-verification/data";
import { visitOptions } from "@/app/visits/data";
import { ActList } from "@/components/act-list";
import { PersonAvatar } from "@/components/person-avatar";
import { PhotoMenu } from "@/components/photo-dialog";
import { NotesTable } from "@/components/notes-table";
import { PlacePeopleCard } from "@/components/place-people/place-people";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { flagReason } from "@/lib/visits";
import { getFacilityHours, getPartner, getPlaceNotes, getSessions } from "../data";
import { saveFacilityHours } from "../actions";
import { WeekHoursDialog } from "@/components/week-hours";
import { EditFacilityDialog, PayerDialog } from "../dialogs";
import { noPayer, partnerPage, partnerTodo, sessionState, splitSessions } from "../partners";
import { CancelSessionDialog, FixSessionDialog, MoveSessionDialog, ScheduleSessionDialog, type OpenHours } from "../session-dialogs";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ all?: string }>;
}

/** Rows shown before "See all" (D-62): of the individuals, and of each group of sessions. "?all=" names the one list open in full. */
const PEOPLE_SHOWN = 5;
const SHOWN = 3;
const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.facilities.facility };
}

/**
 * VISIT-10, VISIT-17 (D-111): one partner with a place: what to fix, its
 * numbers, the individuals who belong there and the sessions for its staff,
 * beside who to call, its details and who is assigned.
 */
export default async function PartnerPage({ params, searchParams }: Props) {
  const [{ id }, { all }, can] = await Promise.all([params, searchParams, rights()]);
  const one = await getPartner(id);
  if (!one) notFound();
  const [sessions, { customers }, { rules }, { lang, t, terms }, week] = await Promise.all([
    // Sessions are part of the schedule, which billing does not read.
    can.see.visits ? Promise.all([getSessions(id), visitOptions()]) : null,
    getCustomers(),
    getVerification(),
    getWords(),
    getFacilityHours(id),
  ]);
  const f = one.facility;
  const w = t.office.partners;
  const payers = customers.filter((c) => c.active);
  const [list, options] = sessions ?? [];
  const open: OpenHours = { hours: week.windows, zone: options?.timesZone ?? null };
  const hw = hoursWords(lang).facility;

  return (
    <article aria-labelledby="partner-title" className="flex flex-col gap-6">
      <Breadcrumb>
        <li>
          <Link href="/community-partners">{t.settings.facilities.list}</Link>
        </li>
        <li>
          <span aria-current="page">{f.name}</span>
        </li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {f.photoId && <PersonAvatar name={f.name} photoId={f.photoId} shape="rounded" label={false} className="max-sm:hidden" />}
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 id="partner-title">{f.name}</h1>
              {!f.active && <Badge color="neutral" variant="soft">{t.settings.facilities.inactive}</Badge>}
            </div>
            <p className="text-secondary">{w.kindIn(terms.facilityType[f.type], f.city)}</p>
          </div>
        </div>
        {can.settings && (
          <div className="flex gap-2.5 max-sm:w-full max-sm:*:first:flex-1">
            {f.active && list && options && <ScheduleSessionDialog facility={f} staff={options.staff} today={list.today} open={open} />}
            {/* PLAT-12: a photo of the place, for those who change settings. */}
            <PhotoMenu whose={{ owner: "facilities", id: f.id, name: f.name, photoId: f.photoId }} />
          </div>
        )}
      </header>

      <ActList title={t.office.billing.home.todo.title} lines={partnerTodo(one, can, lang)} />
      {can.settings && noPayer(f) && <PayerDialog facility={f} customers={payers} />}
      {can.settings && list?.items.filter((s) => s.overdue).map((s) => <FixSessionDialog key={s.id} session={s} today={list.today} />)}
      <Numbers one={one} list={list} />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Individuals one={one} visits={can.see.visits} all={all === "individuals"} />
          {list && options && <Sessions id={f.id} list={list} staff={options.staff} all={all === "sessions"} canEdit={can.settings} open={open} />}
          {can.see.notes && <PlaceNotes id={f.id} />}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <WhoToCall one={one} />
          <Card>
            <CardBody className="gap-3">
              <div className="flex items-center justify-between gap-3">
                <Heading level={2} size={5}>{w.details}</Heading>
                {can.settings && <EditFacilityDialog facility={f} customers={payers} radius={rules.checkInRadiusMeters} />}
              </div>
              <Details f={f} radius={f.radiusMeters ?? rules.checkInRadiusMeters} />
            </CardBody>
          </Card>
          {/* D-127: the hours it is open. Booking when it is closed asks first. */}
          <Card>
            <CardBody className="gap-3">
              <div className="flex items-center justify-between gap-3">
                <Heading level={2} size={5}>{hw.title}</Heading>
                {can.settings && <WeekHoursDialog who="facility" windows={week.windows} zone={week.zone} action={saveFacilityHours.bind(null, f.id)} />}
              </div>
              <OpenHours windows={week.windows} />
            </CardBody>
          </Card>
          {can.placeAssignments && <PlacePeopleCard kind="facility" id={f.id} name={f.name} path={partnerPage(f.id)} active={f.active} />}
        </div>
      </div>
    </article>
  );
}

async function Numbers({ one, list }: { one: PartnerDetail; list: FacilitySessionList | undefined }) {
  const { t, f } = await getWords();
  const w = t.office.partners;
  const next = one.facility.schedule?.next;
  const month = list?.today.slice(0, 7);
  const held = list?.items.filter((s) => s.status === "done" && s.scheduledStart.day.slice(0, 7) === month).length;
  const stats = [
    { title: w.individuals, value: one.individuals.length, text: one.visits ? w.seen(one.visits.seenThisWeek) : w.active },
    ...(one.visits ? [{ title: w.visitsMonth, value: one.visits.done, text: one.visits.booked ? w.moreBooked(one.visits.booked) : w.noneBooked }] : []),
    ...(held === undefined ? [] : [{ title: w.sessionsMonth, value: held, text: next ? w.nextOne(f.dateShort(next.start.day)) : w.noneBooked }]),
    ...(one.incidents ? [{ title: w.openIncidents, value: one.incidents.open.length, text: w.last90(one.incidents.last90) }] : []),
  ];
  return (
    <StatStrip label={w.numbers}>
      {stats.map((s) => (
        <Stat key={s.title}>
          <StatTitle>{s.title}</StatTitle>
          <StatValue className="tabular-nums">{s.value}</StatValue>
          <StatDesc>{s.text}</StatDesc>
        </Stat>
      ))}
    </StatStrip>
  );
}

/** CLIENT-01: who belongs here, who works with them, and their visits for a reader of the schedule. */
async function Individuals({ one: { facility, individuals }, visits, all }: { one: PartnerDetail; visits: boolean; all: boolean }) {
  const { t, f } = await getWords();
  const w = t.office.partners;
  const quiet = <span className="text-secondary">{w.none}</span>;
  return (
    <Card className="card-table @container">
      <CardBody className="gap-3 pb-3">
        <Heading level={2} size={5}>{w.individualsN(individuals.length)}</Heading>
      </CardBody>
      {individuals.length ? (
        <Table size="sm" stack="xl">
          <caption className="sr-only">{w.individuals}</caption>
          <thead>
            <tr>
              <th scope="col">{w.individual}</th>
              <th scope="col" className="hidden @xl:table-cell">{w.consultant}</th>
              {visits && <th scope="col" className="hidden @2xl:table-cell">{w.lastVisit}</th>}
              {visits && <th scope="col" className="hidden @xl:table-cell">{w.nextVisit}</th>}
            </tr>
          </thead>
          <tbody>
            {(all ? individuals : individuals.slice(0, PEOPLE_SHOWN)).map((x) => {
              const [first, ...others] = x.consultants;
              const who = first && (others.length ? w.andMore(first, others.length) : first);
              const next = x.nextVisit && `${f.dateShort(x.nextVisit.day)}, ${f.clock(x.nextVisit.time)}`;
              return (
                <tr key={x.id} className="row-link-host">
                  <th scope="row" className="font-normal">
                    <span className="flex flex-col gap-0.5">
                      <Link href={`/individuals/${x.id}`} className="link link-hover self-start font-semibold row-link">
                        {x.firstName} {x.lastName}
                      </Link>
                      {who && <span className="text-sm text-secondary @xl:hidden">{who}</span>}
                      {visits && <span className="text-sm @xl:hidden">{next ? w.nextVisitOn(next) : w.noVisit}</span>}
                    </span>
                  </th>
                  <td className="hidden @xl:table-cell">{who ?? quiet}</td>
                  {visits && <td className="hidden whitespace-nowrap @2xl:table-cell">{x.lastVisit ? f.dateShort(x.lastVisit) : quiet}</td>}
                  {visits && <td className="hidden whitespace-nowrap @xl:table-cell">{next ?? quiet}</td>}
                </tr>
              );
            })}
          </tbody>
        </Table>
      ) : (
        <CardBody>
          <EmptyState size="sm" icon={<Users aria-hidden />} title={w.noIndividuals} description={w.noIndividualsText} />
        </CardBody>
      )}
      {individuals.length > PEOPLE_SHOWN && <SeeAll id={facility.id} list="individuals" all={all} count={individuals.length} />}
    </Card>
  );
}

/** VISIT-20 (D-128): the newest notes about the people who belong here, then "See all", for a role that reads notes. */
async function PlaceNotes({ id }: { id: string }) {
  const [notes, { t }] = await Promise.all([getPlaceNotes(id), getWords()]);
  if (!notes) return null;
  const w = t.clients.notes;
  return (
    <Card className="card-table @container">
      <CardBody className="gap-1 pb-3">
        <Heading level={2} size={5}>{w.placeTitle}</Heading>
        <p className="text-sm text-secondary">{w.placeLede}</p>
      </CardBody>
      {notes.items.length ? (
        <NotesTable rows={notes.items.slice(0, SHOWN)} today={notes.today} individual href={(n) => `${partnerPage(id)}/notes/${n.noteId}`} />
      ) : (
        <CardBody>
          <EmptyState size="sm" icon={<NotebookPen aria-hidden />} title={w.placeNone} description={w.noneText} />
        </CardBody>
      )}
      {notes.total > SHOWN && (
        <CardBody className="py-3">
          <Link href={`${partnerPage(id)}/notes`} className="link link-primary w-fit font-semibold">
            {t.office.partners.seeAll(notes.total)}
          </Link>
        </CardBody>
      )}
    </Card>
  );
}

async function SeeAll({ id, list, all, count }: { id: string; list: "individuals" | "sessions"; all: boolean; count: number }) {
  const w = (await getWords()).t.office.partners;
  return (
    <CardBody className="py-3">
      <Link href={all ? partnerPage(id) : `${partnerPage(id)}?all=${list}`} scroll={false} className="link link-primary w-fit font-semibold">
        {all ? w.seeFewer : w.seeAll(count)}
      </Link>
    </CardBody>
  );
}

type SessionStaff = { id: string; name: string; title: string }[];

interface SessionsProps {
  id: string;
  list: FacilitySessionList;
  staff: SessionStaff;
  all: boolean;
  canEdit: boolean;
  open: OpenHours;
}

/** VISIT-10: training and consulting for the partner's own staff: what is ahead, then what is behind, three of each until "See all". */
async function Sessions({ id, list: { items, today }, staff, all, canEdit, open }: SessionsProps) {
  const { t } = await getWords();
  const w = t.office.partners;
  const { ahead, earlier } = splitSessions(items);
  const groups = [
    { title: w.comingUp, rows: ahead },
    { title: w.earlier, rows: earlier },
  ].filter((g) => g.rows.length);
  const more = groups.some((g) => g.rows.length > SHOWN);
  return (
    <Card className="card-table @container">
      <CardBody className="gap-0.5 pb-3">
        <Heading level={2} size={5}>{w.sessions}</Heading>
        <p className="text-sm text-secondary">{w.sessionsText}</p>
      </CardBody>
      {groups.length ? (
        <Table size="sm" stack="xl">
          <caption className="sr-only">{w.sessions}</caption>
          <thead>
            <tr>
              <th scope="col">{t.settings.when}</th>
              <th scope="col" className="hidden @2xl:table-cell">{t.settings.facilities.what}</th>
              <th scope="col" className="hidden @xl:table-cell">{t.settings.who}</th>
              <th scope="col" className="hidden @xl:table-cell">{t.settings.facilities.state}</th>
              {canEdit && (
                <th scope="col" className="w-px">
                  <span className="sr-only">{t.settings.actions}</span>
                </th>
              )}
            </tr>
          </thead>
          {groups.map((g) => (
            <tbody key={g.title}>
              <tr className="bg-base-200">
                <th scope="rowgroup" colSpan={5} className="text-start">{g.title}</th>
              </tr>
              {(all ? g.rows : g.rows.slice(0, SHOWN)).map((s) => (
                <SessionRow key={s.id} s={s} staff={staff} today={today} canEdit={canEdit} open={open} />
              ))}
            </tbody>
          ))}
        </Table>
      ) : (
        <CardBody>
          <EmptyState size="sm" icon={<CalendarDays aria-hidden />} title={w.noSessions} description={w.noSessionsText} />
        </CardBody>
      )}
      {more && <SeeAll id={id} list="sessions" all={all} count={items.length} />}
    </Card>
  );
}

async function SessionRow({ s, staff, today, canEdit, open }: { s: FacilitySession; staff: SessionStaff; today: string; canEdit: boolean; open: OpenHours }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.office.partners;
  const what = terms.service[s.service];
  const state = (
    <span className="flex flex-col items-start gap-1">
      <StateLabel {...sessionState(s, lang)} />
      {s.flags[0] && <span className="text-sm">{flagReason(s.flags[0], lang)}</span>}
      {s.held && <span className="text-sm text-secondary">{s.held.by ? w.heldBy(s.held.by) : w.heldByOffice}</span>}
      {s.cancelReason && <span className="text-sm text-secondary">{s.cancelReason}</span>}
      {s.invoice ? (
        <Link className="link text-sm" href={`/billing/private-pay/${s.invoice.id}`}>
          {s.invoice.number ? t.settings.facilities.invoiceNo(s.invoice.number) : w.onDraft}
        </Link>
      ) : (
        s.status === "done" && <span className="text-sm text-secondary">{w.notBilled}</span>
      )}
    </span>
  );
  return (
    <tr>
      <th scope="row" className="font-normal">
        <span className="flex flex-col gap-0.5">
          <span className="font-semibold whitespace-nowrap">{f.shortDay(s.scheduledStart.day)}</span>
          <span className="text-sm whitespace-nowrap text-secondary">{f.clockRange((s.checkIn ?? s.scheduledStart).time, (s.checkOut ?? s.scheduledEnd).time)}</span>
          <span className="@2xl:hidden">{s.topic ? `${what}: ${s.topic}` : what}</span>
          <span className="text-sm text-secondary @xl:hidden">{s.staff.name}</span>
          <span className="@xl:hidden">{state}</span>
        </span>
      </th>
      <td className="hidden @2xl:table-cell">
        <span className="flex flex-col gap-0.5">
          <span>{what}</span>
          {s.topic && <span className="text-sm text-secondary">{s.topic}</span>}
        </span>
      </td>
      <td className="hidden @xl:table-cell">{s.staff.name}</td>
      <td className="hidden @xl:table-cell">{state}</td>
      {canEdit && (
        <td className="w-px whitespace-nowrap text-end">
          {s.overdue ? (
            <FixSessionDialog onRow session={s} today={today} />
          ) : (
            s.status === "scheduled" && (
              <span className="flex justify-end gap-1.5">
                <MoveSessionDialog session={s} staff={staff} today={today} open={open} />
                <CancelSessionDialog session={s} />
              </span>
            )
          )}
        </td>
      )}
    </tr>
  );
}

/** PORTAL-04: the house managers of the individuals here, and who is on shift now. */
async function WhoToCall({ one: { managers, onShift } }: { one: PartnerDetail }) {
  const { t, f } = await getWords();
  const w = t.office.partners;
  const people = [
    ...managers.map((m) => ({ ...m, role: w.houseManager, now: false })),
    ...onShift.map((p) => ({ ...p, role: w.onShift(f.clock(p.until.time)), now: true })),
  ];
  return (
    <Card>
      <CardBody className="gap-3">
        <Heading level={2} size={5}>{w.call}</Heading>
        {people.length ? (
          <ul className="flex flex-col">
            {people.map((p) => (
              <li key={`${p.role}-${p.name}`} className="flex items-center gap-3 border-t border-base-200 py-3 last:pb-0">
                {p.now ? <Clock aria-hidden className="flex-none" /> : <UserRound aria-hidden className="flex-none" />}
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-sm text-secondary">{p.role}</span>
                </span>
                {p.phone ? (
                  <a href={tel(p.phone)} className="btn btn-square" aria-label={w.callName(p.name)}>
                    <Phone aria-hidden />
                  </a>
                ) : (
                  <span className="text-sm text-secondary">{w.noPhone}</span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-secondary">{w.nobody}</p>
        )}
      </CardBody>
    </Card>
  );
}

/** D-127: the hours it is open, days in a row with the same hours joined; or that it is open at any time. */
async function OpenHours({ windows }: { windows: FacilityHours["windows"] }) {
  const { lang, terms, f } = await getWords();
  const w = hoursWords(lang).facility;
  const runs = dayRuns(weekLines(windows, (from, to) => f.clockRange(from, to)));
  if (!runs.length) return <p className="text-secondary">{w.none}</p>;
  return (
    <MetadataList layout="stack">
      {runs.map((r) => (
        <MetadataItem key={r.first} label={r.first === r.last ? terms.weekday[r.first] : w.days(terms.weekday[r.first], terms.weekday[r.last])}>
          {r.times}
        </MetadataItem>
      ))}
    </MetadataList>
  );
}

async function Details({ f, radius }: { f: PartnerDetail["facility"]; radius: number }) {
  const { t } = await getWords();
  const w = t.office.partners;
  const itself = f.customer?.name === f.name;
  return (
    <MetadataList layout="stack">
      <MetadataItem label={w.address}>
        <span className="flex flex-col items-start">
          <span>{f.addressLine}</span>
          <span>{f.city} {f.zip}</span>
          <a href={facilityMapHref(`${f.addressLine}, ${f.city} ${f.zip}`)} target="_blank" rel="noopener noreferrer" className="link link-primary">
            {w.directions}
          </a>
        </span>
      </MetadataItem>
      <MetadataItem label={w.phone}>
        {f.phone ? <a className="link link-hover whitespace-nowrap" href={tel(f.phone)}>{f.phone}</a> : <span className="text-secondary">{w.notGiven}</span>}
      </MetadataItem>
      <MetadataItem label={w.paysSessions}>
        {f.customer ? (
          <span className="flex flex-col items-start">
            <Link className="link link-primary" href={customerPage(f.customer.id)}>{f.customer.name}</Link>
            <span className="text-sm text-secondary">{[itself && w.itPays, w.unbilled(f.unbilled)].filter(Boolean).join(" ")}</span>
          </span>
        ) : (
          <span className="text-secondary">{w.nobodyPays}</span>
        )}
      </MetadataItem>
      <MetadataItem label={w.distance}>{f.mapped ? w.fromAddress(radius) : <span className="text-secondary">{w.noMap}</span>}</MetadataItem>
    </MetadataList>
  );
}
