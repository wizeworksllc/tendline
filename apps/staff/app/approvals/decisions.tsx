"use client";

import { useActionState } from "react";
import { Alert, Button } from "@wizeworks/silicaui-react";
import { CLIENT_PLACE_NAME_MAX } from "@tendline/contracts";
import { FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { initialFormState } from "@/lib/form-state";
import { approveVisit, reopenVisit, savePlace, sendBackVisit } from "./actions";
import { guardAction } from "@tendline/ui/app-updated";

/** APPR-02: one press approves the visit and opens the next one in the queue. */
export function ApproveButton({ id, next }: { id: string; next: string }) {
  const t = useWords().t.visits.approvals;
  const [state, action, pending] = useActionState(guardAction(approveVisit.bind(null, id, next)), initialFormState);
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
/** fit "container": the button says "to consultant" only where its @container has room (the review panel); else only from sm. */
export function SendBackDialog({ id, next, consultant, fit = "screen" }: { id: string; next: string; consultant: string; fit?: "screen" | "container" }) {
  const t = useWords().t.visits.approvals;
  return (
    <FormDialog
      trigger={
        <Button>
          {t.sendBack}<span className={fit === "container" ? "hidden @sm:inline" : "max-sm:hidden"}>{t.toConsultant}</span>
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

/** VISIT-03, APPR-02: a check-in away from home becomes a place later check-ins pass at. */
export function SavePlaceDialog({ id }: { id: string }) {
  const t = useWords().t.visits.approvals;
  return (
    <FormDialog trigger={<Button size="sm" className="self-start">{t.savePlace}</Button>} title={t.savePlaceTitle} description={t.savePlaceText} action={savePlace.bind(null, id)} submitLabel={t.savePlaceButton}>
      {(v) => <TextField label={t.placeName} name="name" defaultValue={v?.name} hint={t.placeHint} maxLength={CLIENT_PLACE_NAME_MAX} required />}
    </FormDialog>
  );
}
