import { Badge, Card, CardBody, MetadataItem, MetadataList, Heading } from "@wizeworks/silicaui-react";
import type { NoteAnswer, NoteField, IndividualNotePage } from "@tendline/contracts";
import { AlertTriangle, CircleCheck } from "@tendline/ui/icons";
import { AddendaList } from "@/components/addenda-list";
import { Muted } from "@/components/definitions";
import type { StaffWords } from "@tendline/i18n";
import { TemplateLink } from "@/components/template-link";
import { getWords } from "@/lib/lang";
import { noteTemplateHref } from "@/lib/service-logs";

/** One answer as text: a list joined, an empty list as none, yes or no in words, nothing as null. */
export function answerText(a: NoteAnswer | undefined, common: StaffWords["common"], kind?: NoteField["kind"]): string | null {
  if (a === undefined) return null;
  if (Array.isArray(a)) return a.length ? a.join(" · ") : kind === "plan_steps" ? common.noneUsed : kind === "behaviors" ? common.noneSeen : null;
  if (typeof a === "boolean") return a ? common.yes : common.no;
  const s = String(a).trim();
  return s === "" ? null : s;
}

/** VISIT-07, D-128: the consultant's individual note, read-only, field by field on its template version, with its addenda (VISIT-25). */
export async function IndividualNoteCard({ page, me, canSettings = false }: { page: IndividualNotePage; me: string | null; canSettings?: boolean }) {
  const { t: words, terms, f } = await getWords();
  const t = words.visits.note;
  const { template, note, lock, visit } = page;
  // The consultant reading their own visit is spoken to; anyone else reads their name.
  const mine = me !== null && visit.staff.id === me;
  const submitted = note?.submittedAt;
  const status = submitted
    ? t.submitted(f.dateShort(submitted.day), f.clock(submitted.time), note.submittedBy?.name ?? null)
    : note
      ? t.draft(f.dateShort(note.savedAt.day), f.clock(note.savedAt.time)) + (mine ? t.notSubmittedMine : t.notSubmitted(visit.staff.name))
      : null;

  return (
    <section aria-labelledby="note" className="flex flex-col gap-3">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span className="flex items-center gap-2.5">
          <Heading level={2} size={5} id="note">{t.title}</Heading>
          {/* D-128, D-146: a visit is submitted and billed with no note. */}
          <Badge variant="soft">{words.serviceLogs.optional}</Badge>
        </span>
        {canSettings && <TemplateLink href={noteTemplateHref(visit.service.kind)} label={words.serviceLogs.noteTemplates} />}
      </div>
      <Card>
        <CardBody className="gap-4">
          {!template || (!note && lock && lock !== "closed") ? (
            <p className="text-secondary">{lock ? terms.noteLock[lock] : t.noTemplate}</p>
          ) : !note ? (
            <p className="text-secondary">{mine ? t.notStartedMine : t.notStarted(visit.staff.name)}</p>
          ) : (
            <>
              <p className="flex items-start gap-2 text-sm">
                {submitted ? (
                  <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                ) : (
                  <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
                )}
                {status}
              </p>
              {/* Labels and answers side by side, read left to right: answers can be long. */}
              <MetadataList className="grid-cols-[minmax(0,8rem)_minmax(0,1fr)] sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
                <MetadataItem label={t.template} className="text-left">
                  {template.name} v{template.version}
                </MetadataItem>
                {template.fields.map((field) => {
                  const text = answerText(note.answers[field.key], words.common, field.kind);
                  return (
                    <MetadataItem key={field.key} label={field.label} className="text-left">
                      {text ? <span className="whitespace-pre-line">{text}</span> : <Muted>{t.noAnswer}</Muted>}
                    </MetadataItem>
                  );
                })}
              </MetadataList>
              <AddendaList addenda={page.addenda} />
            </>
          )}
        </CardBody>
      </Card>
    </section>
  );
}

/** APPR-02, D-128: the note in the review panel, to read next to the checks. It is not what is approved. */
export async function NoteAnswers({ page }: { page: IndividualNotePage }) {
  const { t: words, f } = await getWords();
  const t = words.visits.note;
  const { template, note, visit } = page;
  if (!template || !note) return <p className="text-secondary">{t.notWritten(visit.staff.name)}</p>;
  return (
    <>
      {!note.submittedAt && <p className="text-sm text-secondary">{t.draftNotSubmitted(visit.staff.name)}</p>}
      <MetadataList layout="stack">
        {template.fields.map((field) => {
          const text = answerText(note.answers[field.key], words.common, field.kind);
          return (
            <MetadataItem key={field.key} label={field.label}>
              {text ? <span className="whitespace-pre-line">{text}</span> : <Muted>{t.noAnswer}</Muted>}
            </MetadataItem>
          );
        })}
      </MetadataList>
      <p className="text-sm text-secondary">
        {template.name} v{template.version}
        {note.submittedAt && t.submittedAt(f.dateShort(note.submittedAt.day), f.clock(note.submittedAt.time))}
      </p>
      <p className="text-sm text-secondary">{t.notReviewed}</p>
    </>
  );
}
