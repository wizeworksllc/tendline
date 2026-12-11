import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import type { FacilitySession } from "@tendline/contracts";
import { CalendarDays } from "@tendline/ui/icons";
import { Definitions, Muted } from "@/components/definitions";
import { StateLabel, type Tone } from "@/components/state-label";
import { clockRange, duration, flagReason, shortWeekday } from "@/lib/visits";
import { words } from "@/lib/words";
import type { Lang } from "@tendline/i18n";
import { getWords } from "@/lib/lang";
import { visitOptions } from "../../../visits/data";
import { getVerification } from "../../visit-verification/data";
import { getCustomerChoices, getFacilities, getSessions } from "../data";
import { EditFacilityDialog } from "../dialogs";
import { CheckInState } from "../facilities-table";
import { CancelSessionDialog, MoveSessionDialog, ScheduleSessionDialog } from "../session-dialogs";

interface Props {
  params: Promise<{ id: string }>;
}

async function facilityOf(id: string) {
  return (await getFacilities()).items.find((f) => f.id === id) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await facilityOf((await params).id))?.name ?? "Not found" };
}

/** Where a session stands, in words, with the first flag when it has one. */
function sessionState(s: FacilitySession, lang: Lang): { text: string; tone: Tone } {
  if (s.status === "cancelled") return { text: "Cancelled", tone: "muted" };
  if (s.status === "scheduled") return { text: "Booked", tone: "waiting" };
  if (s.status === "in_progress") return { text: "In progress", tone: "waiting" };
  if (s.flags.length) return { text: flagReason(s.flags[0]!, lang), tone: "warning" };
  return { text: "Done, verified", tone: "ok" };
}

/** VISIT-10: the open facility below the table, with its training and consulting sessions (D-25). */
export default async function FacilityPage({ params }: Props) {
  const { id } = await params;
  const facility = await facilityOf(id);
  if (!facility) notFound();
  const [{ items, today }, options, customers, { rules }] = await Promise.all([getSessions(id), visitOptions(), getCustomerChoices(), getVerification()]);
  const ahead = items.filter((s) => s.status === "scheduled" || s.status === "in_progress");
  const past = items.filter((s) => s.status === "done" || s.status === "cancelled").reverse();

  return (
    <article aria-labelledby="facility-title" className="flex flex-col gap-6 pt-1">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="facility-title">{facility.name}</h2>
          <span className="text-secondary">
            {words.facilityType[facility.type]} · {facility.addressLine}, {facility.city} {facility.zip}
          </span>
        </div>
        <EditFacilityDialog facility={facility} customers={customers} radius={rules.checkInRadiusMeters} />
      </div>

      <Definitions
        rows={[
          ["Check-in", <CheckInState key="c" facility={facility} radius={rules.checkInRadiusMeters} />],
          ["Phone", facility.phone ? <a className="link" href={`tel:${facility.phone.replace(/[^\d+]/g, "")}`}>{facility.phone}</a> : <Muted>Not set</Muted>],
          ["Clients here", facility.clients ? `${facility.clients} active` : <Muted>None</Muted>],
          ["Sessions billed to", facility.customer ? <Link className="link" href={`/billing/private-pay/customers/${facility.customer.id}`}>{facility.customer.name}</Link> : <Muted>Not set: choose a customer in Edit to bill sessions</Muted>],
        ]}
      />

      <section aria-labelledby="sessions-title" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h3 id="sessions-title">Sessions</h3>
          {facility.active && <ScheduleSessionDialog facility={facility} staff={options.staff} today={today} />}
        </div>
        <p className="text-secondary">
          Training or consulting for the facility&apos;s own staff, with no client. The person checks in on the phone at the facility, with no card.
        </p>
        {ahead.length === 0 && past.length === 0 ? (
          <Card>
            <CardBody>
              <EmptyState size="sm" icon={<CalendarDays aria-hidden />} title="No sessions yet" description="Schedule a training or consulting session for this facility's staff." />
            </CardBody>
          </Card>
        ) : (
          <>
            {ahead.length > 0 && <SessionTable caption="Coming up" sessions={ahead} staff={options.staff} today={today} />}
            {past.length > 0 && <SessionTable caption="Last 90 days" sessions={past} staff={options.staff} today={today} />}
          </>
        )}
      </section>
    </article>
  );
}

async function SessionTable({ caption, sessions, staff, today }: { caption: string; sessions: FacilitySession[]; staff: { id: string; name: string; title: string }[]; today: string }) {
  const { lang } = await getWords();
  return (
    <Card>
      <Table wrapperClassName="@container">
        <caption className="px-4 pt-3 text-left font-semibold">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">When</th>
            <th scope="col" className="hidden @xl:table-cell">Who</th>
            <th scope="col" className="hidden @2xl:table-cell">What</th>
            <th scope="col">State</th>
            <th scope="col" className="w-px"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) => {
            const state = sessionState(s, lang);
            return (
              <tr key={s.id} className={s.status === "cancelled" ? "text-secondary" : undefined}>
                <th scope="row" className="font-normal">
                  <span className="block font-semibold">{shortWeekday(s.scheduledStart.day)}</span>
                  <span className="block tabular-nums">{clockRange(s.scheduledStart.time, s.scheduledEnd.time)}</span>
                  {/* Narrow: who and what under the time. */}
                  <span className="block text-secondary @xl:hidden">{s.staff.name}</span>
                  <span className="block text-secondary @2xl:hidden">{words.service[s.service]}{s.topic ? `: ${s.topic}` : ""}</span>
                </th>
                <td className="hidden @xl:table-cell">{s.staff.name}</td>
                <td className="hidden @2xl:table-cell">
                  {words.service[s.service]}
                  {s.topic && <span className="block text-secondary">{s.topic}</span>}
                </td>
                <td>
                  <span className="flex flex-col items-start gap-1">
                    <StateLabel text={state.text} tone={state.tone} />
                    {s.minutes !== null && <span className="text-secondary">{duration(s.minutes)}</span>}
                    {s.invoice && <Link className="link text-sm" href={`/billing/private-pay/${s.invoice.id}`}>{s.invoice.number ? `Invoice ${s.invoice.number}` : "On a draft invoice"}</Link>}
                    {s.cancelReason && <span className="text-secondary">{s.cancelReason}</span>}
                  </span>
                </td>
                <td className="w-px whitespace-nowrap text-end">
                  {s.status === "scheduled" && s.scheduledStart.day >= today && (
                    <span className="flex justify-end gap-1">
                      <MoveSessionDialog session={s} staff={staff} today={today} />
                      <CancelSessionDialog session={s} />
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
