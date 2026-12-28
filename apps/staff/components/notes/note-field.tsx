"use client";

import { CheckboxGroup, CheckboxOption, Field, FieldControl, FieldDescription, FieldLabel, FieldStatus, Fieldset, FieldsetLegend, Textarea } from "@wizeworks/silicaui-react";
import { NOTE_ANSWER_LIMITS as L, type NoteAnswer, type NoteField, type NotePlanChoices } from "@tendline/contracts";
import { sentenceCount, tooShort } from "@tendline/domain";
import { ChoicePills } from "@tendline/ui/choice-pills";
import { useWords } from "@/components/lang";

export const noteFieldId = (key: string) => `note-${key}`;

/** VISIT-07: one field of a clinical note, by its kind. A field that may stay empty says so; a field from the plan can say that nothing on it happened. */
export function NoteFieldInput({ field: x, value, plan, missing, onChange }: { field: NoteField; value: NoteAnswer | undefined; plan: NotePlanChoices; missing: boolean; onChange: (v: NoteAnswer | undefined) => void }) {
  const { t } = useWords();
  const w = t.clinicalNotes.form;
  const id = noteFieldId(x.key);
  const label = (
    <>
      {x.label}
      {!x.required && <span className="font-normal text-secondary"> {w.optional}</span>}
    </>
  );
  const why = tooShort(x, value) && x.minSentences && typeof value === "string" ? w.moreSentences(x.minSentences - sentenceCount(value)) : w.answer;
  const error = missing && <FieldStatus status="error" attached={false} role="alert">{why}</FieldStatus>;

  if (x.kind === "short_text" || x.kind === "long_text" || x.kind === "number") {
    const long = x.kind === "long_text";
    const number = x.kind === "number";
    return (
      <Field id={id} className={number ? "max-w-xs" : undefined}>
        <FieldLabel>{label}</FieldLabel>
        <FieldControl
          render={long ? <Textarea rows={3} className="field-sizing-content min-h-20" /> : undefined}
          type={number ? "number" : undefined}
          step={number ? "any" : undefined}
          value={value === undefined ? "" : String(value)}
          maxLength={long ? L.longText : L.shortText}
          autoComplete="off"
          aria-invalid={missing || undefined}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value === "" ? undefined : number ? Number(e.target.value) : e.target.value)}
        />
        {x.hint && <FieldDescription>{x.hint}</FieldDescription>}
        {long && x.minSentences && !missing && <FieldDescription>{w.sentences(x.minSentences)}</FieldDescription>}
        {error}
      </Field>
    );
  }
  if (x.kind === "choice" || x.kind === "yes_no") {
    const { yes, no } = t.common;
    const current = typeof value === "boolean" ? (value ? yes : no) : typeof value === "string" ? value : "";
    return (
      <Fieldset id={id} className="gap-2">
        <FieldsetLegend>{label}</FieldsetLegend>
        <ChoicePills options={x.kind === "yes_no" ? [yes, no] : (x.options ?? [])} value={current} onChange={(v) => onChange(x.kind === "yes_no" ? v === yes : v)} />
        {x.hint && <p className="field-description">{x.hint}</p>}
        {error}
      </Fieldset>
    );
  }

  // multi_choice, behaviors and plan_steps: a box for each option.
  const picked = Array.isArray(value) ? value : [];
  const steps = x.kind === "plan_steps";
  const fromPlan = steps ? plan.steps : x.kind === "behaviors" ? plan.behaviors : null;
  // A saved answer the plan no longer lists stays, so a save never drops it.
  const options = fromPlan ? [...fromPlan, ...picked.filter((p) => !fromPlan.includes(p))] : (x.options ?? []);
  const boxes = "flex-row flex-wrap gap-x-5 gap-y-2";
  return (
    <Fieldset id={id} className="gap-2">
      <FieldsetLegend>{label}</FieldsetLegend>
      {options.length === 0 ? (
        <p className="field-description">{steps ? w.noSteps : w.noBehaviors}</p>
      ) : (
        <>
          <CheckboxGroup value={picked} onValueChange={(v) => onChange(v.length ? v : undefined)} color="primary" className={boxes}>
            {options.map((o) => (
              <CheckboxOption key={o} value={o}>{o}</CheckboxOption>
            ))}
          </CheckboxGroup>
          {/* An empty list is an answer: nothing on the plan's list happened. */}
          {fromPlan && (
            <CheckboxGroup value={Array.isArray(value) && value.length === 0 ? ["none"] : []} onValueChange={(v) => onChange(v.length ? [] : undefined)} color="primary" className={boxes}>
              <CheckboxOption value="none">{steps ? t.common.noneUsed : t.common.noneSeen}</CheckboxOption>
            </CheckboxGroup>
          )}
          {(x.hint || fromPlan) && <p className="field-description">{x.hint ?? (steps ? w.fromSteps : w.fromPlan)}</p>}
        </>
      )}
      {error}
    </Fieldset>
  );
}
