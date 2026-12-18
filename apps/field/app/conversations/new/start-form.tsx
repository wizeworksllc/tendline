"use client";

import { useActionState } from "react";
import { Alert, AlertDescription, Button, Field, FieldControl, FieldDescription, FieldLabel, Input, Label, MultiSelect } from "@wizeworks/silicaui-react";
import { STAFF_MESSAGE_MAX } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { ActionFooter } from "@/components/action-footer";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { startConversation } from "../actions";

/** MSG-01: who to write to and, for a group, its name. Open, the screen's one action, sits above the dock. */
export function StartForm({ people }: { people: { value: string; label: string }[] }) {
  const { t } = useWords();
  const w = t.chat;
  const [state, send, pending] = useActionState(guardAction(startConversation), null);
  return (
    <form action={send} className="flex flex-1 flex-col gap-4">
      <p className="max-w-prose text-sm text-secondary md:text-base">{w.startText}</p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="conversation-people" className="font-semibold">{w.to}</Label>
        <MultiSelect id="conversation-people" name="staffIds" items={people} placeholder={w.toPick} color="primary" />
      </div>
      <Field>
        <FieldLabel className="font-semibold">{w.groupName} <OptionalMark /></FieldLabel>
        <FieldControl render={<Input maxLength={STAFF_MESSAGE_MAX.groupName} />} name="name" autoComplete="off" />
        <FieldDescription>{w.groupNameHint}</FieldDescription>
      </Field>
      <ActionFooter dock>
        {state?.error && (
          <Alert color="error" variant="soft" role="alert" className="py-2">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" color="primary" size="lg" disabled={pending} className="w-full md:w-auto md:px-8">
          {w.open}
        </Button>
      </ActionFooter>
    </form>
  );
}
