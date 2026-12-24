import Link from "next/link";
import type { ReactNode } from "react";
import { Alert, AlertContent, AlertDescription, AlertTitle, Badge, CardBody } from "@wizeworks/silicaui-react";
import type { ApprovalView, IndividualNotePage, VisitDetail, VisitFlag } from "@tendline/contracts";
import { logAnswers } from "@tendline/domain";
import { logFieldLabel, logPlaceText, type StaffWords } from "@tendline/i18n";
import { Download, Plus } from "@tendline/ui/icons";
import { answerText, NoteAnswers } from "@/app/visits/individual-note";
import { VisitChecks } from "@/app/visits/visit-checks";
import { VisitCosts } from "@/app/visits/visit-costs";
import { Definitions, Muted } from "@/components/definitions";
import { PageCrumbs, RecordColumns, RecordHeader, RecordSection } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { TemplateLink } from "@/components/template-link";
import { UnitsBar } from "@/components/units-bar";
import { fullName } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { addLogHref, canAddLog, logState, logTemplateHref, noteTemplateHref } from "@/lib/service-logs";
import { flagNote, flagReason } from "@/lib/visits";
import { readerNow } from "@/lib/zone";
import { ApproveButton, ReopenDialog, SavePlaceDialog, SendBackDialog } from "./decisions";
import { NoteGaps } from "./note-gaps";
import { daysWaiting, waitingSince } from "./waiting";

/**
 * D-146, APPR-02: one service log on its own page. What was done comes first, on the form it was submitted on,
 * then the time and place, every check and what it cost; beside them where it stands, the note, which never
 * holds it back (D-128), and the authorization. What failed is said at the top, and the decision is in the header.
 */
export async function LogRecord({
  visit: v,
  note: individualNote,
  queue,
  next,
  back,
  today,
  can,
  ai = false,
  mine = false,
}: {
  visit: VisitDetail;
  note: IndividualNotePage | null;
  /** The queue the visit stands in now: what may be decided. */
  queue: ApprovalView;
  /** Where a decision goes: the next log waiting, or the list. */
  next: string;
  back: string;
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
  // The latest time someone sent it back or reopened it: the reviewer should see that comment first.
  const asked = [...v.history].reverse().find((h) => h.decision === "sent_back" || h.decision === "reopened");
  const approved = [...v.history].reverse().find((h) => h.decision === "approved" || h.decision === "auto_approved");
  const flagged = queue !== "auto" && queue !== "all";

  const main = (
    <>
      {flagged && v.flags.length > 0 && (
        <div className="flex flex-col gap-3">
          {v.flags.map((flag) => {
            const more = [flagNote(flag, lang), context(flag, v, t)].filter(Boolean).join(" ");
            return (
              <Alert key={flag.code} color="warning" variant="soft">
                <AlertContent>
                  <AlertTitle>{flagReason(flag, lang)}</AlertTitle>
                  {more && <AlertDescription>{more}</AlertDescription>}
                </AlertContent>
              </Alert>
            );
          })}
          {v.flags.map((flag) => (flag.code === "OUTSIDE_RADIUS" && flag.meters ? <RadiusDrawing key="radius" flag={flag} t={t} /> : null))}
          {/* VISIT-03: a visit away from home may be at a place the client goes often. A facility visit is checked at the facility. */}
          {can.approve && !v.facility && v.flags.some((flag) => flag.code === "OUTSIDE_RADIUS") && <SavePlaceDialog id={v.id} />}
        </div>
      )}

      {flagged && asked && (
        <Alert variant="soft">
          <AlertContent>
            <AlertTitle>{words.visits.record.decided(terms.approvalDecision[asked.decision], f.dateShort(asked.at.day), asked.by?.name ?? null)}</AlertTitle>
            <AlertDescription>{asked.comment}</AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {written && (
        <RecordSection id="log-done" title={w.whatWasDone} card={false} action={can.settings && <TemplateLink href={logTemplateHref(v.service.kind)} label={w.editTemplate} />}>
          <Definitions
            layout="stack"
            rows={v.serviceLogForm.fields.map((x): [string, ReactNode] => {
              const said = answerText(answers[x.key], words.common, x.kind);
              return [logFieldLabel(x, lang), said ? <span key={x.key} className="whitespace-pre-line break-words">{said}</span> : <Muted key={x.key}>{w.nothingWritten}</Muted>];
            })}
          />
        </RecordSection>
      )}

      <RecordSection id="log-time" title={w.timePlace} card={false}>
        <Definitions
          rows={[
            [t.service, v.service.name],
            [w.times, written ? f.clockRange(from.time, to.time) : <Muted key="t">{words.visits.record.scheduledFor(f.clockRange(from.time, to.time))}</Muted>],
            ...(v.units !== null ? ([[w.units, f.units(v.units, v.service.unit)]] as [string, ReactNode][]) : []),
            ...(v.serviceLogLocation ? ([[words.visits.record.serviceLogLocation, logPlaceText(v.serviceLogLocation, lang)]] as [string, ReactNode][]) : []),
            ...(v.checkInMethod ? ([[w.checkedInWith, v.checkInMethod === "typed" ? w.typedTimes : terms.checkInMethod[v.checkInMethod]]] as [string, ReactNode][]) : []),
          ]}
        />
      </RecordSection>

      {v.verification === "flagged" && v.checkInMethod !== "typed" && (
        <RecordSection id="log-explanation" title={t.explanation}>
          <CardBody>
            {v.explanation ? <p>{v.explanation}</p> : <p className="text-secondary">{(v.manualReasonCode || v.trip?.editReason ? words.visits.record.reasonsUnderChecks : words.visits.record.noExplanation)(v.staff.name)}</p>}
          </CardBody>
        </RecordSection>
      )}

      {written && (
        <RecordSection id="log-checks" title={t.checks}>
          <VisitChecks visit={v} brief />
        </RecordSection>
      )}
      <VisitCosts visit={v} />
    </>
  );

  const side = (
    <>
      <RecordSection id="log-status" title={w.statusHead} card={false}>
        <Definitions
          rows={[
            [w.now, <StateLabel key="s" text={state.text} tone={state.tone} />],
            ...(queue === "review" ? ([[t.waitingHead, t.waited(daysWaiting(waitingSince(v, v.history.at(-1)), today))]] as [string, ReactNode][]) : []),
            ...(approved && queue !== "review" && queue !== "sent_back" ? ([[terms.approvalDecision[approved.decision], [f.dateShort(approved.at.day), approved.by?.name].filter(Boolean).join(", ")]] as [string, ReactNode][]) : []),
          ]}
        />
        {queue === "todo" && written && <p className="text-sm text-secondary">{w.waitingToSubmit(v.staff.name)}</p>}
        {queue === "sent_back" && <p className="text-sm text-secondary">{t.waitingFor(v.staff.name)}</p>}
        {queue === "review" && mine && can.approve && <p className="text-sm">{t.ownVisit}</p>}
      </RecordSection>

      {written && (
        <RecordSection id="log-note" title={t.note} action={can.settings && <TemplateLink href={noteTemplateHref(v.service.kind)} label={w.noteTemplates} />}>
          <CardBody className="gap-3">
            <Badge variant="soft" className="self-start">{w.optional}</Badge>
            {individualNote?.note ? <NoteAnswers page={individualNote} /> : <p>{w.noNote}</p>}
            {ai && queue === "review" && individualNote?.note && individualNote.template && (
              <NoteGaps key={`${v.id}-${individualNote.note.version}`} id={v.id} fields={individualNote.template.fields.map((x) => ({ key: x.key, label: x.label }))} />
            )}
          </CardBody>
        </RecordSection>
      )}

      <RecordSection id="log-auth" title={words.visits.record.authorization}>
        <CardBody className="gap-2">
          <p className="text-sm text-secondary">{t.authEnds(v.authorization.number, f.dateShort(v.authorization.endDate))}</p>
          <UnitsBar used={v.authorization.unitsUsed} authorized={v.authorization.unitsAuthorized} unit={v.service.unit} sayUsed />
        </CardBody>
      </RecordSection>

      {v.history.length > 0 && (
        <RecordSection id="log-history" title={t.history}>
          <CardBody>
            <ol className="flex flex-col gap-2 text-sm">
              {v.history.map((h, i) => (
                <li key={i}>
                  <span className="font-medium">{terms.approvalDecision[h.decision]}</span>
                  <span className="text-secondary"> · {f.dateShort(h.at.day)}{h.by ? ` · ${h.by.name}` : ""}</span>
                  {h.comment && <span className="block">{h.comment}</span>}
                </li>
              ))}
            </ol>
          </CardBody>
        </RecordSection>
      )}
    </>
  );

  const day = v.scheduledStart.day;
  return (
    <article aria-labelledby="log-title" className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.title, href: back }, { label: `${fullName(v.client)}, ${f.dateShort(day)}` }]} />
      <RecordHeader
        titleId="log-title"
        title={fullName(v.client)}
        facts={
          <>
            {w.logFor(f.shortDay(day), v.staff.name)}{" · "}
            <Link href={`/visits/${v.id}`} className="link link-primary font-semibold">{t.openRecord}</Link>
          </>
        }
        actions={
          <>
            {["submitted", "approved", "billed", "locked"].includes(v.status) && (
              <a href={`/visits/${v.id}/service-log`} target="_blank" rel="noopener" className="btn">
                <Download aria-hidden />
                {w.pdf}
              </a>
            )}
            {queue === "review" && can.approve && !mine && (
              <>
                <SendBackDialog id={v.id} next={next} consultant={v.staff.name} />
                <ApproveButton id={v.id} next={next} />
              </>
            )}
            {queue === "auto" && can.approve && <ReopenDialog id={v.id} />}
            {can.schedule && canAddLog(v, await readerNow()) && (
              <Link href={addLogHref({ visit: v.id })} className="btn btn-primary">
                <Plus aria-hidden />
                {w.add}
              </Link>
            )}
          </>
        }
      />
      <RecordColumns main={main} side={side} />
    </article>
  );
}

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
