"use client";

import { CheckboxGroup, CheckboxOption, Field, FieldControl, FieldDescription, FieldLabel, Fieldset, FieldsetLegend, Textarea } from "@wizeworks/silicaui-react";
import { LOG_KEYS, NOTE_ANSWER_LIMITS as L, SERVICE_LOG_TEXT_MAX, type NoteAnswer, type NoteField } from "@tendline/contracts";
import { logFieldLabel, visitFormWords, type Lang } from "@tendline/i18n";
import { ChoicePills } from "../choice-pills/choice-pills";

/** VISIT-28: one field of a service log form, by its kind. Every one may stay empty while a visit is booked or edited; submitting the log asks for the needed ones. */
export function LogField({ lang, field: x, value, onChange }: { lang: Lang; field: NoteField; value: NoteAnswer | undefined; onChange: (v: NoteAnswer | undefined) => void }) {
  const w = visitFormWords(lang);
  const label = logFieldLabel(x, lang);
  const id = `log-${x.key}`;

  if (x.kind === "choice" || x.kind === "yes_no") {
    const options = x.kind === "yes_no" ? [w.yes, w.no] : (x.options ?? []);
    const current = x.kind === "yes_no" ? (value === undefined ? "" : value ? w.yes : w.no) : typeof value === "string" ? value : "";
    return (
      <Fieldset id={id} className="gap-2">
        <FieldsetLegend>{label}</FieldsetLegend>
        <ChoicePills options={options} value={current} onChange={(v) => onChange(x.kind === "yes_no" ? v === w.yes : v)} />
        {x.hint && <p className="field-description">{x.hint}</p>}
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
      </Fieldset>
    );
  }
  const long = x.kind === "long_text";
  const standard = x.key === LOG_KEYS.performed || x.key === LOG_KEYS.details;
  return (
    <Field id={id} className={x.kind === "number" ? "max-w-xs" : ""}>
      <FieldLabel>{label}</FieldLabel>
      <FieldControl
        render={long ? <Textarea rows={2} className="field-sizing-content min-h-16" /> : undefined}
        type={x.kind === "number" ? "number" : undefined}
        step={x.kind === "number" ? "any" : undefined}
        value={value === undefined ? "" : String(value)}
        maxLength={standard ? SERVICE_LOG_TEXT_MAX : long ? L.longText : L.shortText}
        autoComplete="off"
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value === "" ? undefined : x.kind === "number" ? Number(e.target.value) : e.target.value)}
      />
      {x.hint && <FieldDescription>{x.hint}</FieldDescription>}
    </Field>
  );
}
