"use client";

import { CheckboxGroup, CheckboxOption, Field, FieldControl, FieldDescription, FieldLabel, FieldStatus, Fieldset, FieldsetLegend, RadioGroup, RadioOption, Textarea } from "@wizeworks/silicaui-react";
import { LOG_KEYS, NOTE_ANSWER_LIMITS as L, SERVICE_LOG_TEXT_MAX, type NoteAnswer, type NoteField } from "@tendline/contracts";
import { sentenceCount, tooShort } from "@tendline/domain";
import { logFieldLabel } from "@tendline/i18n";
import { useWords } from "@/components/lang";

/** VISIT-28: one field of a service log form, by its kind. A field that may stay empty says so. */
export function LogField({ field: x, value, missing, onChange }: { field: NoteField; value: NoteAnswer | undefined; missing: boolean; onChange: (v: NoteAnswer | undefined) => void }) {
  const { lang, t } = useWords();
  const w = t.serviceLogs.form;
  const label = (
    <>
      {logFieldLabel(x, lang)}
      {!x.required && <span className="font-normal text-secondary"> ({t.settings.noteTemplates.optional.toLowerCase()})</span>}
    </>
  );
  const why = tooShort(x, value) && x.minSentences && typeof value === "string" ? w.moreSentences(x.minSentences - sentenceCount(value)) : x.key === LOG_KEYS.performed ? w.performedNeeded : w.answerNeeded;
  const error = missing && <FieldStatus status="error" attached={false} role="alert">{why}</FieldStatus>;
  const id = `log-${x.key}`;

  if (x.kind === "choice" || x.kind === "yes_no") {
    const options = x.kind === "yes_no" ? [t.common.yes, t.common.no] : (x.options ?? []);
    const current = x.kind === "yes_no" ? (value === undefined ? "" : value ? t.common.yes : t.common.no) : typeof value === "string" ? value : "";
    return (
      <Fieldset id={id} className="gap-2">
        <FieldsetLegend>{label}</FieldsetLegend>
        <RadioGroup value={current} onValueChange={(v) => onChange(x.kind === "yes_no" ? v === t.common.yes : String(v))} orientation="horizontal" color="primary" className="flex-wrap gap-x-5 gap-y-2">
          {options.map((o) => (
            <RadioOption key={o} value={o}>{o}</RadioOption>
          ))}
        </RadioGroup>
        {x.hint && <p className="field-description">{x.hint}</p>}
        {error}
      </Fieldset>
    );
  }
  if (x.kind === "multi_choice") {
    const picked = Array.isArray(value) ? value : [];
    return (
      <Fieldset id={id} className="gap-2">
        <FieldsetLegend>{label}</FieldsetLegend>
        <CheckboxGroup value={picked} onValueChange={(v) => onChange(v.length ? v : undefined)} color="primary" className="flex-row flex-wrap gap-x-5 gap-y-2">
          {(x.options ?? []).map((o) => (
            <CheckboxOption key={o} value={o}>{o}</CheckboxOption>
          ))}
        </CheckboxGroup>
        {x.hint && <p className="field-description">{x.hint}</p>}
        {error}
      </Fieldset>
    );
  }
  const long = x.kind === "long_text";
  const standard = x.key === LOG_KEYS.performed || x.key === LOG_KEYS.details;
  return (
    <Field id={id} className={x.kind === "number" ? "max-w-xs" : undefined}>
      <FieldLabel>{label}</FieldLabel>
      <FieldControl
        render={long ? <Textarea rows={x.key === LOG_KEYS.performed ? 4 : 3} /> : undefined}
        type={x.kind === "number" ? "number" : undefined}
        step={x.kind === "number" ? "any" : undefined}
        value={value === undefined ? "" : String(value)}
        maxLength={standard ? SERVICE_LOG_TEXT_MAX : long ? L.longText : L.shortText}
        autoComplete="off"
        aria-invalid={missing || undefined}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value === "" ? undefined : x.kind === "number" ? Number(e.target.value) : e.target.value)}
      />
      {x.hint && <FieldDescription>{x.hint}</FieldDescription>}
      {error}
    </Field>
  );
}
