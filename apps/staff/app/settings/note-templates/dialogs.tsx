"use client";

import { Button } from "@wizeworks/silicaui-react";
import { NOTE_TEMPLATE_LIMITS, type ClientService, type NoteField } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { createNoteTemplate } from "./actions";

/** VISIT-07 (D-145): the first template for a service that has none. It starts with a narrative, which most notes need; its page then opens for the rest. */
export function NewTemplateDialog({ services }: { services: ClientService[] }) {
  const { t, terms } = useWords();
  const w = t.settings.noteTemplates;
  const options = Object.fromEntries(services.map((s) => [s, terms.serviceLong[s]]));
  const first: NoteField[] = [{ key: "narrative", label: w.narrative, kind: "long_text", required: true, hint: w.narrativeHint }];
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.newTemplate}</Button>}
      title={w.newTitle}
      description={w.newText}
      action={createNoteTemplate}
      submitLabel={w.addTemplate}
    >
      {(v) => (
        <>
          <ChoiceField label={t.settings.service} name="service" options={options} defaultValue={v?.service ?? services[0]!} />
          <TextField label={w.templateName} name="name" defaultValue={v?.name} required maxLength={NOTE_TEMPLATE_LIMITS.name} />
          <input type="hidden" name="fields" value={JSON.stringify(first)} />
        </>
      )}
    </FormDialog>
  );
}
