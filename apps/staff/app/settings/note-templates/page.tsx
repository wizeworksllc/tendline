import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, CardBody, EmptyState, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { CLIENT_SERVICES, type NoteField, type NoteTemplate } from "@tendline/contracts";
import { FileText } from "@tendline/ui/icons";
import { SettingsPage } from "@/components/settings/settings-page";
import { formatDay } from "@/lib/format";
import { words } from "@/lib/words";
import { getNoteTemplates } from "./data";
import { EditTemplateDialog, NewTemplateDialog } from "./dialogs";

export const metadata: Metadata = { title: "Note templates" };

/** What a field asks for, in one line. */
function fieldText(f: NoteField): string {
  const kind = words.noteFieldKind[f.kind];
  if (f.options?.length) return `${kind}: ${f.options.join(", ")}`;
  return kind;
}

const saved = (t: NoteTemplate) => `${formatDay(t.savedOn)}${t.savedBy ? ` by ${t.savedBy.name}` : ""}`;

/** VISIT-07, PLAT-07: the forms consultants fill in after each visit, one per service. */
export default async function NoteTemplatesPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const { templates } = await getNoteTemplates();
  const wanted = (await searchParams).service;
  const open = templates.find((t) => t.service === wanted) ?? templates[0];
  const missing = CLIENT_SERVICES.filter((s) => !templates.some((t) => t.service === s));

  return (
    <SettingsPage
      title="Note templates"
      description="The forms consultants fill in after each visit, one for each service. Changing a template makes a new version; notes already written keep theirs."
      actions={missing.length ? <NewTemplateDialog services={missing} /> : undefined}
    >
      {templates.length === 0 || !open ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<FileText aria-hidden />}
              title="No note templates yet"
              description="Add a template for each service. Consultants can't write a session note for a service without one."
            />
          </CardBody>
        </Card>
      ) : (
        <>
          <section aria-labelledby="templates" className="flex flex-col gap-3">
            <h2 id="templates" className="sr-only">Templates</h2>
            <Card>
              <Table wrapperClassName="@container">
                <thead>
                  <tr>
                    <th scope="col">Template</th>
                    <th scope="col" className="hidden @xl:table-cell">Used for</th>
                    <th scope="col" className="text-right">Fields</th>
                    <th scope="col">Version</th>
                    <th scope="col" className="hidden @2xl:table-cell">Saved</th>
                  </tr>
                </thead>
                <tbody>
                  {templates.map((t) => {
                    const current = t.id === open.id;
                    return (
                      <tr key={t.id} className={current ? "bg-base-200" : undefined}>
                        <th scope="row" className="font-normal">
                          <Link
                            href={`/settings/note-templates?service=${t.service}`}
                            aria-current={current ? "true" : undefined}
                            className={`link ${current ? "font-semibold" : "link-primary"}`}
                          >
                            {t.name}
                          </Link>
                          <span className="block text-secondary @xl:hidden">{words.serviceLong[t.service]}</span>
                        </th>
                        <td className="hidden @xl:table-cell">{words.serviceLong[t.service]}</td>
                        <td className="text-right">{t.fields.length}</td>
                        <td>
                          <Badge variant="outline" className="font-mono">v{t.version}</Badge>
                        </td>
                        <td className="hidden whitespace-nowrap @2xl:table-cell">{formatDay(t.savedOn)}</td>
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
                <h2 id="template-fields">
                  {open.name} <span className="font-normal text-secondary">· v{open.version}</span>
                </h2>
                <span className="text-secondary">
                  {words.serviceLong[open.service]}. Saved {saved(open)}.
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
                        <span className="text-secondary">{fieldText(f)}</span>
                        {f.hint && <span className="text-secondary">{f.hint}</span>}
                      </span>
                      {f.required ? <Badge variant="soft">Required</Badge> : <span className="text-secondary">Optional</span>}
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
