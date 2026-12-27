"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Switch, useToast } from "@wizeworks/silicaui-react";
import { initialFormState, type FormState } from "@/lib/form-state";
import { guardAction } from "@tendline/ui/app-updated";
import { useWords } from "../lang";

/**
 * PLAT-07, D-132: one agency rule as a switch that saves as soon as it
 * changes, and says so in a toast. Never a Save button. The action reads the
 * form's "on" field. An error that keeps the rule as it was stays beside it.
 */
export function RuleSwitch({
  label,
  description,
  on,
  action: save,
}: {
  label: string;
  description: string;
  on: boolean;
  action: (prev: FormState, form: FormData) => Promise<FormState>;
}) {
  const { t } = useWords();
  const toast = useToast();
  const [state, action, pending] = useActionState(guardAction(save), initialFormState);
  const form = useRef<HTMLFormElement>(null);
  const value = useRef<HTMLInputElement>(null);
  // Follows the saved value: the page sends it again after each save, and a failed save leaves it as it was.
  const [checked, setChecked] = useState(on);
  useEffect(() => setChecked(on), [on, state]);
  // The toast names the rule and where it now stands, once a save works.
  const told = useRef(0);
  useEffect(() => {
    if (state.saved > told.current) {
      told.current = state.saved;
      toast.add({ title: value.current?.value === "true" ? t.settings.ruleOn(label) : t.settings.ruleOff(label), type: "success" });
    }
  }, [state.saved, label, t, toast]);
  // The switch is a span with role="switch", so the label around it does not name it: the ids do.
  const id = useId();
  return (
    <form ref={form} action={action} className="flex flex-col gap-2">
      <input ref={value} type="hidden" name="on" defaultValue={String(on)} />
      <label className="flex items-start justify-between gap-4">
        <span className="flex flex-col gap-0.5">
          <span id={`${id}-name`} className="font-semibold">{label}</span>
          <span id={`${id}-about`} className="text-sm text-secondary">{description}</span>
        </span>
        <Switch
          color="primary"
          aria-labelledby={`${id}-name`}
          aria-describedby={`${id}-about`}
          checked={checked}
          disabled={pending}
          onCheckedChange={(next) => {
            setChecked(next);
            value.current!.value = String(next);
            form.current!.requestSubmit();
          }}
        />
      </label>
      {state.error && <PageNote role="alert" color="error">{state.error}</PageNote>}
    </form>
  );
}
