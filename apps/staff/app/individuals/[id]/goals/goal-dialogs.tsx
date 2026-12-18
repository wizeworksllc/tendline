"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button, Switch } from "@wizeworks/silicaui-react";
import { CLIENT_SERVICES, GOAL_DIRECTIONS, GOAL_METHODS, type ClientService, type Goal, type GoalStatus } from "@tendline/contracts";
import { CheckboxesField, ChoiceField, DateTextField, FormDialog, TextField, ViewDialog } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { initialFormState } from "@/lib/form-state";
import { guardAction } from "@tendline/ui/app-updated";
import { addGoal, editGoal, setGoalFamily, setGoalStatus } from "./actions";

/** The goal's fields, filled from what was typed last, else the goal, else the defaults. */
function GoalFields({ v, goal, services, hasData }: { v: Record<string, string> | null; goal: Goal | null; services: readonly ClientService[]; hasData: boolean }) {
  const { t, terms } = useWords();
  const w = t.clinical.goals;
  const pick = <K extends string>(list: readonly K[], words: Record<K, string>) => Object.fromEntries(list.map((k) => [k, words[k]]));
  // A goal with data keeps its method: its values would mean something else.
  const methods = hasData && goal ? [goal.method] : GOAL_METHODS;
  const serviceList = goal && !services.includes(goal.service) ? [goal.service, ...services] : services;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <TextField label={w.name} name="name" defaultValue={v?.name ?? goal?.name} hint={w.nameHint} maxLength={200} required />
      </div>
      <div className="sm:col-span-2">
        <TextField label={w.measure} name="measure" defaultValue={v?.measure ?? goal?.measure} hint={w.measureHint} maxLength={300} required />
      </div>
      <ChoiceField label={w.method} name="method" options={pick(methods, terms.goalMethod)} defaultValue={v?.method ?? goal?.method ?? "count"} />
      <ChoiceField label={w.service} name="service" options={pick(serviceList, terms.service)} defaultValue={v?.service ?? goal?.service ?? serviceList[0] ?? ""} />
      <TextField label={w.target} name="target" inputMode="decimal" defaultValue={v?.target ?? (goal ? String(goal.target) : "")} hint={w.targetHint} required />
      <ChoiceField label={w.direction} name="direction" options={pick(GOAL_DIRECTIONS, terms.goalDirection)} defaultValue={v?.direction ?? goal?.direction ?? "at_least"} />
      <TextField label={w.metAfter} name="metAfter" inputMode="numeric" defaultValue={v?.metAfter ?? String(goal?.metAfter ?? 3)} hint={w.metAfterHint} required />
    </div>
  );
}

/** GOAL-01: add a goal. The services offered are the client's own, else every service. */
export function AddGoalDialog({ clientId, services }: { clientId: string; services: readonly ClientService[] }) {
  const { t } = useWords();
  const w = t.clinical.goals;
  return (
    <FormDialog trigger={<Button>{w.add}</Button>} title={w.addTitle} description={w.addText} action={addGoal.bind(null, clientId)} submitLabel={w.add}>
      {(v) => <GoalFields v={v} goal={null} services={services.length ? services : CLIENT_SERVICES} hasData={false} />}
    </FormDialog>
  );
}

/** GOAL-01: change a goal. */
export function EditGoalDialog({ clientId, goal, hasData, size }: { clientId: string; goal: Goal; hasData: boolean; size?: "sm" }) {
  const { t } = useWords();
  const w = t.clinical.goals;
  return (
    <FormDialog
      trigger={<Button size={size} aria-label={w.editTitle(goal.name)}>{w.edit}</Button>}
      title={w.editTitle(goal.name)}
      description={w.editText}
      action={editGoal.bind(null, clientId, goal.id)}
      submitLabel={t.common.save}
    >
      {(v) => <GoalFields v={v} goal={goal} services={CLIENT_SERVICES} hasData={hasData} />}
    </FormDialog>
  );
}

/** GOAL-01: pause, resume or mark met, each asked once. */
export function GoalStatusDialog({ clientId, goal, to, size }: { clientId: string; goal: Goal; to: GoalStatus; size?: "sm" }) {
  const { t } = useWords();
  const w = t.clinical.goals;
  const say = to === "paused" ? { label: w.pause, title: w.pauseTitle, text: w.pauseText } : to === "met" ? { label: w.met, title: w.metTitle, text: w.metText } : { label: w.resume, title: w.resumeTitle, text: w.resumeText };
  return (
    <FormDialog
      trigger={<Button size={size} aria-label={say.title(goal.name)}>{say.label}</Button>}
      title={say.title(goal.name)}
      description={say.text}
      action={setGoalStatus.bind(null, clientId, goal.id, to)}
      submitLabel={say.label}
      size="sm"
    >
      {() => null}
    </FormDialog>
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
