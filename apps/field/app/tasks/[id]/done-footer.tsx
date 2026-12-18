"use client";

import { useActionState } from "react";
import { Alert, AlertDescription, Button, Field, FieldControl, FieldDescription, FieldLabel, Textarea } from "@wizeworks/silicaui-react";
import { TASK_MAX } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { ActionFooter } from "@/components/action-footer";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { finishTask } from "../actions";

/** TASK-02, TASK-03: the note and Mark done, the screen's one action. The note goes with the button, so both sit in one form. */
export function DoneForm({ id, next }: { id: string; next: string | null }) {
  const { t } = useWords();
  const w = t.tasks;
  const [state, send, pending] = useActionState(guardAction(finishTask.bind(null, id)), null);
  return (
    <form action={send} className="flex flex-1 flex-col">
      <Field>
        <FieldLabel className="font-semibold">
          {w.doneNote} <OptionalMark />
        </FieldLabel>
        <FieldControl render={<Textarea rows={3} maxLength={TASK_MAX.doneNote} />} name="note" />
        <FieldDescription>{w.doneNoteHint}</FieldDescription>
      </Field>
      <ActionFooter dock>
        {state?.error ? (
          <Alert color="error" variant="soft" role="alert" className="py-2">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        ) : (
          next && <p className="text-sm text-secondary">{w.nextOne(next)}</p>
        )}
        <Button type="submit" color="primary" size="lg" disabled={pending} className="w-full md:w-auto md:px-8">
          {pending ? w.marking : w.markDone}
        </Button>
      </ActionFooter>
    </form>
  );
}
