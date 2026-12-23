"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert, AlertDescription, Button, Field, FieldControl, FieldDescription, FieldLabel, Textarea } from "@wizeworks/silicaui-react";
import { QUESTION_MAX } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { useWords } from "@/components/lang";
import { FormActions } from "@/components/record-parts";
import { askQuestion } from "../actions";

/** CONTENT-10: the question, then Cancel and Send question at its foot (D-131). */
export function AskForm() {
  const { t } = useWords();
  const w = t.questions;
  const [state, send, pending] = useActionState(guardAction(askQuestion), null);
  return (
    <form action={send} className="flex flex-col gap-4">
      <Field>
        <FieldLabel className="font-semibold">{w.question}</FieldLabel>
        <FieldControl render={<Textarea rows={6} maxLength={QUESTION_MAX.question} />} name="question" required />
        <FieldDescription>{w.askText}</FieldDescription>
      </Field>
      {state?.error && (
        <Alert color="error" variant="soft" role="alert">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <FormActions>
        <Link href="/library/questions" className="btn">{t.cancel}</Link>
        <Button type="submit" color="primary" disabled={pending}>
          {pending ? w.sending : w.send}
        </Button>
      </FormActions>
    </form>
  );
}
