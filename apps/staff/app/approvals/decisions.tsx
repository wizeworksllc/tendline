"use client";

import { useActionState } from "react";
import { Alert, Button } from "@wizeworks/silicaui-react";
import { FormDialog, TextAreaField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { initialFormState } from "@/lib/form-state";
import { approveVisit, reopenVisit, sendBackVisit } from "./actions";

/** APPR-02: one press approves the visit and opens the next one in the queue. */
export function ApproveButton({ id, next }: { id: string; next: string }) {
  const t = useWords().t.visits.approvals;
  const [state, action, pending] = useActionState(approveVisit.bind(null, id, next), initialFormState);
  return (
    <form action={action} className="contents">
      <Button type="submit" color="primary" loading={pending}>{t.approve}</Button>
      {state.error && (
        <Alert role="alert" color="error" variant="soft" className="basis-full">{state.error}</Alert>
      )}
    </form>
  );
}

/** APPR-03: the consultant sees the comment, fixes the visit and sends it again. */
export function SendBackDialog({ id, next, consultant }: { id: string; next: string; consultant: string }) {
  const t = useWords().t.visits.approvals;
  return (
    <FormDialog
      trigger={
        <Button>
          {t.sendBack}<span className="max-sm:hidden">{t.toConsultant}</span>
        </Button>
      }
      title={t.sendBackTitle}
      description={t.sendBackText(consultant)}
      action={sendBackVisit.bind(null, id, next)}
      submitLabel={t.sendBack}
    >
      {(v) => <TextAreaField label={t.whatNeedsFixing} name="comment" defaultValue={v?.comment} maxLength={1000} />}
    </FormDialog>
  );
}

/** APPR-04: take back an automatic approval before the month locks. */
export function ReopenDialog({ id }: { id: string }) {
  const t = useWords().t.visits.approvals;
  return (
    <FormDialog
      trigger={<Button>{t.reopen}</Button>}
      title={t.reopenTitle}
      description={t.reopenText}
      action={reopenVisit.bind(null, id)}
      submitLabel={t.reopenVisit}
    >
      {(v) => <TextAreaField label={t.why} name="comment" defaultValue={v?.comment} maxLength={1000} />}
    </FormDialog>
  );
}
