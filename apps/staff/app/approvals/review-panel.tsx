import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Heading } from "@wizeworks/silicaui-react";
import type { ApprovalView, IndividualNotePage, VisitDetail, VisitFlag } from "@tendline/contracts";
import { SidePanel, SidePanelHeader } from "@/components/list-and-panel";
import { UnitsBar } from "@/components/units-bar";
import { listName } from "@/lib/clients";
import type { StaffWords } from "@tendline/i18n";
import { flagNote, flagReason } from "@/lib/visits";
import { getWords } from "@/lib/lang";
import { NoteAnswers } from "@/app/visits/individual-note";
import { VisitChecks } from "@/app/visits/visit-checks";
import { VisitCosts } from "@/app/visits/visit-costs";
import { ApproveButton, ReopenDialog, SavePlaceDialog, SendBackDialog } from "./decisions";
import { NoteGaps } from "./note-gaps";
import { daysWaiting, waitingSince } from "./waiting";

/**
 * APPR-02: one visit beside the queue. Everything needed to decide is here:
 * what failed and by how much, the consultant's words, every check, and the units.
 */
export async function ReviewPanel({ visit: v, note: individualNote, view, next, back, today, ai = false, mine = false }: { visit: VisitDetail; note: IndividualNotePage | null; view: ApprovalView; next: string; back: string; today: string; ai?: boolean; mine?: boolean }) {
  const { lang, t: words, terms, f } = await getWords();
  const t = words.visits.approvals;
  const from = v.checkIn ?? v.scheduledStart;
  const to = v.checkOut ?? v.scheduledEnd;
  const length = v.minutes !== null ? f.duration(v.minutes) : null;
  // The latest time someone sent it back or reopened it: the reviewer should see that comment first.
  const note = [...v.history].reverse().find((h) => h.decision === "sent_back" || h.decision === "reopened");

  // The shared panel: the evidence scrolls, the decision stays in view; below xl it is the page.
  return (
    <SidePanel
      back={back}
      backLabel={t.back}
      footer={
        <>
          {view === "review" && mine && <p className="basis-full text-sm">{t.ownVisit}</p>}
          {view === "review" && !mine && (
            <>
              <ApproveButton id={v.id} next={next} />
              {/* "Send back" drops "to consultant" when the panel is too narrow for both buttons on one row. */}
              <SendBackDialog id={v.id} next={next} consultant={v.staff.name} fit="container" />
            </>
          )}
          {view === "auto" && <ReopenDialog id={v.id} />}
          {view === "all" && <p className="basis-full text-sm text-secondary">{v.status === "in_progress" ? t.notSubmitted : terms.visitStatus[v.status]}</p>}
          {view === "sent_back" && <p className="basis-full text-sm text-secondary">{t.waitingFor(v.staff.name)}</p>}
        </>
      }
    >
        {/* CLIENT-01: named in full, as in the list. The service sits under the name, so the heading stays one line. */}
        <SidePanelHeader id="review-title" title={listName(v.client)}>
          <span className="font-medium">{v.service.name}</span>
          <span className="text-sm text-secondary">
            {[f.shortDay(v.scheduledStart.day), f.clockRange(from.time, to.time), length, v.units != null ? f.units(v.units, v.service.unit) : null]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <span className="text-sm">
            {v.staff.name}
            {view === "review" && <span className="text-secondary"> · {t.waitingSince(daysWaiting(waitingSince(v, v.history.at(-1)), today))}</span>}
          </span>
          <Link href={`/visits/${v.id}`} className="link link-primary w-fit text-sm font-semibold">{t.openRecord}</Link>
        </SidePanelHeader>

        {view !== "auto" &&
          v.flags.map((flag) => (
            <Alert key={flag.code} color="warning" variant="soft">
              <AlertContent>
                <AlertTitle>{flagReason(flag, lang)}</AlertTitle>
                {(flagNote(flag, lang) || context(flag, v, t)) && <AlertDescription>{[flagNote(flag, lang), context(flag, v, t)].filter(Boolean).join(" ")}</AlertDescription>}
              </AlertContent>
            </Alert>
          ))}

        {view !== "auto" && v.flags.map((flag) => (flag.code === "OUTSIDE_RADIUS" && flag.meters ? <RadiusDrawing key="radius" flag={flag} t={t} /> : null))}
        {/* VISIT-03: a visit away from home may be at a place the client goes often. A facility visit is checked at the facility. */}
        {view !== "auto" && !v.facility && v.flags.some((flag) => flag.code === "OUTSIDE_RADIUS") && <SavePlaceDialog id={v.id} />}

        {view !== "auto" && note && (
          <Alert variant="soft">
            <AlertContent>
              <AlertTitle>
                {words.visits.record.decided(terms.approvalDecision[note.decision], f.dateShort(note.at.day), note.by?.name ?? null)}
              </AlertTitle>
              <AlertDescription>{note.comment}</AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {v.verification === "flagged" && (
          <section aria-labelledby="explanation" className="flex flex-col gap-1.5">
            <Heading level={3} size={6} id="explanation">{t.explanation}</Heading>
            {v.explanation ? (
              <p>{v.explanation}</p>
            ) : (
              <p className="text-secondary">
                {(v.manualReasonCode || v.trip?.editReason ? words.visits.record.reasonsUnderChecks : words.visits.record.noExplanation)(v.staff.name)}
              </p>
            )}
          </section>
        )}

        {v.serviceLogLocation && (
          <section aria-labelledby="review-location" className="flex flex-col gap-1.5">
            <Heading level={3} size={6} id="review-location">{words.visits.record.serviceLogLocation}</Heading>
            <p>{v.serviceLogLocation.facility?.name ?? terms.serviceLogPlace[v.serviceLogLocation.place]}</p>
          </section>
        )}

        {v.serviceLogDetails.servicesPerformed && (
          <section aria-labelledby="review-performed" className="flex flex-col gap-1.5">
            <Heading level={3} size={6} id="review-performed">{words.visits.record.servicesPerformed}</Heading>
            <p className="whitespace-pre-line break-words">{v.serviceLogDetails.servicesPerformed}</p>
          </section>
        )}
        {v.serviceLogDetails.additionalDetails && (
          <section aria-labelledby="review-details" className="flex flex-col gap-1.5">
            <Heading level={3} size={6} id="review-details">{words.visits.record.additionalDetails}</Heading>
            <p className="whitespace-pre-line break-words">{v.serviceLogDetails.additionalDetails}</p>
          </section>
        )}

        <section aria-labelledby="review-checks" className="flex flex-col gap-1.5">
          <Heading level={3} size={6} id="review-checks">{t.checks}</Heading>
          <div className="-mx-4">
            <VisitChecks visit={v} brief />
          </div>
        </section>

        <VisitCosts visit={v} headingLevel={3} />

        {individualNote && (
          <section aria-labelledby="review-note" className="flex flex-col gap-1.5">
            <Heading level={3} size={6} id="review-note">{t.note}</Heading>
            <NoteAnswers page={individualNote} />
            {ai && view === "review" && individualNote.note && individualNote.template && (
              <NoteGaps key={`${v.id}-${individualNote.note.version}`} id={v.id} fields={individualNote.template.fields.map((x) => ({ key: x.key, label: x.label }))} />
            )}
          </section>
        )}

        <section aria-labelledby="review-auth" className="flex flex-col gap-1.5">
          <Heading level={3} size={6} id="review-auth">
            {t.authEnds(v.authorization.number, f.dateShort(v.authorization.endDate))}
          </Heading>
          <UnitsBar used={v.authorization.unitsUsed} authorized={v.authorization.unitsAuthorized} unit={v.service.unit} sayUsed />
        </section>

        {v.history.length > 0 && (
          <section aria-labelledby="review-history" className="flex flex-col gap-1.5">
            <Heading level={3} size={6} id="review-history">{t.history}</Heading>
            <ol className="flex flex-col gap-1 text-sm">
              {v.history.map((h, i) => (
                <li key={i}>
                  <span className="font-medium">{terms.approvalDecision[h.decision]}</span>
                  <span className="text-secondary"> · {f.dateShort(h.at.day)}{h.by ? ` · ${h.by.name}` : ""}</span>
                  {h.comment && <span className="block">{h.comment}</span>}
                </li>
              ))}
            </ol>
          </section>
        )}
    </SidePanel>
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
