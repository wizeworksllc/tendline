import { PageNote } from "@tendline/ui/page-note";
import Link from "next/link";
import type { ReactNode } from "react";
import { AlertContent, AlertDescription, AlertTitle, Badge } from "@wizeworks/silicaui-react";
import { VISIT_CHECK_FLAGS, VISIT_CHECKS, type ApprovalView, type IndividualNotePage, type VisitDetail, type VisitFlag } from "@tendline/contracts";
import { logAnswers } from "@tendline/domain";
import { logFieldLabel, logPlaceText, type StaffWords } from "@tendline/i18n";
import { Download, Plus } from "@tendline/ui/icons";
import { LogTemplateSection } from "@tendline/ui/log-template";
import { SidePanelAnswers, SidePanelBody, SidePanelFoot, SidePanelRows, SidePanelSection } from "@tendline/ui/side-panel";
import { answerText, NoteAnswers } from "@/app/visits/individual-note";
import { VisitChecks } from "@/app/visits/visit-checks";
import { ViewPanel } from "@/components/view-panel";
import { StateLabel } from "@/components/state-label";
import { TemplateLink } from "@/components/template-link";
import { fullName } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { addLogHref, canAddLog, logState, LOGS, logTemplateHref, noteTemplateHref, openLogHref } from "@/lib/service-logs";
import { flagNote, flagReason } from "@/lib/visits";
import { readerNow } from "@/lib/zone";
import { ApproveButton, ReopenDialog, SavePlaceDialog, SendBackDialog } from "./decisions";
import { NoteGaps } from "./note-gaps";
import { daysWaiting, waitingSince } from "./waiting";

/**
 * D-146, D-152, APPR-02: one service log in the panel. A check that failed is said at the top. Then what was done, on
 * the form it was submitted on, the time and place, and the note, which never holds it back (D-128). The miles, the
 * checks and the history follow when there are any. The decision is at the foot, always in reach.
 */
export async function LogRecord({
  visit: v,
  note: individualNote,
  queue,
  next,
  today,
  can,
  ai = false,
  mine = false,
}: {
  visit: VisitDetail;
  note: IndividualNotePage | null;
  /** The queue the visit stands in now: what may be decided. */
  queue: ApprovalView;
  /** Where a decision goes: the next log waiting; null goes back to the page behind. */
  next: string | null;
  today: string;
  can: { approve: boolean; schedule: boolean; settings: boolean };
  ai?: boolean;
  mine?: boolean;
}) {
  const { lang, t: words, terms, f } = await getWords();
  const t = words.visits.approvals;
  const w = words.serviceLogs;
  const from = v.checkIn ?? v.scheduledStart;
  const to = v.checkOut ?? v.scheduledEnd;
  const state = logState(v.status, lang);
  const answers = logAnswers(v.serviceLogDetails);
  const written = !["scheduled", "cancelled", "missed"].includes(v.status);
  const typed = v.checkInMethod === "typed";
  // The latest time someone sent it back or reopened it: the reviewer should see that comment first.
  const asked = [...v.history].reverse().find((h) => h.decision === "sent_back" || h.decision === "reopened");
  const approved = [...v.history].reverse().find((h) => h.decision === "approved" || h.decision === "auto_approved");
  const flagged = queue !== "auto" && queue !== "all";
  const failed = VISIT_CHECKS.filter((c) => v.flags.some((x) => VISIT_CHECK_FLAGS[c].includes(x.code))).length;
  const away = flagged ? v.flags.find((x) => x.code === "OUTSIDE_RADIUS" && x.meters) : undefined;
  const range = f.clockRange(from.time, to.time);
  const day = f.label(f.shortDay(from.day));
  const left = v.authorization.unitsAuthorized - v.authorization.unitsUsed;
  const mainJob = queue === "review" && can.approve && !mine;
  const reopens = queue === "auto" && can.approve;
  const adds = can.schedule && canAddLog(v, await readerNow());
  const pdf = ["submitted", "approved", "billed", "locked"].includes(v.status);

  return (
    <ViewPanel
      path={openLogHref(v.id)}
      back={LOGS}
      title={fullName(v.client)}
      badge={<StateLabel text={state.text} tone={state.tone} />}
      sub={
        <>
          {w.logFor(f.shortDay(v.scheduledStart.day), v.staff.name)}{" · "}
          <Link href={`/visits/${v.id}`} className="link link-primary font-semibold">{w.openVisit}</Link>
        </>
      }
    >
      <SidePanelBody>
        {flagged &&
          v.flags.map((flag, i) => {
            const more = [flagNote(flag, lang), context(flag, v, t), i === 0 && failed === 1 && v.flags.length === 1 && !typed ? w.othersPassed(VISIT_CHECKS.length - 1) : null].filter(Boolean).join(" ");
            return (
              <PageNote key={flag.code} color="warning">
                <AlertContent>
                  <AlertTitle>{flagReason(flag, lang)}</AlertTitle>
                  {more && <AlertDescription>{more}</AlertDescription>}
                </AlertContent>
              </PageNote>
            );
          })}
        {flagged && asked && (
          <PageNote>
            <AlertContent>
              <AlertTitle>{words.visits.record.decided(terms.approvalDecision[asked.decision], f.dateShort(asked.at.day), asked.by?.name ?? null)}</AlertTitle>
              <AlertDescription>{asked.comment}</AlertDescription>
            </AlertContent>
          </PageNote>
        )}
        {queue === "todo" && written && <p className="text-secondary">{w.waitingToSubmit(v.staff.name)}</p>}
        {queue === "sent_back" && <p className="text-secondary">{t.waitingFor(v.staff.name)}</p>}
        {queue === "review" && mine && can.approve && <p>{t.ownVisit}</p>}

        {written && (
          <LogTemplateSection kind={v.service.kind} version={v.serviceLogForm.version} newest={v.serviceLogForm.newest} lang={lang} action={can.settings && <TemplateLink href={logTemplateHref(v.service.kind)} label={w.editTemplate} />}>
            <SidePanelAnswers empty={w.nothingWritten} rows={v.serviceLogForm.fields.map((x) => ({ label: logFieldLabel(x, lang), text: answerText(answers[x.key], words.common, x.kind) }))} />
          </LogTemplateSection>
        )}

        <SidePanelSection first={!written} title={w.timePlace}>
          <SidePanelRows
            rows={[
              { label: t.service, value: `${v.service.name}${v.units !== null ? ` · ${f.units(v.units, v.service.unit)}` : ""}` },
              { label: w.times, value: written ? `${day}, ${range}` : <span className="text-secondary">{words.visits.record.scheduledFor(`${day}, ${range}`)}</span> },
              ...(v.serviceLogLocation ? [{ label: w.form.location, value: logPlaceText(v.serviceLogLocation, lang) }] : []),
              ...(v.checkInMethod ? [{ label: w.checkedInWith, value: typed ? w.typedTimes : terms.checkInMethod[v.checkInMethod] }] : []),
              ...(written && !v.flags.length && !typed ? [{ label: t.checks, value: t.passed }] : []),
              { label: words.visits.record.authorization, value: <span className={left < 0 ? "font-semibold text-error" : undefined}>{w.authLeft(left, f.units(v.authorization.unitsAuthorized, v.service.unit))}</span> },
              ...(queue === "review" ? [{ label: t.waitingHead, value: t.waited(daysWaiting(waitingSince(v, v.history.at(-1)), today)) }] : []),
              ...(approved && queue !== "review" && queue !== "sent_back" ? [{ label: terms.approvalDecision[approved.decision], value: [f.dateShort(approved.at.day), approved.by?.name].filter(Boolean).join(", ") }] : []),
              ...costs(v, words, terms, f),
            ]}
          />
        </SidePanelSection>

        {written && (
          <SidePanelSection title={t.note} action={can.settings && <TemplateLink href={noteTemplateHref(v.service.kind)} label={w.noteTemplates} />}>
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <Badge variant="soft">{w.optional}</Badge>
              {!individualNote?.note && w.noNote}
            </p>
            {individualNote?.note && <NoteAnswers page={individualNote} />}
            {ai && queue === "review" && individualNote?.note && individualNote.template && (
              <NoteGaps key={`${v.id}-${individualNote.note.version}`} id={v.id} fields={individualNote.template.fields.map((x) => ({ key: x.key, label: x.label }))} />
            )}
          </SidePanelSection>
        )}

        {written && v.flags.length > 0 && (
          <SidePanelSection title={t.checks}>
            {v.verification === "flagged" && !typed && (
              <p>
                <span className="font-semibold">{t.explanation}: </span>
                {v.explanation ?? (v.manualReasonCode || v.trip?.editReason ? words.visits.record.reasonsUnderChecks : words.visits.record.noExplanation)(v.staff.name)}
              </p>
            )}
            <VisitChecks visit={v} brief />
            {away && <RadiusDrawing flag={away} t={t} />}
            {/* VISIT-03: a visit away from home may be at a place the client goes often. A facility visit is checked at the facility. */}
            {can.approve && !v.facility && away && <SavePlaceDialog id={v.id} />}
          </SidePanelSection>
        )}

        {v.history.length > 0 && (
          <SidePanelSection title={t.history}>
            <ol className="flex flex-col gap-2 text-sm">
              {v.history.map((h, i) => (
                <li key={i}>
                  <span className="font-medium">{terms.approvalDecision[h.decision]}</span>
                  <span className="text-secondary"> · {f.dateShort(h.at.day)}{h.by ? ` · ${h.by.name}` : ""}</span>
                  {h.comment && <span className="block">{h.comment}</span>}
                </li>
              ))}
            </ol>
          </SidePanelSection>
        )}
      </SidePanelBody>

      {(pdf || mainJob || reopens || adds) && (
        <SidePanelFoot
          start={
            pdf && (
              <a href={`/visits/${v.id}/service-log`} target="_blank" rel="noopener" className="btn">
                <Download aria-hidden />
                {w.pdf}
              </a>
            )
          }
        >
          {mainJob && (
            <>
              <SendBackDialog id={v.id} next={next} consultant={v.staff.name} />
              <ApproveButton id={v.id} next={next} />
            </>
          )}
          {reopens && <ReopenDialog id={v.id} />}
          {adds && (
            <Link href={addLogHref({ visit: v.id })} replace scroll={false} className="btn btn-primary">
              <Plus aria-hidden />
              {w.add}
            </Link>
          )}
        </SidePanelFoot>
      )}
    </ViewPanel>
  );
}

/** EXP-01, EXP-02, EXP-03: the miles and expenses that approving pays, each a line, with the reason for typed miles and the receipt. */
function costs(v: VisitDetail, words: StaffWords, terms: Terms, f: StaffFormat): { label: string; value: ReactNode }[] {
  const t = words.visits.record;
  const trip = v.trip;
  // Miles typed where no road distance was known are the whole drive; the usual commute came off after.
  const typed = trip && trip.roadMiles === null && trip.commuteMiles > 0 ? Math.round((trip.claimedMiles + trip.commuteMiles) * 10) / 10 : null;
  return [
    ...(trip && trip.from !== "none"
      ? [
          {
            label: t.milesClaimed,
            value: (
              <>
                <span className="tabular-nums">{f.miles(trip.claimedMiles)}{trip.amountCents !== null && ` · ${f.money(trip.amountCents)}`}</span>
                {trip.commuteMiles > 0 && <span className="block text-sm text-secondary">{t.lessCommute(typed === null ? null : f.miles(typed), f.miles(trip.commuteMiles))}</span>}
                {trip.editReason && <span className="block text-sm text-secondary">{t.changedFrom(trip.calculatedMiles === null ? t.noDistance : f.miles(trip.calculatedMiles), trip.editReason)}</span>}
              </>
            ),
          },
        ]
      : []),
    ...v.expenses.map((e) => ({
      label: terms.expenseCategory[e.category],
      value: (
        <>
          <span className="tabular-nums">{f.money(e.amountCents)}</span>
          {" · "}
          {e.receipt ? <a href={`/expenses/${e.id}/receipt`} target="_blank" rel="noopener" className="link link-primary">{t.receipt}</a> : <span className="text-secondary">{t.noReceipt}</span>}
          {e.note && <span className="block text-sm text-secondary">{e.note}</span>}
        </>
      ),
    })),
  ];
}

type Words = Awaited<ReturnType<typeof getWords>>;
type Terms = Words["terms"];
type StaffFormat = Words["f"];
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
