import type { TeamNote } from "@tendline/contracts";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { ReadOnlyNote } from "@/components/read-only-note";
import { StateLabel, statusTone } from "@/components/state-label";
import { noteAbout } from "@/components/team-notes";
import { getWords } from "@/lib/lang";
import { readOne } from "@/lib/read";

export async function generateMetadata() {
  return { title: (await getWords()).t.note.title };
}

/** VISIT-20: one signed note to read, whoever wrote it. Writing a note stays on the writer's own visit. */
export default async function TeamNotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const { id } = await params;
  const { from } = await searchParams;
  const [n, { t, f, terms }] = await Promise.all([readOne<TeamNote>(`/me/team-notes/${encodeURIComponent(id)}`), getWords()]);
  const w = t.teamNotes;
  // Back to the list the person came from. Only paths in this app.
  const back = from?.startsWith("/") && !from.startsWith("//") ? from : "/individuals";
  return (
    <>
      <AppBar start={<BackLink href={back} label={w.back} />} title={t.note.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:max-w-4xl lg:pb-12`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xl font-semibold">{noteAbout(n)}</span>
            <span>{n.service}</span>
            <span className="text-sm text-secondary">{f.label(f.dayTime(n.start, n.today))}</span>
            <span className="text-sm text-secondary">{`${w.submitted(f.dayTime(n.signedAt, n.today))}, ${w.writtenBy(n.staff.name)}`}</span>
          </div>
          <StateLabel text={terms.visitStatus[n.status]} tone={statusTone(n.status)} />
        </div>
        <ReadOnlyNote fields={n.fields} answers={n.answers} />
      </main>
    </>
  );
}
