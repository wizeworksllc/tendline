import { PageNote } from "@tendline/ui/page-note";
import { redirect } from "next/navigation";
import { AlertContent, AlertDescription, AlertTitle, EmptyState } from "@wizeworks/silicaui-react";
import { VISIT_OPEN_STATUSES, type IndividualNotePage, type MyVisit } from "@tendline/contracts";
import { logAnswers, placeNeedsWords, unfinishedLogFields } from "@tendline/domain";
import { logFieldLabel, logPlaceText, visitCostWords } from "@tendline/i18n";
import { CircleAlert, ClipboardList } from "@tendline/ui/icons";
import { LogTemplateSection } from "@tendline/ui/log-template";
import { SidePanelAnswers, SidePanelBody, SidePanelRows, SidePanelSection } from "@tendline/ui/side-panel";
import { NoteCard } from "@/components/note/note-card";
import { StateLabel, statusTone } from "@/components/state-label";
import { ViewPanel } from "@/components/view-panel";
import { UnitsFact } from "@/components/visit/facts";
import { RecordedCard } from "@/components/visit/recorded-card";
import { SubmitVisit } from "@/components/visit/submit-visit";
import { api, getServiceLogLocation } from "@/lib/api";
import { answerWords } from "@/lib/note";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { openLogHref, serviceLogsHref } from "@/lib/service-logs";
import { flagLine } from "@/lib/visit-flag";
import { readerToday } from "@/lib/zone";
import { LogCosts } from "./log-costs";
import { MessageButton } from "./message-button";

/** The person's own visit and its note; null when it is not theirs to open. */
export async function readLog(id: string): Promise<{ page: IndividualNotePage; mine: MyVisit } | null> {
  const [note, visit] = await Promise.all([api(`/visits/${id}/note`), api(`/me/visits/${id}`)]);
  if (note.status === 404 || visit.status === 404) return null;
  if (!note.ok) throw new Error(`GET /visits/:id/note failed with ${note.status}`);
  if (!visit.ok) throw new Error(`GET /me/visits/:id failed with ${visit.status}`);
  return { page: (await note.json()) as IndividualNotePage, mine: (await visit.json()) as MyVisit };
}

/**
 * VISIT-19, VISIT-21 (D-128, D-152): one service log in its panel, from the
 * list, from Today, right after check-out, or from any page that names the
 * visit. It reads: what was done, the miles and expenses, where, and the note,
 * which never holds it back. While it is owed, Edit opens its form over it and Submit
 * visit is at the foot once what it needs is written.
 * Submitted, all but the miles and expenses only reads, with who reviews it or who approved it.
 */
export async function OpenLog({ id }: { id: string }) {
  const [log, words, today] = await Promise.all([readLog(id), getWords(), readerToday()]);
  const { t, f, terms, lang } = words;
  const w = t.serviceLogs;
  if (!log) {
    return (
      <ViewPanel path={openLogHref(id)} back={serviceLogsHref("all")} title={w.notFound}>
        <SidePanelBody>
          <EmptyState icon={<ClipboardList aria-hidden />} title={w.notFound} description={w.notFoundText} />
        </SidePanelBody>
      </ViewPanel>
    );
  }
  const { page, mine } = log;
  const v = mine.visit;
  // Before check-out there is no log yet: the visit is its own screen.
  if (v.status === "scheduled" || (v.status === "in_progress" && !v.checkOut)) redirect(`/visits/${id}`);
  const open = (VISIT_OPEN_STATUSES as readonly string[]).includes(v.status);
  const place = open && v.checkIn ? await getServiceLogLocation(id) : null;
  const range = v.checkIn && v.checkOut ? f.clockRange(v.checkIn.time, v.checkOut.time) : f.clockRange(v.scheduledStart.time, v.scheduledEnd.time);
  const day = f.label(f.shortDay((v.checkIn ?? v.scheduledStart).day));
  const service = `${v.service.name}${v.units !== null ? ` · ${f.units(v.units, v.service.unit)}` : ""}`;
  const approved = v.status === "approved" || v.status === "billed" || v.status === "locked";
  const approval = v.history.findLast((h) => h.decision === "approved" || h.decision === "auto_approved");
  const when = (x: { day: string; time: string }) => f.dayTime(x, today);
  const answers = logAnswers(v.serviceLogDetails);
  const at = v.serviceLogLocation ?? place?.location ?? null;
  const placed = at !== null && !placeNeedsWords(at);
  const ready = placed && unfinishedLogFields(v.serviceLogForm.fields, v.serviceLogDetails).length === 0;
  const asked = v.status === "sent_back" ? page.sentBack : null;
  return (
    <ViewPanel
      key={id}
      path={openLogHref(id)}
      back={serviceLogsHref("all")}
      title={clientName(v.client)}
      badge={v.status === "in_progress" ? <StateLabel text={t.visit.notSubmitted} tone="warning" /> : <StateLabel text={terms.visitStatus[v.status]} tone={statusTone(v.status)} />}
      sub={`${day}, ${range} · ${service}`}
    >
      <SidePanelBody>
        {asked && (
          <PageNote color="warning" icon={<CircleAlert aria-hidden />}>
            <AlertContent>
              <AlertTitle>{`${asked.by ? t.submit.sentBackBy(asked.by.name) : t.submit.sentBackOffice}, ${f.shortDay(asked.at.day)}`}</AlertTitle>
              <AlertDescription>
                {asked.comment && <span className="block whitespace-pre-line font-semibold">“{asked.comment}”</span>}
                {t.submit.sentBackText}
              </AlertDescription>
            </AlertContent>
            {asked.by && <MessageButton staffId={asked.by.id} />}
          </PageNote>
        )}
        {open &&
          v.flags.map((flag) => (
            <PageNote key={flag.code} color="warning">
              <AlertContent>
                <AlertDescription>{flagLine(flag, v.scheduledStart, words)}</AlertDescription>
              </AlertContent>
            </PageNote>
          ))}
        {/* The flag already says the visit goes past the units. */}
        {open && mine.unitsLeft <= 0 && !v.flags.some((x) => x.code === "UNITS_EXCEEDED") && <UnitsFact mine={mine} words={words} />}
        {v.checkIn && (
          <LogTemplateSection kind={v.service.kind} version={v.serviceLogForm.version} newest={v.serviceLogForm.newest} lang={lang}>
            <SidePanelAnswers empty={t.submit.nothingWritten} rows={v.serviceLogForm.fields.map((x) => ({ label: logFieldLabel(x, lang), text: answerWords(answers[x.key], t.note) }))} />
          </LogTemplateSection>
        )}
        {/* D-164: open to change after the log is submitted too, until they are paid. */}
        {v.checkIn && (
          <SidePanelSection title={visitCostWords(lang).title}>
            <LogCosts visit={v} />
          </SidePanelSection>
        )}
        {open ? (
          <SidePanelSection title={t.submit.timePlace}>
            <SidePanelRows rows={[{ label: t.submit.location, value: at ? logPlaceText(at, lang) : <span className="text-secondary">{t.submit.nothingWritten}</span> }]} />
          </SidePanelSection>
        ) : (
          <SidePanelSection title={t.submit.timePlace}>
            <SidePanelRows
              rows={[
                ...(v.serviceLogLocation ? [{ label: t.submit.location, value: logPlaceText(v.serviceLogLocation, lang) }] : []),
                ...(mine.submittedAt ? [{ label: w.submittedLabel, value: w.youSubmitted(when(mine.submittedAt)) }] : []),
                {
                  label: w.status,
                  value: !approved ? w.reviewsNext(mine.reviewer?.name ?? null) : v.approvedBy ? w.approvedBy(v.approvedBy.name, approval ? when(approval.at) : null) : w.approvedAuto(approval ? when(approval.at) : null),
                },
              ]}
            />
            {!approved && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 flex-1 basis-56 text-sm text-secondary">{w.locked(mine.reviewer?.name ?? null)}</p>
                {mine.reviewer && <MessageButton staffId={mine.reviewer.id} />}
              </div>
            )}
          </SidePanelSection>
        )}

        <NoteCard page={page} today={today} words={words} open={open} />
        {/* D-140: what was recorded goes with the note. Only a visit with no note to write keeps it here. */}
        {v.checkIn && !page.template && <RecordedCard visitId={id} client={clientName(v.client)} goals={mine.goals} behaviors={mine.behaviors} last={mine.lastTime} open={open} />}
      </SidePanelBody>
      <SubmitVisit visit={v} ready={ready} />
    </ViewPanel>
  );
}
