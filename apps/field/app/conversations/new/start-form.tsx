"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert, AlertDescription, Button, Field, FieldControl, FieldDescription, FieldLabel, Input, Label, MultiSelect } from "@wizeworks/silicaui-react";
import { STAFF_MESSAGE_MAX } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { FormActions } from "@/components/record-parts";
import { startConversation } from "../actions";

/** MSG-01: who to write to and, for a group, its name, then Cancel and Open at its foot (D-131). */
export function StartForm({ people }: { people: { value: string; label: string }[] }) {
  const { t } = useWords();
  const w = t.chat;
  const [state, send, pending] = useActionState(guardAction(startConversation), null);
  return (
    <form action={send} className="flex flex-col gap-4">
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
        <Alert color="error" variant="soft" role="alert">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <FormActions>
        <Link href="/conversations" className="btn">{t.cancel}</Link>
        <Button type="submit" color="primary" disabled={pending}>
          {w.open}
        </Button>
      </FormActions>
    </form>
  );
}
