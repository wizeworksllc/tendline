import Link from "next/link";
import { Button, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { VISIT_OPEN_STATUSES, type MyServiceLogRow, type MyServiceLogs, type MyVisit, type IndividualNotePage } from "@tendline/contracts";
import { logPlaceText } from "@tendline/i18n";
import { CalendarDays, CircleCheck, Clock, Download } from "@tendline/ui/icons";
import { NoteCard } from "@/components/note/note-card";
import { StateLabel, statusTone } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";
import { DetailsCard } from "@/components/visit/details-card";
import { LocationCard } from "@/components/visit/location-card";
import { RecordedCard } from "@/components/visit/recorded-card";
import { SubmitVisit } from "@/components/visit/submit-visit";
import { api, getServiceLogLocation } from "@/lib/api";
import { clientName } from "@/lib/format";
import { MessageButton } from "./message-button";

/** The consultant's own visit and its note; null when either is not theirs to open. */
export async function openLog(id: string): Promise<{ page: IndividualNotePage; mine: MyVisit } | null> {
  const [note, visit] = await Promise.all([api(`/visits/${id}/note`), api(`/me/visits/${id}`)]);
  if (note.status === 404 || visit.status === 404) return null;
  if (!note.ok) throw new Error(`GET /visits/:id/note failed with ${note.status}`);
  if (!visit.ok) throw new Error(`GET /me/visits/:id failed with ${visit.status}`);
  return { page: (await note.json()) as IndividualNotePage, mine: (await visit.json()) as MyVisit };
}

type Props = {
  page: IndividualNotePage;
  mine: MyVisit;
  /** The note's row on the list, when it is on the tab shown. */
  row: MyServiceLogRow | null;
  reviewer: MyServiceLogs["reviewer"];
  next: string | null;
  today: string;
  words: Words;
};

/**
 * VISIT-19 (D-99, D-128): one visit's service log, beside the list from 1280 px
 * and its own screen under that. A visit owed shows its location, what was done, its
 * note and Submit visit; a submitted one says who reviews it, or who approved it.
 * The note is its own record on its own page: here only its card.
 */
export async function LogPanel({ page, mine, row, reviewer, next, today, words }: Props) {
  const { t, f, terms } = words;
  const w = t.serviceLogs;
  const v = page.visit;
  const owed = (VISIT_OPEN_STATUSES as readonly string[]).includes(v.status);
  const place = owed && v.checkIn ? await getServiceLogLocation(v.id) : null;
  const day = (v.checkIn ?? v.scheduledStart).day;
  const range = v.checkIn && v.checkOut ? f.clockRange(v.checkIn.time, v.checkOut.time) : f.clockRange(v.scheduledStart.time, v.scheduledEnd.time);
  const when = (x: { day: string; time: string }) => f.dayTime(x, today);
  const state = v.status === "in_progress" ? <StateLabel text={t.visit.notSubmitted} tone="warning" /> : <StateLabel text={terms.visitStatus[v.status]} tone={statusTone(v.status)} />;
  const approved = v.status === "approved" || v.status === "billed" || v.status === "locked";
  const back = page.sentBack;
  const submittedAt = row?.submittedAt ?? null;
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardBody className="gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Heading level={2} size={4}>{clientName(v.client)}</Heading>
                {state}
              </span>
              <span>{`${f.label(f.longDay(day))}, ${range}`}</span>
              <span className="text-sm text-secondary">{v.service.name}</span>
              {!owed && v.serviceLogLocation && (
                <span className="text-sm text-secondary">{logPlaceText(v.serviceLogLocation, words.lang)}</span>
              )}
            </div>
            <Button render={<Link href={`/visits/${v.id}/service-log`} />}>
              <CalendarDays aria-hidden />
              {w.openVisit}
            </Button>
          </div>

          {v.status === "sent_back" && back && (
            <section aria-label={w.whatToFix} className="flex flex-wrap items-start gap-3 rounded-field bg-error/10 p-4">
              <span className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
                {back.comment && <span className="text-lg font-semibold whitespace-pre-line">“{back.comment}”</span>}
                <span className="text-sm text-secondary">{w.by(back.by?.name ?? f.label(w.office), when(back.at))}</span>
              </span>
              {back.by && <MessageButton staffId={back.by.id} />}
            </section>
          )}

          {(v.status === "submitted" || approved) && (
            <>
              <ul className="flex flex-col gap-2">
                {submittedAt && (
                  <li className="flex items-center gap-2">
                    <CircleCheck aria-hidden className="size-4 shrink-0 text-success" />
                    {w.youSubmitted(when(submittedAt))}
                  </li>
                )}
                <li className="flex items-center gap-2">
                  {approved ? <CircleCheck aria-hidden className="size-4 shrink-0 text-success" /> : <Clock aria-hidden className="size-4 shrink-0 text-secondary" />}
                  {approved
                    ? v.approvedBy
                      ? w.approvedBy(v.approvedBy.name, row?.approvedAt ? when(row.approvedAt) : null)
                      : w.approvedAuto(row?.approvedAt ? when(row.approvedAt) : null)
                    : w.reviewsNext(reviewer?.name ?? null)}
                </li>
              </ul>
              {!approved && <p className="text-sm text-secondary">{w.locked(reviewer?.name ?? null)}</p>}
              <div className="flex flex-wrap gap-2">
                {!approved && reviewer && <MessageButton staffId={reviewer.id} />}
                {approved && (
                  // A file, not a page: a plain link with Silica's button class, so the browser downloads it.
                  <a href={`/visits/${v.id}/service-log/pdf`} className="btn">
                    <Download aria-hidden />
                    {w.downloadPdf}
                  </a>
                )}
              </div>
            </>
          )}
        </CardBody>
      </Card>

      {place && <LocationCard key={`location-${v.id}`} visitId={v.id} location={place.location} facilities={place.facilities} />}

      {v.checkIn && <DetailsCard key={`details-${v.id}`} visitId={v.id} details={mine.visit.serviceLogDetails} form={mine.visit.serviceLogForm} open={owed} />}

      {/* D-140: what was recorded goes with the note. Only a visit with no note to write keeps it here. */}
      {v.checkIn && !page.template && (
        <RecordedCard visitId={v.id} client={clientName(v.client)} goals={mine.goals} behaviors={mine.behaviors} last={mine.lastTime} open={owed} />
      )}

      <NoteCard page={page} today={today} words={words} />
      <SubmitVisit visit={v} panel={{ next, reviewer: reviewer?.name ?? null }} />
    </div>
  );
}
