"use client";

import { useActionState } from "react";
import { Alert, Button } from "@wizeworks/silicaui-react";
import { ChoiceField, FormDialog } from "@/components/form-dialog";
import { initialFormState } from "@/lib/form-state";
import { Printer } from "@tendline/ui/icons";
import { words } from "@/lib/words";
import { issueClientCard } from "./actions";


/** CLIENT-04: a client with no working card gets one. */
export function IssueCardButton({ clientId }: { clientId: string }) {
  const [state, action, pending] = useActionState(issueClientCard.bind(null, clientId), initialFormState);
  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <Button type="submit" size="sm" loading={pending}>Issue card</Button>
      {state.error && <Alert role="alert" color="error" variant="soft">{state.error}</Alert>}
    </form>
  );
}

/** VISIT-02: a new card in place of the working one. The old code stops checking visits in at once. */
export function ReplaceCardDialog({ clientId, shortCode }: { clientId: string; shortCode: string }) {
  return (
    <FormDialog
      trigger={<Button size="sm">Replace card…</Button>}
      title={`Replace card ${shortCode}?`}
      description="The old card stops working now: a check-in that scans it is flagged and Operations is told, and its QR code no longer shows the card code. Print the new card and give it to the family."
      action={issueClientCard.bind(null, clientId)}
      submitLabel="Replace card"
      size="sm"
    >
      {(v) => <ChoiceField label="Why" name="reason" options={words.cardReplaceReason} defaultValue={v?.reason ?? "lost"} />}
    </FormDialog>
  );
}

/** Opens the browser's print window. Only the card prints (globals.css). */
export function PrintButton() {
  return (
    <Button size="sm" color="primary" onClick={() => window.print()}>
      <Printer aria-hidden />
      Print card
    </Button>
  );
}
