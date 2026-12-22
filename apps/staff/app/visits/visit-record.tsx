import Link from "next/link";
import type { ReactNode } from "react";
import { Alert, AlertContent, AlertDescription, AlertTitle, Breadcrumb, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { IndividualNotePage, VisitDetail, VisitGoalValues, VisitOptions } from "@tendline/contracts";
import { goalValue } from "@/lib/goals";
import { Definitions, Muted } from "@/components/definitions";
import { MaskedUci } from "@/components/masked-uci";
import { StateLabel, type Tone } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { fullName } from "@/lib/clients";
import { distance, lasted, visitState } from "@/lib/visits";
import { getWords } from "@/lib/lang";
import { ApproveButton, SendBackDialog } from "../approvals/decisions";
import { MarkMissedDialog, MoveVisitDialog, VisitMoreMenu } from "./dialogs";
import { IndividualNoteCard } from "./individual-note";
import { VisitChecks } from "./visit-checks";
import { VisitCosts } from "./visit-costs";

/** The review state beside the check result, in the same badge with its own tone: waiting or sent back asks for action. */
const STATUS_TONE: Partial<Record<VisitDetail["status"], Tone>> = { submitted: "warning", sent_back: "warning" };

/** VISIT-01, VISIT-04: one visit, what each check found, and what it uses of the authorization. */
export async function VisitRecord({
  visit: v,
  staff,
  facilities,
  zone,
  note,
  goals,
  me,
  canApprove,
  canServiceLog,
}: {
  visit: VisitDetail;
  staff: VisitOptions["staff"];
  facilities: VisitOptions["facilities"];
  /** D-80: the agency's clock for facility hours, when it is not the reader's. */
  zone: string | null;
  note: IndividualNotePage | null;
  /** GOAL-03: the goal data taken in the visit. */
  goals: VisitGoalValues["items"];
  me: string | null;
  /** APPR-02: the reader may approve the visit or send it back. */
  canApprove: boolean;
  /** VISIT-16: the reader reads whole notes, so may open the service log. */
  canServiceLog: boolean;
}) {
  const { lang, t: words, terms, f } = await getWords();
  const t = words.visits.record;
  const place = v.facility ? v.facility.name : terms.visitLocation[v.location].toLowerCase();
  const state = visitState(v, lang);
  const name = fullName(v.client);
  const day = v.scheduledStart.day;
  const scheduled = v.status === "scheduled";
  const method = v.checkInMethod ? terms.checkInMethod[v.checkInMethod] : null;
  const waiting = v.status === "submitted";
  const notHeld = v.status === "cancelled" || v.status === "missed";
  // The latest send-back or reopen comment: the reviewer reads it first.
  const lastAsk = [...v.history].reverse().find((h) => h.decision === "sent_back" || h.decision === "reopened");

  return (
    <article aria-labelledby="visit-title" className="@container flex flex-col gap-6">
      <Breadcrumb>
        <li><Link href={`/visits?day=${day}`}>{words.visits.visits.title}</Link></li>
        <li><span aria-current="page">{f.dateShort(day)}, {f.clock(v.scheduledStart.time)}</span></li>
      </Breadcrumb>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 id="visit-title">{t.heading(name)}</h1>
            <StateLabel text={state.text} tone={state.tone} />
            {!["scheduled", "in_progress", "cancelled", "missed"].includes(v.status) && (
              <StateLabel text={terms.visitStatus[v.status]} tone={STATUS_TONE[v.status] ?? "ok"} />
            )}
          </div>
          <p className="text-secondary">
            {t.lede(f.label(f.longDay(day)), f.clockRange(v.scheduledStart.time, v.scheduledEnd.time), v.service.name, place, v.staff.name)}
          </p>
          {/* SCHED-01: a visit booked as part of a repeating booking says so, and how many are still to come. */}
          {v.series && (
            <p className="text-sm text-secondary">
              {t.repeats(
                v.series.every,
                v.series.weekdays.map((d) => terms.weekdayShort[d]).join(", "),
                v.series.untilDay ? t.until(f.dateShort(v.series.untilDay)) : t.forCount(v.series.count ?? 0),
              )}{" "}
              {scheduled && t.laterLeft(v.series.later)}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {scheduled && (
            <>
              {v.late && <MarkMissedDialog visit={v} />}
              <MoveVisitDialog visit={v} staff={staff} facilities={facilities} zone={zone} />
            </>
          )}
          {waiting && canApprove && <Link href={`/approvals?visit=${v.id}`} className="btn">{t.openInApprovals}</Link>}
          <Link href={`/individuals/${v.client.id}`} className="btn">{t.openClient}</Link>
          {/* VISIT-16, D-128: once the visit is submitted, its service log as one PDF. */}
          {canServiceLog && ["submitted", "approved", "billed", "locked"].includes(v.status) && (
            <a href={`/visits/${v.id}/service-log`} target="_blank" rel="noopener" className="btn">
              {words.clinical.visit.serviceLog}
            </a>
          )}
          {/* D-65: rare or destructive actions go last, behind More. */}
          {scheduled && <VisitMoreMenu visit={v} />}
        </div>
      </header>

      {v.late && (
        <Alert color="warning" variant="soft">
          <AlertContent>
            <AlertTitle>{t.lateTitle(v.staff.name)}</AlertTitle>
            <AlertDescription>
              {t.lateText(f.clock(v.scheduledStart.time), v.staff.name)}
            </AlertDescription>
          </AlertContent>
          {v.staff.phone && (
            <a href={`tel:${v.staff.phone.replace(/[^\d+]/g, "")}`} className="btn btn-sm">
              {words.visits.table.callName(v.staff.name)}
            </a>
          )}
        </Alert>
      )}
      {v.status === "cancelled" && (
        <Alert variant="soft">
          <AlertContent>
            <AlertTitle>{t.cancelled}</AlertTitle>
            <AlertDescription>{v.cancelReason}</AlertDescription>
          </AlertContent>
        </Alert>
      )}
      {v.missed && (
        <Alert variant="soft">
          <AlertContent>
            <AlertTitle>{t.missed(terms.missedReason[v.missed.reason])}</AlertTitle>
            {v.missed.note && <AlertDescription>{v.missed.note}</AlertDescription>}
          </AlertContent>
        </Alert>
      )}

      {waiting && (
        <Alert color="warning" variant="soft">
          <AlertContent>
            <AlertTitle>{t.needsReview}</AlertTitle>
            <AlertDescription>
              {t.needsReviewText}
              {!canApprove && t.whoReviews}
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {waiting && canApprove && (
        <section aria-labelledby="review" className="flex flex-col gap-3">
          <Heading level={2} size={5} id="review" className="flex min-h-9 items-center">{t.review}</Heading>
          <Card>
            <CardBody className="gap-4">
              {lastAsk && (
                <div className="flex flex-col gap-1">
                  <span className="text-sm text-secondary">
                    {t.decided(terms.approvalDecision[lastAsk.decision], f.dateShort(lastAsk.at.day), lastAsk.by?.name ?? null)}
                  </span>
                  <p>{lastAsk.comment}</p>
                </div>
              )}
              <div className="flex flex-col gap-1">
                <span className="text-sm text-secondary">{t.explanation(v.staff.name)}</span>
                {v.explanation ? <p>{v.explanation}</p> : <p className="text-secondary">{(v.manualReasonCode || v.trip?.editReason ? t.reasonsUnderChecks : t.noExplanation)(v.staff.name)}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <ApproveButton id={v.id} next={`/visits/${v.id}`} />
                <SendBackDialog id={v.id} next={`/visits/${v.id}`} consultant={v.staff.name} />
              </div>
            </CardBody>
          </Card>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 @2xl:grid-cols-2">
        <section aria-labelledby="checks" className="flex flex-col gap-3">
          <Heading level={2} size={5} id="checks" className="flex min-h-9 items-center">{t.checks}</Heading>
          <Card>
            <VisitChecks visit={v} />
          </Card>
        </section>

        <section aria-labelledby="record" className="flex flex-col gap-3">
          <Heading level={2} size={5} id="record" className="flex min-h-9 items-center">{t.checkInOut}</Heading>
          <Definitions
            rows={[
              [
                t.checkedIn,
                v.checkIn ? (
                  <span key="i">
                    {f.clock(v.checkIn.time)}
                    {v.checkIn.day !== day && `, ${f.dateShort(v.checkIn.day)}`}
                    {method && <span className="text-secondary"> · {method}</span>}
                    {v.checkInCard && <span className="text-secondary"> · <span className="font-mono">{v.checkInCard}</span></span>}
                  </span>
                ) : (
                  <Muted key="i">{notHeld ? t.never : t.notYet}</Muted>
                ),
              ],
              [
                t.checkedOut,
                v.checkOut ? f.clock(v.checkOut.time) : <Muted key="o">{notHeld ? t.never : t.notYet}</Muted>,
              ],
              ...(v.serviceLogLocation && v.checkIn
                ? ([[t.serviceLogLocation, v.serviceLogLocation.facility?.name ?? terms.serviceLogPlace[v.serviceLogLocation.place]]] as [string, string][])
                : []),
              [
                t.length,
                v.checkIn && v.checkOut ? (
                  f.duration(v.minutes ?? 0)
                ) : (
                  <Muted key="l">{t.scheduledFor(f.duration(v.scheduledMinutes))}</Muted>
                ),
              ],
              [
                t.accuracy,
                v.checkInAccuracyMeters != null ? (
                  t.accuracyText(v.checkInAccuracyMeters, v.checkOutAccuracyMeters ?? null)
                ) : (
                  <Muted key="a">{t.notRecorded}</Muted>
                ),
              ],
              ...(v.checkInMeters !== null || v.checkOutMeters !== null
                ? ([[
                    t.distance(v.facility ? "facility" : v.location === "community" ? "community" : "address"),
                    t.distanceText(
                      v.checkInMeters !== null ? distance(v.checkInMeters, lang) : null,
                      v.checkOutMeters !== null ? distance(v.checkOutMeters, lang) : null,
                    ),
                  ]] as [string, string][])
                : []),
              ...(v.offline ? ([[t.recorded, t.offline]] as [string, string][]) : []),
            ]}
          />
        </section>

        {note && <IndividualNoteCard page={note} me={me} />}

        {v.behaviors.length > 0 && (
          <section aria-labelledby="behaviors" className="flex flex-col gap-3">
            <Heading level={2} size={5} id="behaviors" className="flex min-h-9 items-center">{t.behaviors}</Heading>
            <Definitions
              rows={v.behaviors.map((b): [string, ReactNode] => [
                b.behavior,
                b.count === 0 && b.seconds === 0 ? (
                  <Muted key={b.behavior}>{t.noneCounted}</Muted>
                ) : (
                  <span key={b.behavior}>
                    <span className="tabular-nums">{t.times(b.count)}</span>
                    {b.seconds > 0 && <span className="text-secondary">{t.lastedInAll(lasted(b.seconds))}</span>}
                  </span>
                ),
              ])}
            />
            <p className="text-sm text-secondary">{t.countedBy(v.staff.name)}</p>
          </section>
        )}

        {goals.length > 0 && (
          <section aria-labelledby="goals" className="flex flex-col gap-3">
            <Heading level={2} size={5} id="goals" className="flex min-h-9 items-center">{words.clinical.visit.goals}</Heading>
            <Definitions
              rows={goals.map((g): [string, ReactNode] => {
                return [
                  g.goal.name,
                  <span key={g.goal.id}>
                    <span className="tabular-nums">{g.value === null ? "–" : goalValue(g.value, g.goal.method, terms)}</span>
                    <span className="text-secondary"> · {terms.goalMethod[g.goal.method]}</span>
                  </span>,
                ];
              })}
            />
            <p className="text-sm text-secondary">{words.clinical.visit.takenBy(v.staff.name)}</p>
          </section>
        )}

        <VisitCosts visit={v} />

        <section aria-labelledby="client" className="flex flex-col gap-3">
          <Heading level={2} size={5} id="client" className="flex min-h-9 items-center">{t.clientAndConsultant}</Heading>
          <Definitions
            rows={[
              [t.client, <Link key="c" href={`/individuals/${v.client.id}`} className="link link-primary">{name}</Link>],
              ["UCI", v.client.uci ? <MaskedUci key="u" uci={v.client.uci} /> : <Muted key="u">{t.notSet}</Muted>],
              [t.consultant, <Link key="s" href={`/staff/${v.staff.id}`} className="link link-primary">{v.staff.name}</Link>],
              [t.location, v.facility ? <span key="l">{v.facility.name}</span> : terms.visitLocation[v.location]],
            ]}
          />
        </section>

        <section aria-labelledby="auth" className="flex flex-col gap-3">
          <Heading level={2} size={5} id="auth" className="flex min-h-9 items-center">{t.authorization}</Heading>
          <Definitions
            rows={[
              [t.number, <span key="n" className="font-mono">{v.authorization.number}</span>],
              [t.service, v.service.name],
              [t.dates, t.range(f.dateShort(v.authorization.startDate), f.dateShort(v.authorization.endDate))],
              [
                t.used,
                <UnitsBar key="b" used={v.authorization.unitsUsed} authorized={v.authorization.unitsAuthorized} unit={v.service.unit} end />,
              ],
              [
                t.thisVisit,
                v.units != null ? (
                  f.units(v.units, v.service.unit)
                ) : (
                  <Muted key="t">{notHeld ? t.nothingBilled : t.atCheckOut}</Muted>
                ),
              ],
            ]}
          />
        </section>

        {(v.history.length > 0 || (v.explanation && !(waiting && canApprove))) && (
          <section aria-labelledby="history" className="flex flex-col gap-3 @2xl:col-span-2">
            <Heading level={2} size={5} id="history" className="flex min-h-9 items-center">{t.history}</Heading>
            <Card>
              <CardBody className="gap-3">
                {v.explanation && !(waiting && canApprove) && (
                  <div className="flex flex-col gap-1">
                    <span className="text-sm text-secondary">{t.explanation(v.staff.name)}</span>
                    <p>{v.explanation}</p>
                  </div>
                )}
                {v.history.length > 0 ? (
                  <ol className="flex flex-col gap-2">
                    {v.history.map((h, i) => (
                      <li key={i} className="flex flex-col">
                        <span>
                          <span className="font-medium">{terms.approvalDecision[h.decision]}</span>
                          <span className="text-secondary"> · {f.dateShort(h.at.day)}, {f.clock(h.at.time)}{h.by ? ` · ${h.by.name}` : ""}</span>
                        </span>
                        {h.comment && <span>{h.comment}</span>}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <Muted>{t.noDecision}</Muted>
                )}
              </CardBody>
            </Card>
          </section>
        )}
      </div>
    </article>
  );
}
