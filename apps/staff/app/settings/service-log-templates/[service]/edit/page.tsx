import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LOG_FIELD_KINDS, LOG_KEYS } from "@tendline/contracts";
import { logFieldLabel } from "@tendline/i18n";
import { PageCrumbs } from "@/components/record-parts";
import { getWords } from "@/lib/lang";
import { TemplateEditor } from "../../../note-templates/template-editor";
import { saveServiceLogTemplate } from "../../actions";
import { getServiceLogTemplates } from "../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.serviceLogs.editTemplate };
}

/** VISIT-28 (D-146): change one service's service log form, on the same page as a note template's. The address holds the service code only. */
export default async function EditServiceLogTemplatePage({ params }: { params: Promise<{ service: string }> }) {
  const [{ service }, { templates }, { t, terms, lang }] = await Promise.all([params, getServiceLogTemplates(), getWords()]);
  const template = templates.find((x) => x.service === service);
  if (!template) notFound();
  const w = t.serviceLogs.templates;
  const named = terms.serviceLong[template.service];
  const done = `/settings/service-log-templates?service=${template.service}`;
  return (
    <TemplateEditor
      name={null}
      // The locked field reads in the reader's language; the API keeps its one name.
      fields={template.fields.map((f) => (f.key === LOG_KEYS.performed ? { ...f, label: logFieldLabel(f, lang) } : f))}
      kinds={LOG_FIELD_KINDS}
      locked={LOG_KEYS.performed}
      words={{ title: w.editTitle(named), description: w.editText(template.version + 1), requiredBefore: w.requiredBefore, minSentencesHint: w.minSentencesHint, always: w.always, alwaysText: w.alwaysText }}
      save={saveServiceLogTemplate.bind(null, template.service)}
      done={done}
      crumbs={<PageCrumbs items={[{ label: t.shared.settingsNav.title, href: "/settings" }, { label: t.shared.settingsNav.pages["service-log-templates"].label, href: done }, { label: named }]} />}
    />
  );
}
