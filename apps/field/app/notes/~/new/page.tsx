import { PageNote } from "@tendline/ui/page-note";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState, List, ListRow } from "@wizeworks/silicaui-react";
import type { IndividualNoteDraft } from "@tendline/contracts";
import { ChevronRight, Lock, Users } from "@tendline/ui/icons";
import { myClient, myClients } from "@/app/individuals/data";
import { FormColumn, FormPage, type Crumb } from "@/components/record-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { api } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { teamNotes } from "@/lib/team-notes";
import { readerToday } from "@/lib/zone";
import { DraftForm } from "../../draft-form";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata() {
  return { title: (await getWords()).t.notes.pickTitle };
}

/**
 * VISIT-24 (D-128): a new note about an individual with no visit, for someone
 * on their team. With more than one agency template the person picks one first.
 * Nothing is saved until something is typed. D-131: a form page, the note in
 * one column.
 */
export default async function NewNotePage({ searchParams }: { searchParams: Promise<{ about?: string; template?: string }> }) {
  const { about, template } = await searchParams;
  if ((about && !UUID.test(about)) || (template && !UUID.test(template))) notFound();
  const { t } = await getWords();
  const w = t.notes;
  if (!about) {
    const mine = await myClients();
    return (
      <FormPage crumbs={[{ label: w.title, href: "/notes" }, { label: w.pickTitle }]} title={w.pickTitle} lede={w.whoText}>
        <Card className="overflow-hidden">
          {mine.items.length ? (
            <List aria-label={w.whoText}>
              {mine.items.map((x) => (
                <ListRow key={x.id} className="row-link-host min-h-14 items-center gap-3 px-4 py-3 md:px-5">
                  <PersonAvatar name={clientName(x)} size="sm" label={false} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <Link href={`/notes/new?about=${x.id}`} className="row-link font-semibold text-base-content no-underline">{clientName(x)}</Link>
                    {(x.facility ?? x.city) && <span className="text-sm text-secondary">{x.facility ?? x.city}</span>}
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                </ListRow>
              ))}
            </List>
          ) : (
            <CardBody>
              <EmptyState icon={<Users aria-hidden />} title={w.noOne} description={w.noOneText} />
            </CardBody>
          )}
        </Card>
      </FormPage>
    );
  }
  const back = { href: `/individuals/${about}/notes`, label: w.back };
  // The breadcrumb: the list, the individual's notes, this note.
  const crumbs = (name: string | null): Crumb[] => [{ label: t.clients.title, href: "/individuals" }, ...(name ? [{ label: name, href: back.href }] : []), { label: w.pickTitle }];

  if (!template) {
    const [k, notes] = await Promise.all([myClient(about), teamNotes(`/me/clients/${about}/notes`)]);
    if (!k || !notes) notFound();
    if (notes.templates.length === 1) redirect(`/notes/new?about=${about}&template=${notes.templates[0]!.id}`);
    const name = clientName(k.client);
    return (
      <FormPage crumbs={crumbs(name)} back={back} title={w.pickTitle} lede={notes.templates.length ? w.pickText(name) : undefined}>
        <FormColumn>
          {notes.templates.length === 0 ? (
            <NotOnTeam title={w.notOnTeamTitle} text={w.notOnTeam} />
          ) : (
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
          )}
        </FormColumn>
      </FormPage>
    );
  }

  const res = await api(`/me/clients/${about}/notes/new?template=${template}`);
  if (res.status === 404 || res.status === 400) notFound();
  if (res.status === 403) {
    return (
      <FormPage crumbs={crumbs(null)} back={back} title={w.pickTitle}>
        <FormColumn>
          <NotOnTeam title={w.notOnTeamTitle} text={w.notOnTeam} />
        </FormColumn>
      </FormPage>
    );
  }
  if (!res.ok) throw new Error(`GET /me/clients/:id/notes/new failed with ${res.status}`);
  const [draft, today] = await Promise.all([res.json() as Promise<IndividualNoteDraft>, readerToday()]);
  const name = clientName(draft.client);
  return (
    <FormPage crumbs={crumbs(name)} back={back} title={w.pickTitle} lede={`${w.about(name)} · ${draft.template.name}`}>
      <FormColumn>
        <DraftForm initial={draft} today={today} />
      </FormColumn>
    </FormPage>
  );
}

function NotOnTeam({ title, text }: { title: string; text: string }) {
  return (
    <PageNote color="info" icon={<Lock aria-hidden />}>
      <AlertContent>
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{text}</AlertDescription>
      </AlertContent>
    </PageNote>
  );
}
