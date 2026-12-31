import type { ReactNode } from "react";
import Link from "next/link";
import { AlertContent, AlertDescription, AlertTitle, Collapse, CollapseContent, CollapseTitle } from "@wizeworks/silicaui-react";
import { VISIT_CHECK_FLAGS, VISIT_CHECKS, type ApprovalView, type VisitDetail, type VisitFlag, type VisitGoalValues } from "@tendline/contracts";
import { logAnswers, visitStage, visitSteps } from "@tendline/domain";
import { logFieldLabel, logPlaceText, visitCostsTitle, visitFormWords, visitPlaceText, type StaffWords } from "@tendline/i18n";
import { Download, NotebookPen } from "@tendline/ui/icons";
import { LogTemplate } from "@tendline/ui/log-template";
import { PageNote } from "@tendline/ui/page-note";
import { SidePanelAnswers, SidePanelBody, SidePanelFoot, SidePanelRows, SidePanelSection } from "@tendline/ui/side-panel";
import { VisitDay } from "@tendline/ui/visit-day";
import { VisitSteps } from "@tendline/ui/visit-steps";
import { LogCosts } from "@/components/service-logs/log-costs";
import { MaskedUci } from "@/components/masked-uci";
import { StateLabel } from "@/components/state-label";
import { TemplateLink } from "@/components/template-link";
import { ViewPanel } from "@/components/view-panel";
import { fullName } from "@/lib/clients";
import { goalValue } from "@/lib/goals";
import { getWords } from "@/lib/lang";
import { canEditVisit, hasPassed, LOGS, logTemplateHref, openLogHref, typedOpen } from "@/lib/service-logs";
import { distance, flagNote, flagReason, lasted, stageState } from "@/lib/visits";
import { readerNow } from "@/lib/zone";
import { ApproveButton, ReopenDialog, SavePlaceDialog, SendBackDialog, SubmitLogButton } from "./decisions";
import { CancelVisitButton, MarkMissedDialog, VisitMoreMenu } from "./dialogs";
import { answerText } from "./individual-note";
import { VisitChecks } from "./visit-checks";
import { daysWaiting, waitingSince } from "./waiting";

/**
 * D-169, VISIT-35: one visit, from booked to billed, in its side panel. What needs a decision is said first, then the
 * step line, the visit, and under it always its service log (D-170). The clinical note is a record of its own, so here it is only a link. The next step is at the foot.
 */
export async function VisitPanel({
  visit: v,
  queue,
  next,
  today,
  can,
  me,
  goals,
}: {
  visit: VisitDetail;
  /** The queue its log stands in: what may be decided. */
  queue: ApprovalView;
  /** Where a decision goes: the next log waiting; null goes back to the page behind. */
  next: string | null;
  today: string;
  can: { approve: boolean; schedule: boolean; settings: boolean };
  me: string | null;
  goals: VisitGoalValues["items"];
}) {
  const [{ lang, t: words, terms, f }, now] = await Promise.all([getWords(), readerNow()]);
  const t = words.visits.approvals;
  const r = words.visits.record;
  const p = words.visits.page.panel;
  const w = words.serviceLogs;
  const stage = visitStage(v);
  const mine = me === v.staff.id;
  const ended = !["booked", "late", "now", "cancelled", "missed"].includes(stage);
  const submitted = ended && stage !== "log";
  const notHeld = stage === "cancelled" || stage === "missed";
  const typed = v.checkInMethod === "typed";
  const flagged = queue !== "auto" && queue !== "all";
  const failed = VISIT_CHECKS.filter((c) => v.flags.some((x) => VISIT_CHECK_FLAGS[c].includes(x.code))).length;
  const away = v.flags.find((x) => x.code === "OUTSIDE_RADIUS" && x.meters);
  const asked = [...v.history].reverse().find((h) => h.decision === "sent_back" || h.decision === "reopened");
  const approved = [...v.history].reverse().find((h) => h.decision === "approved" || h.decision === "auto_approved");
  const answers = logAnswers(v.serviceLogDetails);
  const wrote = v.serviceLogForm.fields.some((x) => answerText(answers[x.key], words.common, x.kind));
  const left = v.authorization.unitsApproved - v.authorization.unitsUsed;
  const day = f.label(f.shortDay(v.scheduledStart.day));
  const deciding = queue === "review" && can.approve && !mine;
  const over = can.schedule && hasPassed(v, now);
  const edits = can.schedule && canEditVisit(v);
  const submits = can.schedule && typedOpen(v);
  const booked = v.status === "scheduled";

  const log = submitted || (!notHeld && wrote) ? (
    <SidePanelSection
      title={words.serviceLogs.one}
      action={can.settings && <TemplateLink href={logTemplateHref(v.service.kind)} label={w.editTemplate} />}
    >
      {!submitted && <p className="text-secondary">{w.waitingToSubmit(v.staff.name)}</p>}
      <LogTemplate kind={v.service.kind} version={v.serviceLogForm.version} newest={v.serviceLogForm.newest} lang={lang} />
      <SidePanelAnswers empty={w.nothingWritten} rows={v.serviceLogForm.fields.map((x) => ({ label: logFieldLabel(x, lang), text: answerText(answers[x.key], words.common, x.kind) }))} />
      {submitted && v.serviceLogLocation && <SidePanelRows rows={[{ label: r.location, value: logPlaceText(v.serviceLogLocation, lang) }]} />}
    </SidePanelSection>
  ) : null;
  const noLog =
    log || notHeld ? null : (
      // slop-ok: a box inside the panel, where a Card is a section with a line above it
      <div className="flex flex-col gap-0.5 rounded-box border border-dashed border-base-300 px-4 py-3">
        <span className="font-semibold">{stage === "log" ? p.logNotSubmitted : w.one}</span>
        <span className="text-secondary">{stage === "log" && v.checkOut ? p.checkedOutAt(v.staff.name, v.checkOut.day === today ? f.clock(v.checkOut.time) : `${f.shortDay(v.checkOut.day)}, ${f.clock(v.checkOut.time)}`) : p.logAfter(v.staff.name)}</span>
      </div>
    );
  const costs = v.checkIn && (
    <SidePanelSection title={visitCostsTitle(v, lang)}>
      <LogCosts visit={v} can={can.approve || can.schedule} own={mine} />
    </SidePanelSection>
  );

  const facts: { label: string; value: ReactNode }[] = [
    { label: r.service, value: `${v.service.name}${v.units !== null ? ` · ${f.units(v.units, v.service.unit)}` : ""}` },
    ...(v.checkIn && v.checkOut
      ? [{ label: p.inAndOut, value: `${f.clockRange(v.checkIn.time, v.checkOut.time)} · ${typed ? p.typed : v.checkInMethod ? terms.checkInMethod[v.checkInMethod] : f.duration(v.minutes ?? 0)}` }]
      : v.checkIn
        ? [
            { label: r.checkedIn, value: `${f.clock(v.checkIn.time)}${v.checkInMethod ? ` · ${terms.checkInMethod[v.checkInMethod]}` : ""}` },
            { label: p.soFar, value: p.of(f.duration(minutesSince(v.checkIn, now)), f.duration(v.scheduledMinutes)) },
          ]
        : []),
    // A submitted log says where it was. Until then the visit does, also when its times were typed.
    ...(submitted && v.serviceLogLocation ? [] : [{ label: r.location, value: visitPlaceText(v, lang) }]),
    ...(v.checkIn ? [{ label: p.booked, value: `${day}, ${f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}` }] : []),
    ...(v.series
      ? [
          {
            label: r.repeatsLabel,
            value: (
              <>
                {r.repeats(v.series.every, v.series.weekdays.map((d) => terms.weekdayShort[d]).join(", "), v.series.untilDay ? r.until(f.dateShort(v.series.untilDay)) : r.forCount(v.series.count ?? 0))}
                {booked && <span className="block text-secondary">{r.laterLeft(v.series.later)}</span>}
              </>
            ),
          },
        ]
      : []),
    { label: p.unitsLeft, value: <span className={left < 0 ? "font-semibold text-error" : undefined}>{v.authorization.unitsPeriod === "month" ? w.authLeftIn(left, f.units(v.authorization.unitsApproved, v.service.unit), f.month(v.scheduledStart.day.slice(0, 7))) : w.authLeft(left, f.units(v.authorization.unitsApproved, v.service.unit))}</span> },
    { label: r.authorization, value: <><span className="font-mono">{v.authorization.number}</span><span className="block text-secondary">{r.range(f.dateShort(v.authorization.startDate), f.dateShort(v.authorization.endDate))}</span></> },
    ...(v.client.uci ? [{ label: "UCI", value: <MaskedUci uci={v.client.uci} /> }] : []),
    ...(v.submittedAt && submitted ? [{ label: w.submittedOn, value: `${f.dateShort(v.submittedAt.day)}, ${f.clock(v.submittedAt.time)}` }] : []),
    ...(queue === "review" ? [{ label: t.waitingHead, value: t.waited(daysWaiting(waitingSince(v, v.history.at(-1)), today)) }] : []),
    ...(approved && (stage === "approved" || stage === "billed") ? [{ label: terms.approvalDecision[approved.decision], value: approved.by ? p.dayBy(f.dateShort(approved.at.day), approved.by.name) : f.dateShort(approved.at.day) }] : []),
    ...(v.billedMonth ? [{ label: terms.visitStage.billed, value: p.invoice(f.label(f.month(v.billedMonth))) }] : []),
  ];
  const more: { label: string; value: ReactNode }[] = v.checkIn
    ? [
        ...(v.checkInCard ? [{ label: p.card, value: <span className="font-mono">{v.checkInCard}</span> }] : []),
        { label: r.accuracy, value: v.checkInAccuracyMeters !== null ? r.accuracyText(v.checkInAccuracyMeters, v.checkOutAccuracyMeters) : r.notRecorded },
        ...(v.checkInMeters !== null || v.checkOutMeters !== null
          ? [{ label: r.distance(v.facility ? "facility" : v.location === "community" ? "community" : "address"), value: r.distanceText(v.checkInMeters !== null ? distance(v.checkInMeters, lang) : null, v.checkOutMeters !== null ? distance(v.checkOutMeters, lang) : null) }]
          : []),
        ...(v.offline ? [{ label: r.recorded, value: r.offline }] : []),
      ]
    : [];

  const visit = (
    <SidePanelSection title={p.visit}>
      <SidePanelRows rows={facts} />
      {v.checkIn && (
        <Collapse ghost open={(flagged && failed > 0) || undefined} className="border-t border-base-300">
          <CollapseTitle className="px-0 py-2.5">
            <span className="flex flex-auto items-center justify-between gap-4 font-normal">
              <span className="text-secondary">{r.checks}</span>
              <span>{p.checks(VISIT_CHECKS.length - failed, failed)}</span>
            </span>
          </CollapseTitle>
          <CollapseContent className="flex flex-col gap-3 px-0">
            <VisitChecks visit={v} />
            {away && <RadiusDrawing flag={away} t={t} />}
            {/* VISIT-03: a visit away from home may be at a place the client goes often. A facility visit is checked at the facility. */}
            {can.approve && !v.facility && away && <SavePlaceDialog id={v.id} />}
            <SidePanelRows rows={more} />
          </CollapseContent>
        </Collapse>
      )}
    </SidePanelSection>
  );

  return (
    <ViewPanel
      path={`/visits/${v.id}`}
      back={LOGS}
      title={<Link href={`/individuals/${v.client.id}`} className="link link-hover">{fullName(v.client)}</Link>}
      badge={<StateLabel {...stageState(v, lang)} />}
      sub={
        <>
          {day}, {f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}{" · "}
          <Link href={`/staff/${v.staff.id}`} className="link link-hover">{v.staff.name}</Link>
        </>
      }
    >
      <SidePanelBody>
        <VisitSteps steps={visitSteps(v, { billing: true })} terms={terms} />
        {v.late && (
          <PageNote color="warning">
            <AlertContent>
              <AlertTitle>{r.lateTitle(v.staff.name)}</AlertTitle>
              <AlertDescription>{r.lateText(f.clock(v.scheduledStart.time), v.staff.name)}</AlertDescription>
            </AlertContent>
            {v.staff.phone && (
              <a href={`tel:${v.staff.phone.replace(/[^\d+]/g, "")}`} className="btn btn-sm">{words.visits.table.callName(v.staff.name)}</a>
            )}
          </PageNote>
        )}
        {stage === "cancelled" && (
          <PageNote>
            <AlertContent>
              <AlertTitle>{r.cancelled}</AlertTitle>
              <AlertDescription>{v.cancelReason}</AlertDescription>
            </AlertContent>
          </PageNote>
        )}
        {v.missed && (
          <PageNote>
            <AlertContent>
              <AlertTitle>{r.missed(terms.missedReason[v.missed.reason])}</AlertTitle>
              {v.missed.note && <AlertDescription>{v.missed.note}</AlertDescription>}
            </AlertContent>
          </PageNote>
        )}
        {flagged &&
          v.flags.map((flag, i) => {
            const about = [flagNote(flag, lang), context(flag, v, t), i === 0 && failed === 1 && v.flags.length === 1 && !typed ? w.othersPassed(VISIT_CHECKS.length - 1) : null].filter(Boolean).join(" ");
            return (
              <PageNote key={flag.code} color="warning">
                <AlertContent>
                  <AlertTitle>{flagReason(flag, lang)}</AlertTitle>
                  {about && <AlertDescription>{about}</AlertDescription>}
                </AlertContent>
              </PageNote>
            );
          })}
        {flagged && asked && (
          <PageNote>
            <AlertContent>
              <AlertTitle>{r.decided(terms.approvalDecision[asked.decision], f.dateShort(asked.at.day), asked.by?.name ?? null)}</AlertTitle>
              <AlertDescription>{asked.comment}</AlertDescription>
            </AlertContent>
          </PageNote>
        )}
        {(v.explanation || (queue === "review" && v.verification === "flagged" && !typed)) && (
          <p>
            <span className="font-semibold">{t.explanation}: </span>
            {v.explanation ?? (v.manualReasonCode || v.trip?.editReason ? r.reasonsUnderChecks : r.noExplanation)(v.staff.name)}
          </p>
        )}
        {queue === "sent_back" && <p className="text-secondary">{t.waitingFor(v.staff.name)}</p>}
        {queue === "review" && mine && can.approve && <p>{t.ownVisit}</p>}
        {queue === "review" && !can.approve && <p className="text-secondary">{r.whoReviews.trim()}</p>}

        {visit}
        {/* VISIT-38 (D-180): the other visits of its day at one location. */}
        {v.group && v.group.visits.length > 1 && (
          <SidePanelSection title={visitFormWords(lang).dayTitle(v.group.facility.name)}>
            <VisitDay lang={lang} group={v.group} current={v.id} href={(id) => openLogHref(id)} linkAs={Link} />
          </SidePanelSection>
        )}
        {log ?? noLog}
        {costs}

        {v.note && (
          // slop-ok: a box inside the panel, where a Card is a section with a line above it
          <div className="flex items-start gap-3 rounded-box border border-base-300 px-4 py-3">
            <NotebookPen aria-hidden className="mt-0.5 size-4 shrink-0 text-secondary" />
            <span className="flex min-w-0 flex-auto flex-col">
              <span className="font-semibold">{words.visits.note.title}</span>
              <span className="text-secondary">{(v.note.state === "submitted" ? p.noteBy : p.noteDraft)(f.dateShort(v.note.at.day), v.note.by.name)}</span>
            </span>
            {(v.note.state === "submitted" || v.note.by.id === me) && (
              <Link href={`/notes/${v.note.id}`} scroll={false} className="link link-primary font-semibold">{words.shared.index.open}</Link>
            )}
          </div>
        )}
        {/* The counts belong to the note. With no note there is nowhere else to read them. */}
        {!v.note && (v.behaviors.length > 0 || goals.length > 0) && (
          <SidePanelSection title={p.goalsAndBehaviors}>
            <SidePanelRows
              rows={[
                ...goals.map((g) => ({ label: g.goal.name, value: g.value === null ? "–" : goalValue(g.value, g.goal.method, terms) })),
                ...v.behaviors.map((b) => ({ label: b.behavior, value: b.count === 0 && b.seconds === 0 ? r.noneCounted : `${r.times(b.count)}${b.seconds > 0 ? r.lastedInAll(lasted(b.seconds)) : ""}` })),
              ]}
            />
          </SidePanelSection>
        )}

        {v.history.length > 0 && (
          <SidePanelSection title={t.history}>
            <ol className="flex flex-col gap-2 text-sm">
              {v.history.map((h, i) => (
                <li key={i}>
                  <span className="font-medium">{terms.approvalDecision[h.decision]}</span>
                  <span className="text-secondary"> · {f.dateShort(h.at.day)}, {f.clock(h.at.time)}{h.by ? ` · ${h.by.name}` : ""}</span>
                  {h.comment && <span className="block">{h.comment}</span>}
                </li>
              ))}
            </ol>
          </SidePanelSection>
        )}
      </SidePanelBody>

      {(submitted || submits || (booked && (can.schedule || v.late))) && (
        <SidePanelFoot
          start={
            submitted ? (
              <a href={`/visits/${v.id}/service-log`} target="_blank" rel="noopener" className="btn">
                <Download aria-hidden />
                {w.pdf}
              </a>
            ) : (
              over && <VisitMoreMenu visit={v} />
            )
          }
        >
          {deciding && (
            <>
              <SendBackDialog id={v.id} next={next} consultant={v.staff.name} />
              <ApproveButton id={v.id} next={next} />
            </>
          )}
          {queue === "auto" && can.approve && <ReopenDialog id={v.id} />}
          {booked && v.late && <MarkMissedDialog visit={v} />}
          {booked && can.schedule && !over && <CancelVisitButton visit={v} />}
          {edits && <Link href={`/visits/${v.id}/edit`} scroll={false} className={submits ? "btn" : "btn btn-primary"}>{visitFormWords(lang).edit}</Link>}
          {/* VISIT-30: nobody checked in, so the office may send the log too. */}
          {submits && <SubmitLogButton id={v.id} name={fullName(v.client)} />}
        </SidePanelFoot>
      )}
    </ViewPanel>
  );
}

/** Whole minutes from a moment to now, both on the reader's clock. */
const minutesSince = (from: { day: string; time: string }, now: { day: string; time: string }) => Math.max(0, Math.round((Date.parse(`${now.day}T${now.time}Z`) - Date.parse(`${from.day}T${from.time}Z`)) / 60_000));

type Approvals = StaffWords["visits"]["approvals"];

/** What else the reviewer needs for a location flag: was it the right card, and how sure was the phone. */
function context(f: VisitFlag, v: VisitDetail, t: Approvals): string | null {
  if (f.code !== "OUTSIDE_RADIUS") return null;
  const accuracy = v.checkInAccuracyMeters ?? null;
  return v.checkInCard || accuracy !== null ? t.context(v.checkInCard ?? null, accuracy) : null;
}

/**
 * A drawing, not a map: the address with its radius, and how far away the
 * check-in was. No coordinates, so nothing about where the client lives leaves the record.
 */
function RadiusDrawing({ flag, t }: { flag: VisitFlag; t: Approvals }) {
  const radius = flag.radiusMeters ?? 150;
  const meters = flag.meters!;
  const r = 40;
  const cx = 100;
  const cy = 74;
  const x = cx + Math.min(250, Math.max(r + 40, (meters / radius) * r));
  return (
    <svg viewBox="0 0 400 150" role="img" aria-label={t.drawing(meters, radius)} className="block h-auto w-full rounded-field bg-base-200">
      <circle cx={cx} cy={cy} r={r} fill="none" className="stroke-base-content/40" strokeWidth="1.5" strokeDasharray="5 5" />
      <circle cx={cx} cy={cy} r="6" className="fill-base-content" />
      <path d={`M${cx + 6} ${cy} L${x - 8} ${cy}`} className="stroke-warning" strokeWidth="1.5" strokeDasharray="3 4" />
      <circle cx={x} cy={cy} r="7" className="fill-primary stroke-base-100" strokeWidth="3" />
      <text x={cx} y={cy - r - 10} textAnchor="middle" fontSize="11" fontWeight="600" className="fill-base-content">{t.addressOnFile}</text>
      <text x={cx} y={cy + r + 18} textAnchor="middle" fontSize="10" className="fill-base-content/70">{t.radius(radius)}</text>
      <text x={x} y={cy + 24} textAnchor="middle" fontSize="11" fontWeight="600" className="fill-base-content">{t.checkIn}</text>
      <text x={(cx + r + x) / 2} y={cy - 8} textAnchor="middle" fontSize="11" fontWeight="600" className="fill-base-content">{meters} m</text>
    </svg>
  );
}
