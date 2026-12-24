import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Button, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { VISIT_OPEN_STATUSES, type IndividualNotePage } from "@tendline/contracts";
import { ClipboardList } from "@tendline/ui/icons";
import { PAGE } from "@/components/app-bar";
import { RecordColumns } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { RecordedCard } from "@/components/visit/recorded-card";
import { LastVisitCard } from "@/components/visit/side-cards";
import { VisitBar } from "@/components/visit/visit-bar";
import { api, getAiAvailable, getBranding } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { myVisit } from "@/lib/visit";
import { readerToday } from "@/lib/zone";
import { openLogHref, serviceLogsHref } from "@/lib/service-logs";
import { NoteForm } from "./note-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.note.title };
}

/**
 * VISIT-07, VISIT-09, VISIT-25, D-128: the visit's individual note, on its own
 * page. It saves as a draft and is submitted on its own; nobody reviews it and
 * it never goes on the bill. Its writer adds addenda once it is submitted. The
 * visit's service log is at `/visits/[id]/service-log`.
 */
export default async function VisitNotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const mine = await myVisit(id);
  const v = mine.visit;
  if (v.status === "scheduled") redirect(`/visits/${id}`);
  // While the visit runs, the note is a tab of the visit.
  if (v.status === "in_progress" && !v.checkOut) redirect(`/visits/${id}?tab=note`);
  const res = await api(`/visits/${id}/note`);
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /visits/:id/note failed with ${res.status}`);
  const page = (await res.json()) as IndividualNotePage;
  // A service with no note template has no note to write.
  if (!page.template) redirect(serviceLogsHref("all", { open: id }));
  const [today, ai, branding, words] = await Promise.all([readerToday(), page.lock ? false : getAiAvailable(), getBranding(), getWords()]);
  const { t, f } = words;
  const w = t.notes;
  const n = page.note;
  const state = n?.submittedAt ? <StateLabel text={w.done} tone="ok" /> : <StateLabel text={w.draft} tone="warning" />;
  return (
    <>
      <VisitBar mine={mine} state={state} crisisLine={branding!.crisisLineNumber} words={words} />
      {/* D-131: the record's columns. The note comes first, so Submit note ends it before anything else on a phone. */}
      <main className={`${PAGE} pb-12`}>
        <RecordColumns
          main={<NoteForm key={id} initial={page} today={today} ai={ai} />}
          side={
            <>
              {/* D-140: the behaviors and goals recorded in the visit are clinical, so they are here and not on the service log. */}
              {v.checkIn && (
                <RecordedCard
                  visitId={id}
                  client={clientName(v.client)}
                  goals={mine.goals}
                  behaviors={mine.behaviors}
                  last={mine.lastTime}
                  open={!page.lock || (VISIT_OPEN_STATUSES as readonly string[]).includes(v.status)}
                />
              )}
              <Card>
                <CardBody className="gap-3">
                  <Heading level={2} size={5}>
                    {w.aboutTitle}
                  </Heading>
                  <dl className="flex flex-col gap-2">
                    <div>
                      <dt className="text-sm text-secondary">{w.service}</dt>
                      <dd className="font-semibold">{page.template.name}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-secondary">{w.when}</dt>
                      <dd className="font-semibold">{f.label(f.longDay(v.scheduledStart.day))}</dd>
                    </div>
                  </dl>
                  <p className="text-sm text-secondary">{w.aboutText}</p>
                  <div>
                    <Button render={<Link href={openLogHref(id)} scroll={false} />}>
                      <ClipboardList aria-hidden />
                      {w.openLog}
                    </Button>
                  </div>
                </CardBody>
              </Card>
              <LastVisitCard note={mine.lastNote} clientId={v.client.id} from={`/visits/${id}/note`} words={words} />
            </>
          }
        />
      </main>
    </>
  );
}
