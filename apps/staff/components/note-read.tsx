import Link from "next/link";
import { Card, CardBody, Heading, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import type { TeamNote } from "@tendline/contracts";
import { ChevronLeft } from "@tendline/ui/icons";
import { AddendaList } from "@/components/addenda-list";
import { Muted } from "@/components/definitions";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { answerText } from "@/app/visits/individual-note";
import { TONE } from "@/app/individuals/[id]/visits-table";

/**
 * VISIT-20, VISIT-25: one submitted note, read only, with its addenda. A
 * visit's note links to the visit. Shown from an individual's Notes tab and
 * from a facility's notes; `about` names the individual on a facility's.
 */
export async function NoteRead({ n, back, about = false }: { n: TeamNote; back: { href: string; label: string }; about?: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.clients.notes;
  const who = n.client ? `${n.client.firstName} ${n.client.lastName}` : n.initials;
  return (
    <section aria-labelledby="note" className="flex flex-col gap-3">
      <Link href={back.href} className="link link-hover inline-flex min-h-7 items-center gap-1 self-start text-sm font-semibold text-primary">
        <ChevronLeft aria-hidden className="size-4" />
        {back.label}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Heading level={2} size={5} id="note">{about ? `${who} · ${n.service}` : n.service}</Heading>
          <span className="text-sm text-secondary">{w.submitted(f.dateShort(n.submittedAt.day), f.clock(n.submittedAt.time), n.staff.name)}</span>
          {n.visitId && (
            <Link href={`/visits/${n.visitId}`} className="link link-hover self-start text-sm">
              {`${w.visitOn(f.dateShort(n.start.day))}: ${w.openVisit}`}
            </Link>
          )}
        </div>
        {n.status ? <StateLabel text={terms.visitStatus[n.status]} tone={TONE[n.status]} /> : <StateLabel text={w.noVisit} tone="muted" />}
      </div>
      <Card>
        <CardBody className="gap-4">
          <MetadataList className="grid-cols-[minmax(0,8rem)_minmax(0,1fr)] sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
            {n.fields.map((field) => {
              const text = answerText(n.answers[field.key], t.common, field.kind);
              return (
                <MetadataItem key={field.key} label={field.label} className="text-left">
                  {text ? <span className="whitespace-pre-line">{text}</span> : <Muted>{t.visits.note.noAnswer}</Muted>}
                </MetadataItem>
              );
            })}
          </MetadataList>
          <AddendaList addenda={n.addenda} />
        </CardBody>
      </Card>
    </section>
  );
}
