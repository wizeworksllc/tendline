import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Button, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { MyNoteRow, MyNotes, MyVisit, SessionNotePage } from "@tendline/contracts";
import { CalendarDays, CircleCheck, Clock, Download, Lock } from "@tendline/ui/icons";
import { NoteForm } from "@/app/visits/[id]/note/note-form";
import { ReadOnlyNote } from "@/components/read-only-note";
import { StateLabel, statusTone } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";
import { RecordedCard } from "@/components/visit/recorded-card";
import { api, getAiAvailable } from "@/lib/api";
import { clientName } from "@/lib/format";
import { MessageButton } from "./message-button";

/** The note and the consultant's own visit it belongs to; null when either is not theirs to open. */
export async function openNote(id: string): Promise<{ page: SessionNotePage; mine: MyVisit } | null> {
  const [note, visit] = await Promise.all([api(`/visits/${id}/note`), api(`/me/visits/${id}`)]);
  if (note.status === 404 || visit.status === 404) return null;
  if (!note.ok) throw new Error(`GET /visits/:id/note failed with ${note.status}`);
  if (!visit.ok) throw new Error(`GET /me/visits/:id failed with ${visit.status}`);
  return { page: (await note.json()) as SessionNotePage, mine: (await visit.json()) as MyVisit };
}

type Props = {
  page: SessionNotePage;
  mine: MyVisit;
  /** The note's row on the list, when it is on the tab shown. */
  row: MyNoteRow | null;
  reviewer: MyNotes["reviewer"];
  next: string | null;
  today: string;
  words: Words;
};

/**
 * VISIT-19 (D-99): one note, beside the list from 1280 px and its own screen
 * under that. A note owed is the form to finish and sign; a signed one says
 * who reviews it, or who approved it, and reads as text.
 */
export async function NotePanel({ page, mine, row, reviewer, next, today, words }: Props) {
  const { t, f, terms } = words;
  const w = t.notes;
  const v = page.visit;
  const owed = page.lock === null;
  const ai = owed ? await getAiAvailable() : false;
  const day = (v.checkIn ?? v.scheduledStart).day;
  const range = v.checkIn && v.checkOut ? f.clockRange(v.checkIn.time, v.checkOut.time) : f.clockRange(v.scheduledStart.time, v.scheduledEnd.time);
  const when = (x: { day: string; time: string }) => f.dayTime(x, today);
  const state = v.status === "in_progress" ? <StateLabel text={t.visit.notSigned} tone="warning" /> : <StateLabel text={terms.visitStatus[v.status]} tone={statusTone(v.status)} />;
  const approved = v.status === "approved" || v.status === "billed" || v.status === "locked";
  const back = page.sentBack;
  const signedAt = page.note?.signedAt ?? null;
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
            </div>
            <Button render={<Link href={`/visits/${v.id}/note`} />}>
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

          {/* Nothing to write yet, or the office closed it: say why, as the visit's note does. */}
          {page.lock && page.lock !== "signed" && (
            <Alert color="info" variant="soft">
              <Lock aria-hidden />
              <AlertContent>
                <AlertTitle>{page.lock === "closed" ? t.note.cantChange : t.note.notYet}</AlertTitle>
                <AlertDescription>{terms.noteLock[page.lock]}</AlertDescription>
              </AlertContent>
            </Alert>
          )}

          {(v.status === "submitted" || approved) && signedAt && (
            <>
              <ul className="flex flex-col gap-2">
                <li className="flex items-center gap-2">
                  <CircleCheck aria-hidden className="size-4 shrink-0 text-success" />
                  {w.youSigned(when(signedAt))}
                </li>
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
                  <a href={`/visits/${v.id}/service-log`} className="btn">
                    <Download aria-hidden />
                    {w.downloadPdf}
                  </a>
                )}
              </div>
            </>
          )}
        </CardBody>
      </Card>

      {v.checkIn && (
        <RecordedCard visitId={v.id} client={clientName(v.client)} goals={mine.goals} behaviors={mine.behaviors} last={mine.lastTime} open={owed} />
      )}

      {owed ? (
        <NoteForm key={v.id} initial={page} today={today} ai={ai} panel={{ next, reviewer: reviewer?.name ?? null }} />
      ) : (
        page.template && page.note && <ReadOnlyNote fields={page.template.fields} answers={page.note.answers} title={t.note.title} />
      )}
    </div>
  );
}
