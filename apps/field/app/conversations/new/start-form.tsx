"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useActionState, useRef } from "react";
import { AlertDescription, Button, Field, FieldControl, FieldDescription, FieldLabel, Input, Label, MultiSelect } from "@wizeworks/silicaui-react";
import { STAFF_MESSAGE_MAX } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { FormModalBody, FormModalFoot, useFormModal, useTypedForm } from "@tendline/ui/form-modal";
import { startConversation } from "../actions";

/** MSG-01: who to write to and, for a group, its name, then Cancel and Open at its foot (D-152). */
export function StartForm({ people }: { people: { value: string; label: string }[] }) {
  const { t } = useWords();
  const w = t.chat;
  const [state, send, pending] = useActionState(guardAction(startConversation), null);
  const form = useRef<HTMLFormElement>(null);
  const { leave } = useFormModal(useTypedForm(form));
  return (
    <form ref={form} action={send} className="flex min-h-0 flex-auto flex-col">
      <FormModalBody>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="conversation-people" className="font-semibold">{w.to}</Label>
        <MultiSelect id="conversation-people" name="staffIds" items={people} placeholder={w.toPick} color="primary" />
      </div>
      <Field>
        <FieldLabel className="font-semibold">{w.groupName} <OptionalMark /></FieldLabel>
        <FieldControl render={<Input maxLength={STAFF_MESSAGE_MAX.groupName} />} name="name" autoComplete="off" />
        <FieldDescription>{w.groupNameHint}</FieldDescription>
      </Field>
      {state?.error && (
        <PageNote color="error" role="alert">
          <AlertDescription>{state.error}</AlertDescription>
        </PageNote>
      )}
      </FormModalBody>
      <FormModalFoot>
        <Button type="button" onClick={leave}>{t.cancel}</Button>
        <Button type="submit" color="primary" disabled={pending}>
          {w.open}
        </Button>
      </FormModalFoot>
    </form>
  );
}
