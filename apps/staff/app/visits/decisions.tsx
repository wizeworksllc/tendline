"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useActionState, useState, useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { CLIENT_PLACE_NAME_MAX } from "@tendline/contracts";
import { visitFormWords } from "@tendline/i18n";
import { useToast } from "@tendline/ui/alerts";
import { ConsequenceDialog, type ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { useMoveOn } from "@/components/view-panel";
import { initialFormState, type FormState } from "@/lib/form-state";
import { approveVisit, reopenVisit, savePlace, sendBackVisit, submitLog, submitLogImpact } from "./log-actions";
import { guardAction } from "@tendline/ui/app-updated";
import { Check } from "@tendline/ui/icons";

type Action = (prev: FormState, form: FormData) => Promise<FormState>;

/** Once a decision is saved: the next log in the queue, the same page, or with null back to the page behind (D-148). */
function useThen(action: Action, next: string | null): Action {
  const moveOn = useMoveOn();
  return async (prev, form) => {
    const state = await action(prev, form);
    if (state.saved > prev.saved) moveOn(next);
    return state;
  };
}

/** APPR-02: one press approves the visit and opens the next one in the queue. */
export function ApproveButton({ id, next }: { id: string; next: string | null }) {
  const t = useWords().t.visits.approvals;
  const approve = useThen(approveVisit.bind(null, id), next);
  const [state, action, pending] = useActionState(guardAction(approve), initialFormState);
  return (
    <form action={action} className="contents">
      <Button type="submit" color="primary" loading={pending}>
        <Check aria-hidden />
        {t.approve}
      </Button>
      {state.error && (
        <PageNote role="alert" color="error" className="basis-full">{state.error}</PageNote>
      )}
    </form>
  );
}

/** APPR-03: the consultant sees the comment, fixes the visit and sends it again. */
export function SendBackDialog({ id, next, consultant }: { id: string; next: string | null; consultant: string }) {
  const t = useWords().t.visits.approvals;
  const action = useThen(sendBackVisit.bind(null, id), next);
  return (
    <FormDialog
      trigger={
        <Button>{t.sendBack}</Button>
      }
      title={t.sendBackTitle}
      description={t.sendBackText(consultant)}
      action={action}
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

/** D-170: the office submits the log of a visit whose times were typed. It says what that changes first; what is still empty is said there too. */
export function SubmitLogButton({ id, name }: { id: string; name: string }) {
  const { lang, t } = useWords();
  const w = visitFormWords(lang);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<ConsequenceLine[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ask = async () => {
    setLines(null);
    setError(null);
    setOpen(true);
    const result = await submitLogImpact(id).catch(() => ({ lines: null, error: t.common.notSaved }));
    setLines(result.lines);
    setError(result.error);
  };
  return (
    <>
      <Button color="primary" onClick={() => void ask()}>{w.submit}</Button>
      <ConsequenceDialog
        open={open}
        onOpenChange={setOpen}
        title={w.submitTitle(name)}
        lines={lines}
        error={error}
        loadingLabel={w.checking}
        confirmLabel={w.submit}
        pendingLabel={w.submitting}
        cancelLabel={w.cancel}
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const refused = await submitLog(id).catch(() => t.common.notSaved);
            if (refused) return setError(refused);
            setOpen(false);
            toast.add({ title: w.submitted, type: "success" });
          })
        }
      />
    </>
  );
}
