import { Card, CardBody, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { NoteAnswer, SessionNotePage } from "@tendline/contracts";
import { AlertTriangle, CircleCheck } from "@tendline/ui/icons";
import { Muted } from "@/components/definitions";
import { formatShortDay } from "@/lib/format";
import { clock } from "@/lib/visits";
import { words } from "@/lib/words";

/** One answer as text: a list joined, yes or no in words, nothing as null. */
export function answerText(a: NoteAnswer | undefined): string | null {
  if (a === undefined) return null;
  if (Array.isArray(a)) return a.length ? a.join(" · ") : null;
  if (typeof a === "boolean") return a ? "Yes" : "No";
  const s = String(a).trim();
  return s === "" ? null : s;
}

/** VISIT-07: the consultant's note, read-only, field by field on its template version. */
export function SessionNoteCard({ page, me }: { page: SessionNotePage; me: string | null }) {
  const { template, note, lock, visit } = page;
  // The consultant reading their own visit is spoken to; anyone else reads their name.
  const mine = me !== null && visit.staff.id === me;
  const signed = note?.signedAt;
  const status = signed
    ? `Signed ${formatShortDay(signed.day)}, ${clock(signed.time)}${note.signedBy ? ` by ${note.signedBy.name}` : ""}${note.version > 1 ? ` · version ${note.version}` : ""}`
    : note
      ? `Draft, last saved ${formatShortDay(note.savedAt.day)}, ${clock(note.savedAt.time)}. ${mine ? "You have" : `${visit.staff.name} has`} not signed it yet.${mine ? " Sign it in the consultant app." : ""}`
      : null;

  return (
    <section aria-labelledby="note" className="flex flex-col gap-3 lg:col-span-2">
      <h2 id="note" className="flex min-h-9 items-center">Session note</h2>
      <Card>
        <CardBody className="gap-4">
          {!template || (!note && lock && lock !== "closed") ? (
            <p className="text-secondary">{lock ? words.noteLock[lock] : "No note template for this service."}</p>
          ) : !note ? (
            <p className="text-secondary">{mine ? "You have not started the note. Write it in the consultant app on your phone." : `${visit.staff.name} has not started the note.`}</p>
          ) : (
            <>
              <p className="flex items-start gap-2 text-sm">
                {signed ? (
                  <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                ) : (
                  <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
                )}
                {status}
              </p>
              {/* Labels and answers side by side, read left to right: answers can be long. */}
              <MetadataList className="grid-cols-[minmax(0,8rem)_minmax(0,1fr)] sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
                <MetadataItem label="Template" className="text-left">
                  {template.name} v{template.version}
                </MetadataItem>
                {template.fields.map((f) => {
                  const text = answerText(note.answers[f.key]);
                  return (
                    <MetadataItem key={f.key} label={f.label} className="text-left">
                      {text ? <span className="whitespace-pre-line">{text}</span> : <Muted>No answer</Muted>}
                    </MetadataItem>
                  );
                })}
              </MetadataList>
            </>
          )}
        </CardBody>
      </Card>
    </section>
  );
}

/** APPR-02: the note in the review panel: answers stacked under their labels, to read next to the checks. */
export function NoteAnswers({ page }: { page: SessionNotePage }) {
  const { template, note, visit } = page;
  if (!template || !note) return <p className="text-secondary">{visit.staff.name} has not written the note.</p>;
  return (
    <>
      {!note.signedAt && <p className="text-sm text-secondary">Draft. {visit.staff.name} has not signed it yet.</p>}
      <MetadataList layout="stack">
        {template.fields.map((f) => {
          const text = answerText(note.answers[f.key]);
          return (
            <MetadataItem key={f.key} label={f.label}>
              {text ? <span className="whitespace-pre-line">{text}</span> : <Muted>No answer</Muted>}
            </MetadataItem>
          );
        })}
      </MetadataList>
      <p className="text-sm text-secondary">
        {template.name} v{template.version}
        {note.signedAt && `, signed ${formatShortDay(note.signedAt.day)} ${clock(note.signedAt.time)}`}
      </p>
    </>
  );
}
