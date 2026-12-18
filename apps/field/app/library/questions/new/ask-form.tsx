"use client";

import { useActionState } from "react";
import { Alert, AlertDescription, Button, Field, FieldControl, FieldDescription, FieldLabel, Textarea } from "@wizeworks/silicaui-react";
import { QUESTION_MAX } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { ActionFooter } from "@/components/action-footer";
import { useWords } from "@/components/lang";
import { askQuestion } from "../actions";

/** CONTENT-10: the question and Send, the screen's one action, above the dock. */
export function AskForm() {
  const w = useWords().t.questions;
  const [state, send, pending] = useActionState(guardAction(askQuestion), null);
  return (
    <form action={send} className="flex flex-1 flex-col gap-4">
      <Field>
        <FieldLabel className="font-semibold">{w.question}</FieldLabel>
        <FieldControl render={<Textarea rows={6} maxLength={QUESTION_MAX.question} />} name="question" required />
        <FieldDescription>{w.askText}</FieldDescription>
      </Field>
      <ActionFooter dock>
        {state?.error && (
          <Alert color="error" variant="soft" role="alert" className="py-2">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" color="primary" size="lg" disabled={pending} className="w-full md:w-auto md:px-8">
          {pending ? w.sending : w.send}
        </Button>
      </ActionFooter>
    </form>
  );
}
