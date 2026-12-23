"use client";

// STAFF-06: add, change, move and remove the agency's onboarding and offboarding steps.
import { useState, useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { CHECKLIST_WHO, type ChecklistKind, type ChecklistStep } from "@tendline/contracts";
import { ArrowDown, ArrowUp } from "@tendline/ui/icons";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { ConfirmButton } from "@/components/confirm-button";
import { useWords } from "@/components/lang";
import { RowButton } from "@/components/settings/section";
import { archiveStep, moveStep, saveStep } from "@/app/staff/people-actions";

/** A new step at the end of the list, or a change to one. */
export function StepDialog({ list, step }: { list: ChecklistKind; step?: ChecklistStep }) {
  const { t, terms } = useWords();
  const w = t.people.steps;
  const who = Object.fromEntries(CHECKLIST_WHO.map((k) => [k, terms.checklistWho[k]]));
  return (
    <FormDialog
      trigger={step ? <RowButton>{step.title}</RowButton> : <Button size="sm" className="max-sm:min-h-11">{w.add}</Button>}
      title={step ? w.editTitle : w.addTitle(terms.checklist[list])}
      action={saveStep.bind(null, list, step?.id ?? null)}
      submitLabel={step ? w.save : w.add}
    >
      {(v) => (
        <>
          <TextField label={w.step} name="title" defaultValue={v?.title ?? step?.title} maxLength={200} required />
          <ChoiceField label={w.who} name="who" options={who} defaultValue={v?.who ?? step?.who ?? "office"} />
        </>
      )}
    </FormDialog>
  );
}

/** Up and down, one place at a time. */
export function MoveButtons({ step, first, last }: { step: ChecklistStep; first: boolean; last: boolean }) {
  const { t } = useWords();
  const w = t.people.steps;
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const move = (by: -1 | 1) => start(async () => setError(await moveStep(step.id, by)));
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <span className="inline-flex gap-1">
        <Button size="sm" variant="ghost" shape="square" className="row-link-over max-sm:size-11" aria-label={w.moveUp(step.title)} disabled={first || pending} onClick={() => move(-1)}>
          <ArrowUp aria-hidden className="size-4" />
        </Button>
        <Button size="sm" variant="ghost" shape="square" className="row-link-over max-sm:size-11" aria-label={w.moveDown(step.title)} disabled={last || pending} onClick={() => move(1)}>
          <ArrowDown aria-hidden className="size-4" />
        </Button>
      </span>
      {error && <span role="alert" className="text-sm text-error">{error}</span>}
    </span>
  );
}

export function RemoveStepButton({ step }: { step: ChecklistStep }) {
  const { t } = useWords();
  const w = t.people.steps;
  return (
    <ConfirmButton
      trigger={(open) => <Button size="sm" className="row-link-over max-sm:min-h-11" onClick={open}>{t.common.remove}</Button>}
      title={w.removeTitle(step.title)}
      lines={[{ tone: "main", result: w.removeResult, detail: w.removeDetail }]}
      confirmLabel={w.removeConfirm}
      pendingLabel={w.removing}
      cancelLabel={w.removeKeep}
      run={() => archiveStep(step.id)}
    />
  );
}
