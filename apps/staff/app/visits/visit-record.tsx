import Link from "next/link";
import type { ReactNode } from "react";
import { Alert, AlertContent, AlertDescription, AlertTitle, CardBody } from "@wizeworks/silicaui-react";
import type { IndividualNotePage, VisitDetail, VisitGoalValues } from "@tendline/contracts";
import { goalValue } from "@/lib/goals";
import { Definitions, Muted } from "@/components/definitions";
import { MaskedUci } from "@/components/masked-uci";
import { PageCrumbs, RecordColumns, RecordHeader, RecordSection } from "@/components/record-parts";
import { StateLabel, type Tone } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { fullName } from "@/lib/clients";
import { distance, lasted, visitState } from "@/lib/visits";
import { getWords } from "@/lib/lang";
import { logAnswers } from "@tendline/domain";
import { logFieldLabel, logPlaceText } from "@tendline/i18n";
import { SetUp } from "@/components/settings/set-up";
import { TemplateLink } from "@/components/template-link";
import { addLogHref, canAddLog, logTemplateHref, openLogHref } from "@/lib/service-logs";
import { readerNow } from "@/lib/zone";
import { ApproveButton, SendBackDialog } from "../approvals/decisions";
import { MarkMissedDialog, VisitMoreMenu } from "./dialogs";
import { answerText, IndividualNoteCard } from "./individual-note";
import { VisitChecks } from "./visit-checks";
import { VisitCosts } from "./visit-costs";

/** The review state beside the check result, in the same badge with its own tone: waiting or sent back asks for action. */
const STATUS_TONE: Partial<Record<VisitDetail["status"], Tone>> = { submitted: "warning", sent_back: "warning" };

/** VISIT-01, VISIT-04: one visit, what each check found, and what it uses of the authorization. */
export async function VisitRecord({
  visit: v,
  note,
  goals,
  me,
  canApprove,
  canSchedule,
  canServiceLog,
  canSettings,
}: {
  visit: VisitDetail;
  note: IndividualNotePage | null;
  /** GOAL-03: the goal data taken in the visit. */
  goals: VisitGoalValues["items"];
  me: string | null;
  /** APPR-02: the reader may approve the visit or send it back. */
  canApprove: boolean;
  /** VISIT-01: the reader may move a visit that has not started. */
  canSchedule: boolean;
  /** VISIT-16: the reader may open the service log. */
  canServiceLog: boolean;
  /** D-146: the reader may change the forms in Settings. */
  canSettings: boolean;
}) {
  const { lang, t: words, terms, f } = await getWords();
  const t = words.visits.record;
  const place = v.facility ? v.facility.name : terms.visitLocation[v.location];
  const state = visitState(v, lang);
  const name = fullName(v.client);
  const day = v.scheduledStart.day;
  const scheduled = v.status === "scheduled";
  const method = v.checkInMethod ? terms.checkInMethod[v.checkInMethod] : null;
  const waiting = v.status === "submitted";
  const notHeld = v.status === "cancelled" || v.status === "missed";
  // The latest send-back or reopen comment: the reviewer reads it first.
  const lastAsk = [...v.history].reverse().find((h) => h.decision === "sent_back" || h.decision === "reopened");

  // VISIT-27: the consultant's own words on the service log.
  const answers = logAnswers(v.serviceLogDetails);
  const written = v.serviceLogForm.fields.flatMap((x): [string, string][] => {
    const said = answerText(answers[x.key], words.common, x.kind);
    return said ? [[logFieldLabel(x, lang), said]] : [];
  });
  const over = canAddLog(v, await readerNow());

  const facts = [f.label(f.longDay(day)), f.clockRange(v.scheduledStart.time, v.scheduledEnd.time), v.service.name, place, v.staff.name];

  // D-131: the main column holds what the visit found; the side column its facts.
  const main = (
    <>
      {waiting && canApprove && (
        <RecordSection id="review" title={t.review}>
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
        </RecordSection>
      )}

      <RecordSection id="checks" title={t.checks}>
        <VisitChecks visit={v} />
      </RecordSection>

      <RecordSection id="record" title={t.checkInOut} card={false}>
        <Definitions
          layout="stack"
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
              ? ([[t.serviceLogLocation, logPlaceText(v.serviceLogLocation, lang)]] as [string, string][])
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
      </RecordSection>

      {written.length > 0 && (
        <RecordSection id="service-details" title={t.serviceDetails} card={false} action={canSettings && <TemplateLink href={logTemplateHref(v.service.kind)} label={words.serviceLogs.editTemplate} />}>
          <Definitions layout="stack" rows={written.map(([label, text]): [string, ReactNode] => [label, <span key="t" className="whitespace-pre-line break-words">{text}</span>])} />
        </RecordSection>
      )}

      {note && <IndividualNoteCard page={note} me={me} canSettings={canSettings} />}

      {v.behaviors.length > 0 && (
        <RecordSection id="behaviors" title={t.behaviors} card={false}>
          <Definitions
            layout="stack"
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
        </RecordSection>
      )}

      {goals.length > 0 && (
        <RecordSection id="goals" title={words.clinical.visit.goals} card={false}>
          <Definitions
            layout="stack"
            rows={goals.map((g): [string, ReactNode] => [
              g.goal.name,
              <span key={g.goal.id}>
                <span className="tabular-nums">{g.value === null ? "–" : goalValue(g.value, g.goal.method, terms)}</span>
                <span className="text-secondary"> · {terms.goalMethod[g.goal.method]}</span>
              </span>,
            ])}
          />
          <p className="text-sm text-secondary">{words.clinical.visit.takenBy(v.staff.name)}</p>
        </RecordSection>
      )}

      <VisitCosts visit={v} layout="stack" />

      {(v.history.length > 0 || (v.explanation && !(waiting && canApprove))) && (
        <RecordSection id="history" title={t.history}>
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
        </RecordSection>
      )}
    </>
  );

  const side = (
    <>
      <RecordSection id="client" title={t.clientAndConsultant} card={false}>
        <Definitions
          layout="stack"
          rows={[
            [t.client, <Link key="c" href={`/individuals/${v.client.id}`} className="link link-primary">{name}</Link>],
            ["UCI", v.client.uci ? <MaskedUci key="u" uci={v.client.uci} /> : <Muted key="u">{t.notSet}</Muted>],
            [t.consultant, <Link key="s" href={`/staff/${v.staff.id}`} className="link link-primary">{v.staff.name}</Link>],
            [t.location, v.facility ? <span key="l">{v.facility.name}</span> : terms.visitLocation[v.location]],
            // SCHED-01: a visit booked as part of a repeating booking says so, and how many are still to come.
            ...(v.series
              ? ([[
                  t.repeatsLabel,
                  <span key="r">
                    {t.repeats(
                      v.series.every,
                      v.series.weekdays.map((d) => terms.weekdayShort[d]).join(", "),
                      v.series.untilDay ? t.until(f.dateShort(v.series.untilDay)) : t.forCount(v.series.count ?? 0),
                    )}
                    {scheduled && <span className="block text-secondary">{t.laterLeft(v.series.later)}</span>}
                  </span>,
                ]] as [string, ReactNode][])
              : []),
          ]}
        />
      </RecordSection>

      <RecordSection id="auth" title={t.authorization} card={false}>
        <Definitions
          layout="stack"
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
      </RecordSection>
    </>
  );

  return (
    <article aria-labelledby="visit-title" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: words.visits.visits.title, href: `/visits?day=${day}` }, { label: `${f.dateShort(day)}, ${f.clock(v.scheduledStart.time)}` }]} />

      <RecordHeader
        titleId="visit-title"
        title={t.heading(name)}
        badge={
          <>
            <StateLabel text={state.text} tone={state.tone} />
            {!["scheduled", "in_progress", "cancelled", "missed"].includes(v.status) && (
              <StateLabel text={terms.visitStatus[v.status]} tone={STATUS_TONE[v.status] ?? "ok"} />
            )}
          </>
        }
        facts={facts.join(" · ")}
        actions={
          // D-131: three buttons at most. The individual opens from Individual and consultant; Cancel visit waits behind More, last.
          <>
            {scheduled && (
              <>
                {v.late && <MarkMissedDialog visit={v} />}
                {/* D-131: seven fields or more, so moving a visit is a page of its own. */}
                {canSchedule && !over && <Link href={`/visits/${v.id}/move`} className="btn">{words.visits.dialogs.move}</Link>}
                {/* D-146: a visit that passed with no check-in can still get its log. */}
                {over && canSchedule && <Link href={addLogHref({ visit: v.id })} scroll={false} className="btn btn-primary">{words.serviceLogs.add}</Link>}
                <VisitMoreMenu visit={v} move={over && canSchedule} />
              </>
            )}
            {/* D-146: each visit has one service log, so the button opens it. */}
            {canServiceLog && v.checkOut && canSettings && <SetUp page="visits" />}
            {canServiceLog && v.checkOut && <Link href={openLogHref(v.id)} scroll={false} className="btn btn-primary">{words.serviceLogs.open}</Link>}
          </>
        }
      />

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

      <RecordColumns main={main} side={side} />
    </article>
  );
}
