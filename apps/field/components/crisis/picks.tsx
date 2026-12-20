"use client";

import { useState } from "react";
import { Field, FieldControl, FieldLabel, Fieldset, FieldsetLegend, Filter, FilterItem, Input } from "@wizeworks/silicaui-react";
import { CRISIS_CONCERNS } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { OTHER, type CrisisDraft } from "@/lib/crisis-call";

// A long name goes on two lines in its chip, never out of the card.
const CHIP = "h-auto min-h-12 max-w-full px-4 py-2 text-left leading-snug whitespace-normal";

/** One choice as chips. */
export function OnePick<T extends string>({ label, value, choices, onPick }: { label: string; value: T | null; choices: readonly { value: T; text: string }[]; onPick: (v: T) => void }) {
  return (
    <Filter aria-label={label} color="primary" value={value ?? ""} showReset={false} onValueChange={(v) => v && onPick(v as T)} className="flex-wrap">
      {choices.map((c) => (
        <FilterItem key={c.value} value={c.value} className={CHIP}>{c.text}</FilterItem>
      ))}
    </Filter>
  );
}

/** The same chips, any number of them. */
export function ManyPick<T extends string>({ label, value, choices, onPick }: { label: string; value: readonly T[]; choices: readonly { value: T; text: string }[]; onPick: (v: T[]) => void }) {
  return (
    <Filter role="group" aria-label={label} color="primary" value="" showReset={false} className="flex-wrap">
      {choices.map((c) => {
        const on = value.includes(c.value);
        return (
          <FilterItem
            key={c.value}
            value={c.value}
            role="checkbox"
            aria-checked={on}
            data-selected={on ? "" : undefined}
            className={CHIP}
            onClick={(e) => {
              // The chip's own click would pick just one.
              e.preventDefault();
              onPick(on ? value.filter((x) => x !== c.value) : [...value, c.value]);
            }}
          >
            {c.text}
          </FilterItem>
        );
      })}
    </Filter>
  );
}

/** Someone the caller may be: the words the log keeps, and the short role the band shows. */
export interface Caller {
  id: string;
  label: string;
  role: string;
}

export interface CallProps {
  call: CrisisDraft;
  set: (patch: Partial<CrisisDraft>) => void;
}

/** CRISIS-02: who is calling, one tap for a known contact, or typed. */
export function CallerPick({ call, set, callers }: CallProps & { callers: Caller[] }) {
  const w = useWords().t.crisis;
  // The box opens ready to type when "Someone else" was just tapped, and not when the screen opens with it.
  const [tapped, setTapped] = useState(false);
  return (
    <Fieldset data-ask="caller" className="gap-2">
      <FieldsetLegend className="mb-2">{w.whoCalling}</FieldsetLegend>
      <OnePick
        label={w.whoCalling}
        value={call.callerPick}
        choices={[...callers.map((c) => ({ value: c.id, text: c.label })), { value: OTHER, text: w.someoneElse }]}
        onPick={(v) => {
          setTapped(v === OTHER);
          set({ callerPick: v, caller: v === OTHER ? (call.callerPick === OTHER ? call.caller : "") : callers.find((c) => c.id === v)!.label });
        }}
      />
      {call.callerPick === OTHER && (
        <Field>
          <FieldLabel className="sr-only">{w.someoneElseLabel}</FieldLabel>
          <FieldControl
            render={<Input size="lg" maxLength={120} autoComplete="off" autoFocus={tapped} placeholder={w.someoneElseLabel} />}
            value={call.caller}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ caller: e.target.value })}
          />
        </Field>
      )}
    </Fieldset>
  );
}

/** CRISIS-02: what is happening, one or more kinds, so reports can count calls by kind. */
export function ConcernPick({ call, set }: CallProps) {
  const { t, terms } = useWords();
  const w = t.crisis;
  return (
    <Fieldset data-ask="concerns" className="gap-2">
      <FieldsetLegend className="mb-2 flex-wrap gap-y-0">
        {w.whatsHappening} <span className="font-normal text-secondary">{w.pickAll}</span>
      </FieldsetLegend>
      <ManyPick label={w.whatsHappening} value={call.concerns} choices={CRISIS_CONCERNS.map((k) => ({ value: k, text: terms.crisisConcern[k] }))} onPick={(concerns) => set({ concerns })} />
    </Fieldset>
  );
}
