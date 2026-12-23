"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button, Switch } from "@wizeworks/silicaui-react";
import type { Goal, GoalStatus } from "@tendline/contracts";
import { ConfirmButton } from "@/components/confirm-button";
import { CheckboxesField, ChoiceField, DateTextField, ViewDialog } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { initialFormState } from "@/lib/form-state";
import { guardAction } from "@tendline/ui/app-updated";
import { setGoalFamily, setGoalStatus } from "./actions";

/** GOAL-01: pause, resume or mark met, each asked once (ConsequenceDialog: the question, what changes, the outcome). */
export function GoalStatusButton({ clientId, goal, to }: { clientId: string; goal: Pick<Goal, "id" | "name">; to: GoalStatus }) {
  const { t } = useWords();
  const w = t.clinical.goals;
  const say =
    to === "paused"
      ? { label: w.pause, title: w.pauseTitle, result: w.pauseResult, text: w.pauseText, keep: w.pauseKeep }
      : to === "met"
        ? { label: w.met, title: w.metTitle, result: w.metResult, text: w.metText, keep: w.metKeep }
        : { label: w.resume, title: w.resumeTitle, result: w.resumeResult, text: w.resumeText, keep: w.resumeKeep };
  return (
    <ConfirmButton
      trigger={(open) => <Button onClick={open} aria-label={say.title(goal.name)}>{say.label}</Button>}
      title={say.title(goal.name)}
      lines={[{ tone: "main", result: say.result, detail: say.text }]}
      confirmLabel={say.label}
      pendingLabel={w.saving}
      cancelLabel={say.keep}
      run={async () => (await setGoalStatus(clientId, goal.id, to, initialFormState, new FormData())).error}
    />
  );
}

/**
 * GOAL-05: choose goals, a period and a file, then download. A plain form, so
 * the browser saves the file and the page stays where it is.
 */
export function ExportGoalsDialog({ clientId, goals, from, to }: { clientId: string; goals: Pick<Goal, "id" | "name">[]; from: string; to: string }) {
  const { t } = useWords();
  const w = t.clinical.goals;
  return (
    <ViewDialog trigger={<Button>{w.export}</Button>} title={w.exportTitle} description={w.exportText}>
      <form method="get" action={`/individuals/${clientId}/goals/export`} className="flex flex-col gap-4">
        <CheckboxesField legend={w.choose} name="goals" options={Object.fromEntries(goals.map((g) => [g.id, g.name]))} checked={goals.map((g) => g.id)} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DateTextField label={w.from} name="from" mode="pick" max={to} defaultValue={from} required />
          <DateTextField label={w.to} name="to" mode="pick" max={to} defaultValue={to} required />
        </div>
        <ChoiceField label={w.format} name="format" options={w.formats} defaultValue="pdf" />
        <div>
          <Button type="submit" color="primary">{w.download}</Button>
        </div>
      </form>
    </ViewDialog>
  );
}

/**
 * GOAL-06 (D-87): whether the family sees the goal in their portal. Saves as soon as it changes,
 * like a file's sharing switch on the Documents tab. It sits over the row's link (row-link-over).
 */
export function FamilySwitch({ clientId, goal: g }: { clientId: string; goal: Pick<Goal, "id" | "name" | "shownToFamily"> }) {
  const { t } = useWords();
  const w = t.clinical.goals;
  const [state, action, pending] = useActionState(guardAction(setGoalFamily.bind(null, clientId, g.id)), initialFormState);
  const form = useRef<HTMLFormElement>(null);
  const value = useRef<HTMLInputElement>(null);
  const [checked, setChecked] = useState(g.shownToFamily);
  useEffect(() => setChecked(g.shownToFamily), [g.shownToFamily, state]);
  return (
    <form ref={form} action={action} className="row-link-over inline-flex flex-col gap-1 align-middle">
      <input ref={value} type="hidden" name="on" defaultValue={String(g.shownToFamily)} />
      <label className="inline-flex items-center gap-2">
        <Switch
          color="primary"
          size="sm"
          aria-label={w.familySees(g.name)}
          checked={checked}
          disabled={pending}
          onCheckedChange={(next) => {
            setChecked(next);
            value.current!.value = String(next);
            form.current!.requestSubmit();
          }}
        />
        <span aria-hidden className={checked ? undefined : "text-secondary"}>{checked ? w.shown : w.staffOnly}</span>
      </label>
      {state.error && <span role="alert" className="text-sm text-error">{state.error}</span>}
    </form>
  );
}
