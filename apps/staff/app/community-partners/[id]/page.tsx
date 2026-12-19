import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import type { Facility, FacilitySession, FacilitySessionList, VisitOptions } from "@tendline/contracts";
import type { StaffWords, Terms } from "@tendline/i18n";
import { CalendarDays } from "@tendline/ui/icons";
import { Definitions, Muted } from "@/components/definitions";
import { PlacePeople } from "@/components/place-people/place-people";
import { StateLabel, type Tone } from "@/components/state-label";
import { flagReason } from "@/lib/visits";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { PersonAvatar } from "@/components/person-avatar";
import { PhotoButton } from "@/components/photo-dialog";
import { visitOptions } from "@/app/visits/data";
import { getVerification } from "@/app/settings/visit-verification/data";
import { getCustomerChoices, getFacilities, getSessions } from "../data";
import { EditFacilityDialog } from "../dialogs";
import { CheckInState } from "../partners-table";
import { CancelSessionDialog, MoveSessionDialog, ScheduleSessionDialog } from "../session-dialogs";

interface Props {
  params: Promise<{ id: string }>;
}

async function facilityOf(id: string) {
  return (await getFacilities()).items.find((f) => f.id === id) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [facility, { t }] = await Promise.all([facilityOf((await params).id), getWords()]);
  return { title: facility?.name ?? t.shared.settingsNav.notFound };
}

/** Where a session stands, in words, with the first flag when it has one. */
function sessionState(s: FacilitySession, terms: Terms, w: StaffWords["settings"]["facilities"]): { text: string; tone: Tone } {
  if (s.status === "cancelled") return { text: terms.facilitySessionStatus.cancelled, tone: "muted" };
  if (s.status === "scheduled") return { text: terms.facilitySessionStatus.scheduled, tone: "waiting" };
  if (s.status === "in_progress") return { text: terms.facilitySessionStatus.in_progress, tone: "waiting" };
  if (s.flags.length) return { text: terms.visitFlagShort[s.flags[0]!.code], tone: "warning" };
  return { text: w.doneVerified, tone: "ok" };
}

/** VISIT-10, VISIT-17: one partner with a place: its details, and its training and consulting sessions. */
export default async function FacilityPage({ params }: Props) {
  const { id } = await params;
  const facility = await facilityOf(id);
  if (!facility) notFound();
  const can = await rights();
  const [sessions, customers, { rules }, { t, terms }] = await Promise.all([
    // Sessions are part of the schedule, which billing does not read.
    can.see.visits ? Promise.all([getSessions(id), visitOptions()]) : null,
    getCustomerChoices(),
    getVerification(),
    getWords(),
  ]);
  const w = t.settings.facilities;

  return (
    <article aria-labelledby="facility-title" className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href="/community-partners">{w.list}</Link></li>
        <li><span aria-current="page">{facility.name}</span></li>
      </Breadcrumb>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <PersonAvatar name={facility.name} photoId={facility.photoId} shape="rounded" label={false} className="max-sm:hidden" />
          <div className="flex min-w-0 flex-col gap-1">
            <h1 id="facility-title">{facility.name}</h1>
            <span className="text-secondary">
              {terms.facilityType[facility.type]} · {facility.addressLine}, {facility.city} {facility.zip}
            </span>
          </div>
        </div>
        {can.settings && (
          <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:flex-1">
            {/* PLAT-12: a photo of the place, for those who change settings. */}
            <PhotoButton whose={{ owner: "facilities", id: facility.id, name: facility.name, photoId: facility.photoId }} />
            <EditFacilityDialog facility={facility} customers={customers} radius={rules.checkInRadiusMeters} />
          </div>
        )}
      </header>

      <Definitions
        rows={[
          [w.checkIn, <CheckInState key="c" facility={facility} radius={rules.checkInRadiusMeters} />],
          [t.settings.phone, facility.phone ? <a className="link" href={`tel:${facility.phone.replace(/[^\d+]/g, "")}`}>{facility.phone}</a> : <Muted>{t.settings.notSet}</Muted>],
          [w.clientsHere, facility.clients ? w.activeN(facility.clients) : <Muted>{t.common.none}</Muted>],
          [w.billedTo, facility.customer ? <Link className="link" href={`/billing/private-pay/customers/${facility.customer.id}`}>{facility.customer.name}</Link> : <Muted>{w.noCustomer}</Muted>],
        ]}
      />

      {can.placeAssignments && <PlacePeople kind="facility" id={facility.id} name={facility.name} path={`/community-partners/${facility.id}`} active={facility.active} />}

      {sessions && <Sessions facility={facility} list={sessions[0]} staff={sessions[1].staff} canEdit={can.schedule} />}
    </article>
  );
}

/** VISIT-10: training and consulting for the facility's own staff. */
async function Sessions({ facility, list: { items, today }, staff, canEdit }: { facility: Facility; list: FacilitySessionList; staff: VisitOptions["staff"]; canEdit: boolean }) {
  const w = (await getWords()).t.settings.facilities;
  const ahead = items.filter((s) => s.status === "scheduled" || s.status === "in_progress");
  const past = items.filter((s) => s.status === "done" || s.status === "cancelled").reverse();
  return (
      <section aria-labelledby="sessions-title" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <Heading level={2} size={5} id="sessions-title">{w.sessions}</Heading>
          {canEdit && facility.active && <ScheduleSessionDialog facility={facility} staff={staff} today={today} />}
        </div>
        <p className="text-secondary">{w.sessionsText}</p>
        {ahead.length === 0 && past.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<CalendarDays aria-hidden />} title={w.noSessions} description={w.noSessionsText} />
            </CardBody>
          </Card>
        ) : (
          <>
            {ahead.length > 0 && <SessionTable caption={w.comingUp} sessions={ahead} staff={staff} today={today} />}
            {past.length > 0 && <SessionTable caption={w.last90} sessions={past} staff={staff} today={today} />}
          </>
        )}
      </section>
  );
}

async function SessionTable({ caption, sessions, staff, today }: { caption: string; sessions: FacilitySession[]; staff: { id: string; name: string; title: string }[]; today: string }) {
  const { lang, t, terms, f } = await getWords();
  const s = t.settings;
  const w = s.facilities;
  return (
    <Card>
      <Table size="sm" stack="xl">
        <caption className="px-4 pt-3 text-left font-semibold">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{s.when}</th>
            <th scope="col" className="hidden @xl:table-cell">{s.who}</th>
            <th scope="col" className="hidden @2xl:table-cell">{w.what}</th>
            <th scope="col">{w.state}</th>
            <th scope="col" className="w-px"><span className="sr-only">{s.actions}</span></th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((x) => {
            const state = sessionState(x, terms, w);
            return (
              <tr key={x.id} className={x.status === "cancelled" ? "text-secondary" : undefined}>
                <th scope="row" className="font-normal">
                  <span className="block font-semibold">{f.shortDay(x.scheduledStart.day)}</span>
                  <span className="block tabular-nums">{f.clockRange(x.scheduledStart.time, x.scheduledEnd.time)}</span>
                  {/* Narrow: who and what under the time. */}
                  <span className="block text-secondary @xl:hidden">{x.staff.name}</span>
                  <span className="block text-secondary @2xl:hidden">{terms.service[x.service]}{x.topic ? `: ${x.topic}` : ""}</span>
                </th>
                <td className="hidden @xl:table-cell">{x.staff.name}</td>
                <td className="hidden @2xl:table-cell">
                  {terms.service[x.service]}
                  {x.topic && <span className="block text-secondary">{x.topic}</span>}
                </td>
                <td>
                  <span className="flex flex-col items-start gap-1">
                    <StateLabel text={state.text} tone={state.tone} />
                    {x.flags[0] && <span className="text-sm">{flagReason(x.flags[0], lang)}</span>}
                    {x.minutes !== null && <span className="text-secondary">{f.duration(x.minutes)}</span>}
                    {x.invoice && <Link className="link text-sm" href={`/billing/private-pay/${x.invoice.id}`}>{x.invoice.number ? w.invoiceNo(x.invoice.number) : w.onDraft}</Link>}
                    {x.cancelReason && <span className="text-secondary">{x.cancelReason}</span>}
                  </span>
                </td>
                <td className="w-px whitespace-nowrap text-end">
                  {x.status === "scheduled" && x.scheduledStart.day >= today && (
                    <span className="flex justify-end gap-1">
                      <MoveSessionDialog session={x} staff={staff} today={today} />
                      <CancelSessionDialog session={x} />
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
