import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, List, ListRow } from "@wizeworks/silicaui-react";
import type { IndividualNoteDraft } from "@tendline/contracts";
import { ChevronRight, Lock } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { myClient } from "@/app/individuals/data";
import { api } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { teamNotes } from "@/lib/team-notes";
import { readerToday } from "@/lib/zone";
import { DraftForm } from "../draft-form";
import { NoteHeading } from "../note-heading";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata() {
  return { title: (await getWords()).t.notes.pickTitle };
}

/**
 * VISIT-24 (D-128): a new note about an individual with no visit, for someone
 * on their team. With more than one agency template the person picks one first.
 * Nothing is saved until something is typed.
 */
export default async function NewNotePage({ searchParams }: { searchParams: Promise<{ about?: string; template?: string }> }) {
  const { about, template } = await searchParams;
  if (!about || !UUID.test(about) || (template && !UUID.test(template))) notFound();
  const { t } = await getWords();
  const w = t.notes;
  const back = <BackLink href={`/individuals/${about}/notes`} label={w.back} />;

  if (!template) {
    const [k, notes] = await Promise.all([myClient(about), teamNotes(`/me/clients/${about}/notes`)]);
    if (!k || !notes) notFound();
    if (notes.templates.length === 1) redirect(`/notes/new?about=${about}&template=${notes.templates[0]!.id}`);
    return (
      <>
        <AppBar start={back} title={w.pickTitle} />
        <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:max-w-3xl lg:pb-12`}>
          {notes.templates.length === 0 ? (
            <NotOnTeam title={w.notOnTeamTitle} text={w.notOnTeam} />
          ) : (
            <>
              <p className="max-w-prose text-secondary">{w.pickText(clientName(k.client))}</p>
              <Card className="overflow-hidden">
                <List aria-label={w.pickTitle}>
                  {notes.templates.map((x) => (
                    <ListRow key={x.id} className="row-link-host min-h-14 items-center gap-3 px-4 py-3 md:px-5">
                      <Link href={`/notes/new?about=${about}&template=${x.id}`} className="row-link flex-1 font-semibold text-base-content no-underline">{x.name}</Link>
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                    </ListRow>
                  ))}
                </List>
              </Card>
            </>
          )}
        </main>
      </>
    );
  }

  const res = await api(`/me/clients/${about}/notes/new?template=${template}`);
  if (res.status === 404 || res.status === 400) notFound();
  if (res.status === 403) {
    return (
      <>
        <AppBar start={back} title={w.pickTitle} />
        <main className={`${PAGE} flex flex-col gap-4 pb-28 lg:max-w-3xl lg:pb-12`}>
          <NotOnTeam title={w.notOnTeamTitle} text={w.notOnTeam} />
        </main>
      </>
    );
  }
  if (!res.ok) throw new Error(`GET /me/clients/:id/notes/new failed with ${res.status}`);
  const [draft, today] = await Promise.all([res.json() as Promise<IndividualNoteDraft>, readerToday()]);
  return (
    <>
      <AppBar start={back} title={w.pickTitle} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:max-w-4xl lg:pb-12`}>
        <NoteHeading draft={draft} />
        <DraftForm initial={draft} today={today} />
      </main>
    </>
  );
}

function NotOnTeam({ title, text }: { title: string; text: string }) {
  return (
    <Alert color="info" variant="soft">
      <Lock aria-hidden />
      <AlertContent>
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{text}</AlertDescription>
      </AlertContent>
    </Alert>
  );
}
