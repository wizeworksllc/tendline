"use client";

import { useState } from "react";
import { CheckboxGroup, CheckboxOption, Field, FieldControl, FieldDescription, FieldLabel, FieldStatus, Fieldset, FieldsetLegend, Filter, FilterItem, Textarea } from "@wizeworks/silicaui-react";
import { NOTE_ANSWER_LIMITS, type NoteAnswer, type NoteField } from "@tendline/contracts";
import { sentenceCount, tooShort } from "@tendline/domain";
import { ChoicePills } from "@tendline/ui/choice-pills";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";

interface ControlProps {
  field: NoteField;
  value: NoteAnswer | undefined;
  behaviors: readonly string[];
  /** The steps of the client's plan, for a plan_steps field. */
  steps: readonly string[];
  disabled: boolean;
  missing: boolean;
  /** Said in place of the usual line when the field is empty. */
  missingText?: string | undefined;
  /** The most letters, when it is not the note's own limit. */
  max?: number | undefined;
  /** A service log's one-of-a-few choices: boxes side by side, two-line text boxes and plain labels (D-148). */
  pills?: boolean;
  onChange: (v: NoteAnswer | undefined) => void;
}

/** The label, with "(optional)" on fields that may stay empty. */
const labelOf = (f: NoteField) => (f.required ? f.label : <>{f.label} <OptionalMark /></>);

/** One field of a note or a service log, by its kind. */
export function NoteControl({ field: f, value, behaviors, steps, disabled, missing, missingText: say, max, pills = false, onChange }: ControlProps) {
  const { t } = useWords();
  const missingText = tooShort(f, value) && f.minSentences && typeof value === "string" ? t.note.moreSentences(f.minSentences - sentenceCount(value)) : (say ?? t.note.answerThis);
  const id = `field-${f.key}`;
  const L = NOTE_ANSWER_LIMITS;

  if (f.kind === "short_text" || f.kind === "long_text" || f.kind === "number") {
    const long = f.kind === "long_text";
    return (
      <Field id={id} disabled={disabled} className="scroll-mt-20">
        <FieldLabel className={pills ? undefined : "font-semibold"}>{labelOf(f)}</FieldLabel>
        {f.kind === "number" ? (
          <NumberControl value={typeof value === "number" ? value : undefined} invalid={missing} onChange={onChange} />
        ) : (
          <FieldControl
            render={long ? <Textarea rows={pills ? 2 : 4} className="field-sizing-content" /> : undefined}
            value={typeof value === "string" ? value : ""}
            maxLength={max ?? (long ? L.longText : L.shortText)}
            autoComplete="off"
            aria-invalid={missing || undefined}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value || undefined)}
          />
        )}
        {f.hint && <FieldDescription>{f.hint}</FieldDescription>}
        {long && f.minSentences && !missing && <FieldDescription>{t.note.sentences(f.minSentences)}</FieldDescription>}
        {missing && <FieldStatus status="error" attached={false}>{missingText}</FieldStatus>}
      </Field>
    );
  }

  if (f.kind === "choice" || f.kind === "yes_no") {
    const options = f.kind === "yes_no" ? [t.note.yes, t.note.no] : (f.options ?? []);
    const current = f.kind === "yes_no" ? (value === true ? t.note.yes : value === false ? t.note.no : undefined) : typeof value === "string" ? value : undefined;
    return (
      <Fieldset id={id} className="scroll-mt-20 gap-2">
        <FieldsetLegend>{labelOf(f)}</FieldsetLegend>
        {pills ? (
          <ChoicePills options={options} value={current} onChange={(v) => onChange(f.kind === "yes_no" ? v === t.note.yes : v)} />
        ) : (
        <Filter
          color="primary"
          value={current}
          disabled={disabled}
          resetLabel={t.note.clear(f.label)}
          onValueChange={(v) => onChange(v === undefined ? undefined : f.kind === "yes_no" ? v === t.note.yes : v)}
          className="flex-wrap"
        >
          {options.map((o) => (
            <FilterItem key={o} value={o} className="min-h-11 px-4">
              {o}
            </FilterItem>
          ))}
        </Filter>
        )}
        {f.hint && <p className="text-sm text-secondary">{f.hint}</p>}
        {missing && <FieldStatus status="error" attached={false}>{missingText}</FieldStatus>}
      </Fieldset>
    );
  }

  // multi_choice, behaviors and plan_steps: a box for each option.
  const picked = Array.isArray(value) ? value : [];
  const fromPlan = f.kind === "behaviors" ? behaviors : f.kind === "plan_steps" ? steps : null;
  // Keep a saved answer the plan no longer lists, so signing never drops it silently.
  const options = fromPlan ? [...fromPlan, ...picked.filter((p) => !fromPlan.includes(p))] : (f.options ?? []);
  return (
    <Fieldset id={id} className="scroll-mt-20 gap-2">
      <FieldsetLegend>{labelOf(f)}</FieldsetLegend>
      {options.length === 0 ? (
        <p className="text-sm text-secondary">{f.kind === "plan_steps" ? t.note.noSteps : t.note.noBehaviors}</p>
      ) : (
        <>
          <CheckboxGroup value={picked} onValueChange={(v) => onChange(v.length ? v : undefined)} disabled={disabled} color="primary" className="gap-0 @lg:grid @lg:grid-cols-2 @lg:gap-x-5">
            {options.map((o) => (
              <CheckboxOption key={o} value={o} className="min-h-11">
                {o}
              </CheckboxOption>
            ))}
          </CheckboxGroup>
          {/* A plan list must be answerable when nothing on it happened: an empty list is that answer. */}
          {fromPlan && (
            <CheckboxGroup
              value={Array.isArray(value) && value.length === 0 ? ["none"] : []}
              onValueChange={(v) => onChange(v.length ? [] : undefined)}
              disabled={disabled}
              color="primary"
              className="gap-0 border-t border-base-300 pt-1"
            >
              <CheckboxOption value="none" className="min-h-11">
                {f.kind === "plan_steps" ? t.note.noneUsed : t.note.noneSeen}
              </CheckboxOption>
            </CheckboxGroup>
          )}
        </>
      )}
      {/* With nothing in the plan to pick, the line above says so; a hint about the targets would describe a list that isn't there. */}
      {options.length > 0 && (f.hint || fromPlan) && (
        <p className="text-sm text-secondary">{f.hint ?? (f.kind === "plan_steps" ? t.note.fromSteps : t.note.fromPlan)}</p>
      )}
      {missing && <FieldStatus status="error" attached={false}>{missingText}</FieldStatus>}
    </Fieldset>
  );
}

/** A number typed as text, so a half-typed "1." is kept until it is a number. */
function NumberControl({ value, invalid, onChange }: { value: number | undefined; invalid: boolean; onChange: (v: number | undefined) => void }) {
  const [text, setText] = useState(value === undefined ? "" : String(value));
  return (
    <FieldControl
      type="text"
      inputMode="decimal"
      value={text}
      autoComplete="off"
      className="font-mono"
      aria-invalid={invalid || undefined}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
        const t = e.target.value;
        setText(t);
        const n = Number(t);
        if (t.trim() === "") onChange(undefined);
        else if (Number.isFinite(n)) onChange(n);
      }}
    />
  );
}
