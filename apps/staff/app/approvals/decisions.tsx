"use client";

import { useActionState } from "react";
import { Alert, Button } from "@wizeworks/silicaui-react";
import { FormDialog, TextAreaField } from "@/components/form-dialog";
import { initialFormState } from "@/lib/form-state";
import { approveVisit, reopenVisit, sendBackVisit } from "./actions";

/** APPR-02: one press approves the visit and opens the next one in the queue. */
export function ApproveButton({ id, next }: { id: string; next: string }) {
  const [state, action, pending] = useActionState(approveVisit.bind(null, id, next), initialFormState);
  return (
    <form action={action} className="contents">
      <Button type="submit" color="primary" loading={pending}>Approve visit</Button>
      {state.error && (
        <Alert role="alert" color="error" variant="soft" className="basis-full">{state.error}</Alert>
      )}
    </form>
  );
}

/** APPR-03: the consultant sees the comment, fixes the visit and sends it again. */
export function SendBackDialog({ id, next, consultant }: { id: string; next: string; consultant: string }) {
  return (
    <FormDialog
      trigger={
        <Button>
          Send back<span className="max-sm:hidden"> to consultant</span>
        </Button>
      }
      title="Send this visit back"
      description={`${consultant} sees your comment, fixes the visit and sends it again. Nothing is billed until it is approved.`}
      action={sendBackVisit.bind(null, id, next)}
      submitLabel="Send back"
    >
      {(v) => <TextAreaField label="What needs fixing" name="comment" defaultValue={v?.comment} maxLength={1000} />}
    </FormDialog>
  );
}

/** APPR-04: take back an automatic approval before the month locks. */
export function ReopenDialog({ id }: { id: string }) {
  return (
    <FormDialog
      trigger={<Button>Reopen for review</Button>}
      title="Reopen this visit for review"
      description="The visit goes back to Needs review and its units come off the authorization until someone approves it."
      action={reopenVisit.bind(null, id)}
      submitLabel="Reopen visit"
    >
      {(v) => <TextAreaField label="Why it needs a second look" name="comment" defaultValue={v?.comment} maxLength={1000} />}
    </FormDialog>
  );
}
