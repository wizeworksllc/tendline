"use client";

import { Button } from "@wizeworks/silicaui-react";
import { NOTE_TEMPLATE_LIMITS, type ClientService, type NoteTemplate } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { words } from "@/lib/words";
import { createNoteTemplate, saveNoteTemplate } from "./actions";
import { FieldsEditor } from "./fields-editor";

/** VISIT-07: change a template. Saving adds a version; notes written before keep theirs. */
export function EditTemplateDialog({ template }: { template: NoteTemplate }) {
  return (
    <FormDialog
      trigger={<Button>Edit template</Button>}
      title={`Edit ${template.name}`}
      description={`Saving makes version ${template.version + 1}. Notes already written keep version ${template.version}.`}
      action={saveNoteTemplate.bind(null, template.service)}
      submitLabel={`Save version ${template.version + 1}`}
      size="lg"
    >
      {(v) => (
        <>
          <TextField label="Template name" name="name" defaultValue={v?.name ?? template.name} required maxLength={NOTE_TEMPLATE_LIMITS.name} />
          <FieldsEditor initial={template.fields} />
        </>
      )}
    </FormDialog>
  );
}

/** VISIT-07: the first template for a service that has none. It starts with a narrative, which most notes need. */
export function NewTemplateDialog({ services }: { services: ClientService[] }) {
  const options = Object.fromEntries(services.map((s) => [s, words.serviceLong[s]]));
  return (
    <FormDialog
      trigger={<Button>New template</Button>}
      title="New note template"
      description="Consultants fill it in after each visit for this service."
      action={createNoteTemplate}
      submitLabel="Add template"
      size="lg"
    >
      {(v) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <ChoiceField label="Service" name="service" options={options} defaultValue={v?.service ?? services[0]!} />
            <TextField label="Template name" name="name" defaultValue={v?.name} required maxLength={NOTE_TEMPLATE_LIMITS.name} />
          </div>
          <FieldsEditor initial={[{ key: "narrative", label: "Narrative", kind: "long_text", required: true, hint: "What happened in the session" }]} />
        </>
      )}
    </FormDialog>
  );
}
