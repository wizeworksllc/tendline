"use client";

import { useActionState, useId, useRef } from "react";
import { Button, Field, FieldControl, FieldDescription, FieldLabel, Label, NativeSelect, Textarea } from "@wizeworks/silicaui-react";
import { MISSED_REASONS } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { FormModalBody, FormModalFoot, useFormModal, useTypedForm } from "@tendline/ui/form-modal";
import { useKeepFields } from "@tendline/ui/keep-fields";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { Refused } from "@/components/visit-booking";
import { markMissed } from "@/app/visits/actions";

/** D-169, VISIT-01: a visit that was due and did not happen, and why. */
export function MissedForm({ visitId }: { visitId: string }) {
  const { t, terms } = useWords();
  const w = t.serviceLogs;
  const id = useId();
  const [state, send, pending] = useActionState(guardAction(markMissed.bind(null, visitId)), null);
  const form = useRef<HTMLFormElement>(null);
  useKeepFields(form);
  const { leave } = useFormModal(useTypedForm(form));
  return (
    <form ref={form} action={send} className="flex min-h-0 flex-auto flex-col">
      <FormModalBody>
        <p>{w.missedText}</p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-reason`}>{w.missedReason}</Label>
          <NativeSelect id={`${id}-reason`} name="reason" required>
            {MISSED_REASONS.map((r) => (
              <option key={r} value={r}>{terms.missedReason[r]}</option>
            ))}
          </NativeSelect>
        </div>
        <Field>
          <FieldLabel>{w.missedNote} <OptionalMark /></FieldLabel>
          <FieldControl render={<Textarea rows={2} />} name="note" maxLength={500} />
          <FieldDescription>{w.missedNoteHint}</FieldDescription>
        </Field>
        {state?.error && <Refused error={state.error} />}
      </FormModalBody>
      <FormModalFoot>
        <Button type="button" onClick={leave}>{t.cancel}</Button>
        <Button type="submit" color="primary" disabled={pending}>{pending ? w.saving : w.missedSave}</Button>
      </FormModalFoot>
    </form>
  );
}
