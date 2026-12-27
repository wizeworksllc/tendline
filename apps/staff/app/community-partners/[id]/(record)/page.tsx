import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card, CardBody, EmptyState, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import { facilityMapHref } from "@tendline/adapter-map";
import type { FacilitySessionList, PartnerDetail } from "@tendline/contracts";
import { hoursWords, listPageWords } from "@tendline/i18n";
import { CalendarDays, Phone, ShieldAlert, Users } from "@tendline/ui/icons";
import { getCustomers } from "@/app/billing/private-pay/data";
import { customerPage } from "@/app/billing/private-pay/customers";
import { incidentOptions } from "@/app/incidents/data";
import { getVerification } from "@/app/settings/visit-verification/data";
import { ListTiles } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { PlacePeopleCard } from "@/components/place-people/place-people";
import { RecentLogs, RecentNotes, SHORT_ROWS } from "@/components/record-lists/record-lists";
import { RecordColumns, RecordSection } from "@/components/record-parts";
import { WeekHoursDialog } from "@/components/week-hours";
import { WeekHoursList } from "@/components/week-hours-list";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { saveFacilityHours } from "../../actions";
import { getFacilityHours, getPartner, getSessions } from "../../data";
import { PayerDialog } from "../../dialogs";
import { noPayer, partnerPage, partnerTab, sessionsFirst } from "../../partners";
import { IncidentsTable, PeopleTable, SessionsTable } from "../../record-tables";
import { partnerIncidents } from "../partner-incidents";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ all?: string }>;
}

const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.facilities.facility };
}

/**
 * VISIT-10, VISIT-17 (D-111, D-161): one partner's first tab: its numbers, then the newest three individuals, service
 * logs, notes, incidents and sessions, each with the way to its own tab, beside who to call, its details, its hours and
 * who is assigned.
 */
export default async function PartnerPage({ params, searchParams }: Props) {
  const [{ id }, { all }, can] = await Promise.all([params, searchParams, rights()]);
  // D-161: the addresses the whole lists had before they got tabs.
  if (all === "individuals" || all === "sessions") redirect(partnerTab(id, all));
  const one = await getPartner(id);
  if (!one) notFound();
  const [list, { customers }, { rules }, { lang, t }, week] = await Promise.all([
    // Sessions are part of the schedule, which billing does not read.
    can.see.visits ? getSessions(id) : null,
    getCustomers(),
    getVerification(),
    getWords(),
    getFacilityHours(id),
  ]);
  const f = one.facility;
  const w = t.office.partners;
  const payers = customers.filter((c) => c.active);
  const hw = hoursWords(lang).facility;
  const scope = { of: "facility", id } as const;

  return (
    <>
      {can.settings && noPayer(f) && <PayerDialog facility={f} customers={payers} />}
      <RecordColumns
        main={
          <>
            <Numbers one={one} list={list} />
            <Individuals one={one} visits={can.see.visits} />
            {can.see.visits && <RecentLogs scope={scope} allHref={partnerTab(id, "service-logs")} />}
            {can.see.notes && <RecentNotes scope={scope} allHref={partnerTab(id, "notes")} />}
            {one.incidents && <Incidents id={id} />}
            {list && <Sessions id={id} list={list} canEdit={can.settings} active={f.active} />}
          </>
        }
        side={
          <>
            <WhoToCall one={one} />
            <RecordSection
              id="partner-details"
              title={w.details}
              card={false}
              action={
                can.settings && (
                  <Link href={`${partnerPage(f.id)}/edit`} className="btn btn-sm max-sm:min-h-11" aria-label={t.settings.editNamed(f.name)}>
                    {t.common.edit}
                  </Link>
                )
              }
            >
              <Card>
                <CardBody>
                  <Details f={f} radius={f.radiusMeters ?? rules.checkInRadiusMeters} />
                </CardBody>
              </Card>
            </RecordSection>
            {/* D-127: the hours it is open. Booking when it is closed asks first. */}
            <RecordSection
              id="partner-hours"
              title={hw.title}
              card={false}
              action={can.settings && <WeekHoursDialog who="facility" windows={week.windows} zone={week.zone} action={saveFacilityHours.bind(null, f.id)} />}
            >
              <WeekHoursList windows={week.windows} empty={hw.none} />
            </RecordSection>
            {can.placeAssignments && <PlacePeopleCard kind="facility" id={f.id} name={f.name} path={partnerPage(f.id)} active={f.active} />}
          </>
        }
      />
    </>
  );
}

/** Who is here, the sessions this month and the incidents that wait. Each opens its own tab. */
async function Numbers({ one, list }: { one: PartnerDetail; list: FacilitySessionList | null }) {
  const { t, f } = await getWords();
  const w = t.office.partners;
  const r = t.office.records.partner;
  const id = one.facility.id;
  const next = one.facility.schedule?.next;
  const month = list?.today.slice(0, 7);
  const sessions = list?.items.filter((s) => s.status !== "cancelled" && s.scheduledStart.day.slice(0, 7) === month).length;
  return (
    <ListTiles
      record
      label={w.numbers}
      tiles={[
        { key: "individuals", label: w.individuals, value: one.individuals.length, ...(one.visits ? { sub: r.seen(one.visits.seenThisWeek) } : {}), tone: "main", href: partnerTab(id, "individuals") },
        ...(sessions === undefined ? [] : [{ key: "sessions", label: w.sessionsMonth, value: sessions, sub: next ? r.nextIs(f.dateShort(next.start.day)) : w.noneBooked, tone: "step" as const, href: partnerTab(id, "sessions") }]),
        ...(one.incidents ? [{ key: "incidents", label: w.openIncidents, value: one.incidents.open.length, sub: one.incidents.open.length ? r.waits : w.none, tone: "short" as const, href: `${partnerTab(id, "incidents")}?view=waiting` }] : []),
      ]}
    />
  );
}

function Nothing({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <Card>
      <CardBody>
        <EmptyState size="sm" icon={icon} title={title} description={text} />
      </CardBody>
    </Card>
  );
}

/** CLIENT-01: who is seen next comes first. */
async function Individuals({ one: { facility, individuals }, visits }: { one: PartnerDetail; visits: boolean }) {
  const { lang, t } = await getWords();
  const w = t.office.partners;
  const at = (x: PartnerDetail["individuals"][number]) => (x.nextVisit ? `${x.nextVisit.day} ${x.nextVisit.time}` : "~");
  const first = [...individuals].sort((a, b) => (at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0)).slice(0, SHORT_ROWS);
  return (
    <RecordSection id="partner-individuals" title={w.individuals} card={false} all={first.length ? { href: partnerTab(facility.id, "individuals"), label: listPageWords(lang).record.seeAll(individuals.length) } : null}>
      {first.length ? <PeopleTable short items={first} visits={visits} /> : <Nothing icon={<Users aria-hidden />} title={w.noIndividuals} text={w.noIndividualsText} />}
    </RecordSection>
  );
}

/** QA-02: the newest incidents about the individuals here. */
async function Incidents({ id }: { id: string }) {
  const [list, { now }, { lang, t }] = await Promise.all([partnerIncidents(id), incidentOptions(), getWords()]);
  const r = t.office.records.partner;
  return (
    <RecordSection
      id="partner-incidents"
      title={t.office.records.tab.incidents}
      card={false}
      action={<Link href="/incidents/new" className="btn btn-sm max-sm:min-h-11">{r.addIncident}</Link>}
      all={list.counts.all ? { href: partnerTab(id, "incidents"), label: listPageWords(lang).record.seeAll(list.counts.all) } : null}
    >
      {list.items.length ? <IncidentsTable short items={list.items.slice(0, SHORT_ROWS)} today={now.day} /> : <Nothing icon={<ShieldAlert aria-hidden />} title={r.noIncidents} text={r.noIncidentsText} />}
    </RecordSection>
  );
}

/** VISIT-10: training and consulting for the partner's own staff: the next one, then the newest behind it. */
async function Sessions({ id, list: { items }, canEdit, active }: { id: string; list: FacilitySessionList; canEdit: boolean; active: boolean }) {
  const { lang, t } = await getWords();
  const w = t.office.partners;
  return (
    <RecordSection
      id="partner-sessions"
      title={w.sessions}
      card={false}
      action={canEdit && active && <Link href={`${partnerPage(id)}/sessions/new`} scroll={false} className="btn btn-sm max-sm:min-h-11">{t.office.records.partner.bookSession}</Link>}
      all={items.length ? { href: partnerTab(id, "sessions"), label: listPageWords(lang).record.seeAll(items.length) } : null}
    >
      {items.length ? <SessionsTable short items={sessionsFirst(items).slice(0, SHORT_ROWS)} canEdit={canEdit} /> : <Nothing icon={<CalendarDays aria-hidden />} title={w.noSessions} text={w.noSessionsText} />}
    </RecordSection>
  );
}

/** PORTAL-04: the house managers of the individuals here, and who is on shift now. */
async function WhoToCall({ one: { managers, onShift } }: { one: PartnerDetail }) {
  const { t, f } = await getWords();
  const w = t.office.partners;
  const people = [
    ...managers.map((m) => ({ ...m, role: w.houseManager })),
    ...onShift.map((p) => ({ ...p, role: w.onShift(f.clock(p.until.time)) })),
  ];
  return (
    <RecordSection id="partner-call" title={w.call}>
      <CardBody className="gap-3">
        {people.length ? (
          <ul className="flex flex-col">
            {people.map((p) => (
              <li key={`${p.role}-${p.name}`} className="flex items-center gap-3 border-t border-base-200 py-3 first:border-t-0 first:pt-0 last:pb-0">
                <PersonAvatar name={p.name} photoId={null} size="sm" label={false} className="flex-none" />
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
    </RecordSection>
  );
}

async function Details({ f, radius }: { f: PartnerDetail["facility"]; radius: number }) {
  const { t } = await getWords();
  const w = t.office.partners;
  const itself = f.customer?.name === f.name;
  return (
    <MetadataList>
      <MetadataItem label={w.address}>
        <span className="flex flex-col items-end text-end">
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
      <MetadataItem label={w.whoPays}>
        {f.customer ? (
          <span className="flex flex-col items-end text-end">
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
