"use client";

import { Button } from "@wizeworks/silicaui-react";
import { PLAN_TEMPLATE_LIMITS as L, SIGNER_ROLES, type PlanTemplateSettings, type PlanType } from "@tendline/contracts";
import { CheckboxesField, ChoiceField, FormDialog, picked, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { createPlanTemplate, savePlanTemplate } from "./actions";
import { SectionsEditor } from "./sections-editor";

type Values = Record<string, string> | null;

/** The name, Spanish name, signers and review time: the same in both dialogs. */
function Basics({ v, template }: { v: Values; template: Pick<PlanTemplateSettings, "name" | "nameEs" | "signerRoles" | "reviewMonths"> | null }) {
  const { t, terms } = useWords();
  const w = t.settings.planTemplates;
  const signers = Object.fromEntries(SIGNER_ROLES.map((r) => [r, terms.signerRole[r]]));
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label={w.templateName} name="name" defaultValue={v?.name ?? template?.name} required maxLength={L.name} />
        <TextField label={w.spanishName} name="nameEs" defaultValue={v?.nameEs ?? template?.nameEs} maxLength={L.name} hint={w.spanishNameHint} />
      </div>
      <div className="flex flex-col gap-1.5">
        <CheckboxesField legend={w.whoSigns} name="signerRoles" options={signers} checked={v ? picked(v.signerRoles) : (template?.signerRoles ?? ["bcba"])} />
        <p className="text-sm text-secondary">{w.whoSignsHint}</p>
      </div>
      <div className="max-w-xs">
        <TextField
          label={w.reviewMonths}
          name="reviewMonths"
          inputMode="numeric"
          defaultValue={v?.reviewMonths ?? (template?.reviewMonths ? String(template.reviewMonths) : "")}
          hint={w.reviewHint}
        />
      </div>
    </>
  );
}

/** CLIENT-03: change a template. Plans already started keep their sections. */
export function EditTemplateDialog({ template }: { template: PlanTemplateSettings }) {
  const { t } = useWords();
  const w = t.settings.planTemplates;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.editTemplate}</Button>}
      title={t.settings.editNamed(template.name)}
      description={w.editText}
      action={savePlanTemplate.bind(null, template.type)}
      submitLabel={w.save}
      size="lg"
    >
      {(v) => (
        <>
          <Basics v={v} template={template} />
          <SectionsEditor initial={template.sections} />
        </>
      )}
    </FormDialog>
  );
}

/** CLIENT-03: the first template for a kind of plan that has none. */
export function NewTemplateDialog({ types }: { types: PlanType[] }) {
  const { t, terms } = useWords();
  const w = t.settings.planTemplates;
  const options = Object.fromEntries(types.map((x) => [x, terms.planType[x]]));
  return (
    <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11">{w.newTemplate}</Button>} title={w.newTitle} description={w.newText} action={createPlanTemplate} submitLabel={w.addTemplate} size="lg">
      {(v) => (
        <>
          <ChoiceField label={w.planKind} name="type" options={options} defaultValue={v?.type ?? types[0]!} />
          <Basics v={v} template={null} />
          <SectionsEditor initial={[]} />
        </>
      )}
    </FormDialog>
  );
}
