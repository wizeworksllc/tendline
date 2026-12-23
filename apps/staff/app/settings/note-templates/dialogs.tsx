"use client";

import { Button } from "@wizeworks/silicaui-react";
import { NOTE_TEMPLATE_LIMITS, type ClientService, type NoteTemplate } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { createNoteTemplate, saveNoteTemplate } from "./actions";
import { FieldsEditor } from "./fields-editor";

/** VISIT-07: change a template. Saving adds a version; notes written before keep theirs. */
export function EditTemplateDialog({ template }: { template: NoteTemplate }) {
  const { t } = useWords();
  const w = t.settings.noteTemplates;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.editTemplate}</Button>}
      title={t.settings.editNamed(template.name)}
      description={w.editText(template.version + 1, template.version)}
      action={saveNoteTemplate.bind(null, template.service)}
      submitLabel={w.saveVersion}
      size="lg"
    >
      {(v) => (
        <>
          <TextField label={w.templateName} name="name" defaultValue={v?.name ?? template.name} required maxLength={NOTE_TEMPLATE_LIMITS.name} />
          <FieldsEditor initial={template.fields} />
        </>
      )}
    </FormDialog>
  );
}

/** VISIT-07: the first template for a service that has none. It starts with a narrative, which most notes need. */
export function NewTemplateDialog({ services }: { services: ClientService[] }) {
  const { t, terms } = useWords();
  const w = t.settings.noteTemplates;
  const options = Object.fromEntries(services.map((s) => [s, terms.serviceLong[s]]));
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.newTemplate}</Button>}
      title={w.newTitle}
      description={w.newText}
      action={createNoteTemplate}
      submitLabel={w.addTemplate}
      size="lg"
    >
      {(v) => (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ChoiceField label={t.settings.service} name="service" options={options} defaultValue={v?.service ?? services[0]!} />
            <TextField label={w.templateName} name="name" defaultValue={v?.name} required maxLength={NOTE_TEMPLATE_LIMITS.name} />
          </div>
          <FieldsEditor initial={[{ key: "narrative", label: w.narrative, kind: "long_text", required: true, hint: w.narrativeHint }]} />
        </>
      )}
    </FormDialog>
  );
}
