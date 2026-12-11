import Link from "next/link";
import type { ReactNode } from "react";
import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, Breadcrumb, Card } from "@wizeworks/silicaui-react";
import type { SessionNotePage, VisitDetail, VisitOptions } from "@tendline/contracts";
import { Definitions, Muted } from "@/components/definitions";
import { StateLabel } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { fullName } from "@/lib/clients";
import { dollars, formatShortDay } from "@/lib/format";
import { milesText } from "@/lib/payroll";
import { clock, clockRange, duration, lasted, longDay, unitsText, visitState } from "@/lib/visits";
import { words } from "@/lib/words";
import { CancelVisitDialog, MoveVisitDialog } from "./dialogs";
import { SessionNoteCard } from "./session-note";
import { VisitChecks } from "./visit-checks";

/** VISIT-01, VISIT-04: one visit, what each check found, and what it uses of the authorization. */
export function VisitRecord({
  visit: v,
  staff,
  facilities,
  note,
  me,
}: {
  visit: VisitDetail;
  staff: VisitOptions["staff"];
  facilities: VisitOptions["facilities"];
  note: SessionNotePage | null;
  me: string | null;
}) {
  const place = v.facility ? v.facility.name : words.visitLocation[v.location].toLowerCase();
  const state = visitState(v);
  const name = fullName(v.client);
  const day = v.scheduledStart.day;
  const scheduled = v.status === "scheduled";
  const method = v.checkInMethod ? words.checkInMethod[v.checkInMethod] : null;

  return (
    <article aria-labelledby="visit-title" className="flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href={`/visits?day=${day}`}>Visits</Link></li>
        <li><span aria-current="page">{formatShortDay(day)}, {clock(v.scheduledStart.time)}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 id="visit-title">Visit with {name}</h1>
            <StateLabel text={state.text} tone={state.tone} />
            {!["scheduled", "in_progress", "cancelled"].includes(v.status) && (
              <Badge variant="outline">{words.visitStatus[v.status]}</Badge>
            )}
          </div>
          <p className="text-secondary">
            {longDay(day)}, {clockRange(v.scheduledStart.time, v.scheduledEnd.time)}. {v.service.name} at {place}, with {v.staff.name}.
          </p>
        </div>
        {scheduled && (
          <div className="flex flex-wrap gap-2">
            <MoveVisitDialog visit={v} staff={staff} facilities={facilities} />
            <CancelVisitDialog visit={v} />
          </div>
        )}
      </header>

      {v.late && (
        <Alert color="warning" variant="soft">
          <AlertContent>
            <AlertTitle>{v.staff.name} has not checked in</AlertTitle>
            <AlertDescription>
              The visit was due to start at {clock(v.scheduledStart.time)}. Call {v.staff.name} to find out if it is still going ahead, or move it.
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {v.status === "cancelled" && (
        <Alert variant="soft">
          <AlertContent>
            <AlertTitle>This visit was cancelled</AlertTitle>
            <AlertDescription>{v.cancelReason}</AlertDescription>
          </AlertContent>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="checks" className="flex flex-col gap-3">
          <h2 id="checks" className="flex min-h-9 items-center">Checks</h2>
          <Card>
            <VisitChecks visit={v} />
          </Card>
        </section>

        <section aria-labelledby="record" className="flex flex-col gap-3">
          <h2 id="record" className="flex min-h-9 items-center">Check-in and check-out</h2>
          <Definitions
            rows={[
              [
                "Checked in",
                v.checkIn ? (
                  <span key="i">
                    {clock(v.checkIn.time)}
                    {v.checkIn.day !== day && `, ${formatShortDay(v.checkIn.day)}`}
                    {method && <span className="text-secondary"> · {method}</span>}
                    {v.checkInCard && <span className="text-secondary"> · <span className="font-mono">{v.checkInCard}</span></span>}
                  </span>
                ) : (
                  <Muted key="i">{v.status === "cancelled" ? "Never" : "Not yet"}</Muted>
                ),
              ],
              [
                "Checked out",
                v.checkOut ? clock(v.checkOut.time) : <Muted key="o">{v.status === "cancelled" ? "Never" : "Not yet"}</Muted>,
              ],
              [
                "Length",
                v.checkIn && v.checkOut ? (
                  duration(v.minutes ?? 0)
                ) : (
                  <Muted key="l">Scheduled for {duration(v.scheduledMinutes)}</Muted>
                ),
              ],
              [
                "Location accuracy",
                v.checkInAccuracyMeters != null ? (
                  `Within ${v.checkInAccuracyMeters} m at check-in${v.checkOutAccuracyMeters != null ? `, ${v.checkOutAccuracyMeters} m at check-out` : ""}`
                ) : (
                  <Muted key="a">Not recorded</Muted>
                ),
              ],
              ...(v.offline ? ([["Recorded", "Offline. Every check ran again when the phone synced."]] as [string, string][]) : []),
            ]}
          />
        </section>

        {note && <SessionNoteCard page={note} me={me} />}

        {v.behaviors.length > 0 && (
          <section aria-labelledby="behaviors" className="flex flex-col gap-3">
            <h2 id="behaviors" className="flex min-h-9 items-center">Behaviors</h2>
            <Definitions
              rows={v.behaviors.map((b): [string, ReactNode] => [
                b.behavior,
                b.count === 0 && b.seconds === 0 ? (
                  <Muted key={b.behavior}>None counted</Muted>
                ) : (
                  <span key={b.behavior}>
                    <span className="tabular-nums">{b.count === 1 ? "Once" : `${b.count} times`}</span>
                    {b.seconds > 0 && <span className="text-secondary"> · lasted {lasted(b.seconds)} in all</span>}
                  </span>
                ),
              ])}
            />
            <p className="text-sm text-secondary">Counted by {v.staff.name} during the visit, from the targets in the behavior plan.</p>
          </section>
        )}

        {(v.trip || v.expenses.length > 0) && (
          <section aria-labelledby="costs" className="flex flex-col gap-3">
            <h2 id="costs" className="flex min-h-9 items-center">Mileage and expenses</h2>
            <Definitions
              rows={[
                ...(v.trip && v.trip.from !== "none"
                  ? ([
                      [
                        "Miles claimed",
                        <span key="m">
                          <span className="tabular-nums">{milesText(v.trip.claimedMiles)} mi</span>
                          {v.trip.amountCents !== null && <span className="text-secondary tabular-nums"> · {dollars(v.trip.amountCents)}</span>}
                          {v.trip.editReason && (
                            <span className="block text-secondary">
                              Changed from {v.trip.calculatedMiles === null ? "no worked-out distance" : `${milesText(v.trip.calculatedMiles)} mi`}: “{v.trip.editReason}”
                            </span>
                          )}
                        </span>,
                      ],
                    ] as [string, ReactNode][])
                  : []),
                ...v.expenses.map((e): [string, ReactNode] => [
                  words.expenseCategory[e.category],
                  <span key={e.id}>
                    <span className="tabular-nums">{dollars(e.amountCents)}</span>
                    {e.receipt ? (
                      <>
                        {" · "}
                        <a href={`/expenses/${e.id}/receipt`} target="_blank" rel="noopener" className="link link-primary">
                          Receipt
                        </a>
                      </>
                    ) : (
                      <span className="text-secondary"> · No receipt</span>
                    )}
                    {e.note && <span className="block text-secondary">{e.note}</span>}
                  </span>,
                ]),
              ]}
            />
            {v.trip?.from === "none" && v.expenses.length === 0 && <p className="text-sm text-secondary">The first visit of {v.staff.name}’s day. No miles are paid for it.</p>}
            <p className="text-sm text-secondary">Paid with the visit in the payroll export.</p>
          </section>
        )}

        <section aria-labelledby="client" className="flex flex-col gap-3">
          <h2 id="client" className="flex min-h-9 items-center">Client and consultant</h2>
          <Definitions
            rows={[
              ["Client", <Link key="c" href={`/clients/${v.client.id}`} className="link link-primary">{name}</Link>],
              ["UCI", v.client.uci ? <span key="u" className="font-mono">{v.client.uci}</span> : <Muted key="u">Not set</Muted>],
              ["Consultant", <Link key="s" href={`/staff/${v.staff.id}`} className="link link-primary">{v.staff.name}</Link>],
              ["Location", v.facility ? <span key="l">{v.facility.name}</span> : words.visitLocation[v.location]],
            ]}
          />
        </section>

        <section aria-labelledby="auth" className="flex flex-col gap-3">
          <h2 id="auth" className="flex min-h-9 items-center">Authorization</h2>
          <Definitions
            rows={[
              ["Number", <span key="n" className="font-mono">{v.authorization.number}</span>],
              ["Service", v.service.name],
              ["Dates", `${formatShortDay(v.authorization.startDate)} to ${formatShortDay(v.authorization.endDate)}`],
              [
                "Used",
                <UnitsBar key="b" used={v.authorization.unitsUsed} authorized={v.authorization.unitsAuthorized} unit={v.service.unit} end />,
              ],
              [
                "This visit",
                v.units != null ? (
                  unitsText(v.units, v.service.unit)
                ) : (
                  <Muted key="t">{v.status === "cancelled" ? "Nothing billed" : "Worked out at check-out"}</Muted>
                ),
              ],
            ]}
          />
        </section>
      </div>
    </article>
  );
}
