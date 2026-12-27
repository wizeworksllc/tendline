"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useActionState, useRef } from "react";
import { AlertDescription, Button, Field, FieldControl, FieldDescription, FieldLabel, Textarea } from "@wizeworks/silicaui-react";
import { QUESTION_MAX } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { useWords } from "@/components/lang";
import { FormModalBody, FormModalFoot, useFormModal, useTypedForm } from "@tendline/ui/form-modal";
import { askQuestion } from "../actions";

/** CONTENT-10: the question, then Cancel and Send question at its foot (D-152). */
export function AskForm() {
  const { t } = useWords();
  const w = t.questions;
  const [state, send, pending] = useActionState(guardAction(askQuestion), null);
  const form = useRef<HTMLFormElement>(null);
  const { leave } = useFormModal(useTypedForm(form));
  return (
    <form ref={form} action={send} className="flex min-h-0 flex-auto flex-col">
      <FormModalBody>
      <Field>
        <FieldLabel className="font-semibold">{w.question}</FieldLabel>
        <FieldControl render={<Textarea rows={6} maxLength={QUESTION_MAX.question} />} name="question" required />
        <FieldDescription>{w.askText}</FieldDescription>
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
          {pending ? w.sending : w.send}
        </Button>
      </FormModalFoot>
    </form>
  );
}
