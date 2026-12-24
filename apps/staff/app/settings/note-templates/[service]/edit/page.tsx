import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { getNoteTemplates } from "../../data";
import { TemplateEditor } from "../../template-editor";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.settings.noteTemplates.editTemplate };
}

/** VISIT-07 (D-145): change one service's note template, on a page of its own. The address holds the service code only. */
export default async function EditNoteTemplatePage({ params }: { params: Promise<{ service: string }> }) {
  const [{ service }, { templates }, { t }] = await Promise.all([params, getNoteTemplates(), getWords()]);
  const template = templates.find((x) => x.service === service);
  if (!template) notFound();
  const label = t.shared.settingsNav.pages["note-templates"].label;
  return (
    <TemplateEditor
      template={template}
      crumbs={<PageCrumbs items={[{ label: t.shared.settingsNav.title, href: "/settings" }, { label, href: `/settings/note-templates?service=${service}` }, { label: template.name }]} />}
    />
  );
}
