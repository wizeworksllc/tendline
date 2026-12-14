"use client";

import { useActionState } from "react";
import { Alert, Button } from "@wizeworks/silicaui-react";
import { ChoiceField, FormDialog } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { initialFormState } from "@/lib/form-state";
import { Printer } from "@tendline/ui/icons";
import { issueClientCard } from "./actions";
import { guardAction } from "@tendline/ui/app-updated";


/** CLIENT-04: a client with no working card gets one. */
export function IssueCardButton({ clientId }: { clientId: string }) {
  const { t } = useWords();
  const [state, action, pending] = useActionState(guardAction(issueClientCard.bind(null, clientId)), initialFormState);
  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <Button type="submit" loading={pending}>{t.clients.card.issue}</Button>
      {state.error && <Alert role="alert" color="error" variant="soft">{state.error}</Alert>}
    </form>
  );
}

/** VISIT-02: a new card in place of the working one. The old code stops checking visits in at once. */
export function ReplaceCardDialog({ clientId, shortCode }: { clientId: string; shortCode: string }) {
  const { t, terms } = useWords();
  const w = t.clients.card;
  return (
    <FormDialog
      trigger={<Button>{w.replace}</Button>}
      title={w.replaceTitle(shortCode)}
      description={w.replaceText}
      action={issueClientCard.bind(null, clientId)}
      submitLabel={w.replaceSubmit}
      size="sm"
    >
      {(v) => <ChoiceField label={w.why} name="reason" options={terms.cardReplaceReason} defaultValue={v?.reason ?? "lost"} />}
    </FormDialog>
  );
}

/** Opens the browser's print window. Only the card prints (globals.css). */
export function PrintButton() {
  const { t } = useWords();
  return (
    <Button color="primary" onClick={() => window.print()}>
      <Printer aria-hidden />
      {t.clients.card.print}
    </Button>
  );
}
