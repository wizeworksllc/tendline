import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { CLIENT_SERVICES, type NoteField } from "@tendline/contracts";
import { FileText } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import type { Terms } from "@tendline/i18n";
import { getWords } from "@/lib/lang";
import { getNoteTemplates } from "./data";
import { EditTemplateDialog, NewTemplateDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["note-templates"].label };
}

/** What a field asks for, in one line. */
function fieldText(f: NoteField, terms: Terms): string {
  const kind = terms.noteFieldKind[f.kind];
  if (f.options?.length) return `${kind}: ${f.options.join(", ")}`;
  return kind;
}

/** VISIT-07, PLAT-07: the forms consultants fill in after each visit, one per service. */
export default async function NoteTemplatesPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const [{ templates }, { t: words, terms, f: format }] = await Promise.all([getNoteTemplates(), getWords()]);
  const w = words.settings.noteTemplates;
  const wanted = (await searchParams).service;
  const open = templates.find((t) => t.service === wanted) ?? templates[0];
  const missing = CLIENT_SERVICES.filter((s) => !templates.some((t) => t.service === s));

  return (
    <SettingsPage
      title={words.shared.settingsNav.pages["note-templates"].label}
      description={w.lede}
      actions={missing.length ? <NewTemplateDialog services={missing} /> : undefined}
    >
      {templates.length === 0 || !open ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<FileText aria-hidden />}
              title={w.none}
              description={w.noneText}
            />
          </CardBody>
        </Card>
      ) : (
        <>
          <section aria-labelledby="templates" className="flex flex-col gap-3">
            <Heading level={2} size={5} id="templates" className="sr-only">{w.templates}</Heading>
            <Card>
              <Table size="sm" stack="xl">
                <thead>
                  <tr>
                    <th scope="col">{w.template}</th>
                    <th scope="col" className="hidden @xl:table-cell">{w.usedFor}</th>
                    <th scope="col" className="text-right">{w.fields}</th>
                    <th scope="col">{w.version}</th>
                    <th scope="col" className="hidden @2xl:table-cell">{w.saved}</th>
                  </tr>
                </thead>
                <tbody>
                  {templates.map((t) => {
                    const current = t.id === open.id;
                    return (
                      // D-64: the whole row opens the template; the open one is marked by the row, not the link.
                      <tr key={t.id} aria-current={current ? "true" : undefined} className="row-link-host">
                        <th scope="row" className="font-normal">
                          <Link href={`/settings/note-templates?service=${t.service}`} className="row-link font-semibold">
                            {t.name}
                          </Link>
                          <span className="block text-sm text-secondary @xl:hidden">{terms.serviceLong[t.service]}</span>
                        </th>
                        <td className="hidden @xl:table-cell">{terms.serviceLong[t.service]}</td>
                        <td data-label={w.fields} className="text-right tabular-nums">{t.fields.length}</td>
                        <td>
                          <Badge variant="outline" className="font-mono">v{t.version}</Badge>
                        </td>
                        <td className="hidden whitespace-nowrap @2xl:table-cell">{format.date(t.savedOn)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </Card>
          </section>

          <section aria-labelledby="template-fields" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <Heading level={2} size={5} id="template-fields">
                  {open.name} <span className="font-normal text-secondary">· v{open.version}</span>
                </Heading>
                <span className="text-secondary">
                  {w.savedLine(terms.serviceLong[open.service], format.date(open.savedOn), open.savedBy?.name ?? null)}
                </span>
              </div>
              <EditTemplateDialog key={`${open.id}`} template={open} />
            </div>
            <Card>
              <CardBody className="py-2">
                <List>
                  {open.fields.map((f) => (
                    <ListRow key={f.key} className="flex-wrap items-start justify-between gap-x-4 gap-y-1 px-0 py-3">
                      <span className="flex min-w-0 flex-1 basis-60 flex-col gap-0.5">
                        <span className="font-semibold">{f.label}</span>
                        <span className="text-secondary">{fieldText(f, terms)}</span>
                        {f.hint && <span className="text-secondary">{f.hint}</span>}
                        {f.minSentences && <span className="text-secondary">{w.atLeast(f.minSentences)}</span>}
                      </span>
                      {f.required ? <Badge variant="soft">{w.required}</Badge> : <span className="text-secondary">{w.optional}</span>}
                    </ListRow>
                  ))}
                </List>
              </CardBody>
            </Card>
          </section>
        </>
      )}
    </SettingsPage>
  );
}
