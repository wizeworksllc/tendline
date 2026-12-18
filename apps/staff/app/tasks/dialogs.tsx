"use client";

import { useId, useMemo, useState } from "react";
import { Button, Combobox, Label } from "@wizeworks/silicaui-react";
import { TASK_MAX, TASK_REPEATS, type Task, type TaskOptions } from "@tendline/contracts";
import { ConfirmButton } from "@/components/confirm-button";
import { ChoiceField, DateTextField, FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { addTask, editTask, finishTask, removeTask } from "./actions";

type Item = { value: string; label: string };

/** A long list (staff, clients) typed to find, sent under `name` (components.md: Combobox). */
export function PickField({ label, name, items, value, placeholder, hint, required }: { label: string; name: string; items: Item[]; value: string; placeholder: string; hint?: string; required?: boolean }) {
  const { t } = useWords();
  const [chosen, setChosen] = useState(value);
  const labelId = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label id={labelId}>{label}</Label>
      <Combobox
        items={items}
        value={items.find((i) => i.value === chosen) ?? null}
        onValueChange={(next) => setChosen((next as Item | null)?.value ?? "")}
        placeholder={placeholder}
        emptyMessage={t.work.tasks.noMatch}
        aria-labelledby={labelId}
        required={required}
      />
      <input type="hidden" name={name} value={chosen} />
      {hint && <p className="field-description">{hint}</p>}
    </div>
  );
}

/**
 * TASK-01: add a task, or change one. The person and the client are typed to
 * find. A crisis call follow-up keeps its client and does not repeat, so those
 * fields are not shown for it.
 */
export function TaskDialog({ task, options, me, back, trigger }: { task?: Task; options: TaskOptions; me: string | null; back?: string; trigger: React.ReactElement }) {
  const { t: words, terms } = useWords();
  const t = words.work.tasks;
  const crisis = task?.fromCrisisCall ?? false;
  const people = useMemo(() => options.people.map((p) => ({ value: p.id, label: p.name })), [options.people]);
  const clients = useMemo(() => options.clients.map((c) => ({ value: c.id, label: `${c.lastName}, ${c.firstName}` })), [options.clients]);
  const action = task ? editTask.bind(null, task.id, crisis) : addTask;
  return (
    <FormDialog
      trigger={trigger}
      title={task ? t.editTitle : t.addTitle}
      description={crisis ? t.crisisEditText : task ? t.editText : t.addText}
      action={action}
      submitLabel={task ? t.save : t.add}
      size="lg"
    >
      {(v) => (
        <>
          {back && <input type="hidden" name="back" value={back} />}
          {!crisis && <TextField label={t.fieldTitle} name="title" defaultValue={v?.title ?? task?.title} required maxLength={TASK_MAX.title} />}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <PickField label={t.fieldPerson} name="assigneeId" items={people} value={v?.assigneeId ?? task?.assignee.id ?? me ?? ""} placeholder={t.fieldPersonPick} required />
            <DateTextField label={t.fieldDue} name="dueOn" mode="pick" defaultValue={v?.dueOn ?? task?.dueOn} required />
          </div>
          {!crisis && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <PickField label={t.fieldClient} name="clientId" items={clients} value={v?.clientId ?? task?.client?.id ?? ""} placeholder={t.fieldClientPick} hint={t.fieldClientHint} />
              <ChoiceField label={t.fieldRepeat} name="repeat" options={terms.taskRepeat} defaultValue={v?.repeat ?? task?.repeat ?? TASK_REPEATS[0]} hint={t.fieldRepeatHint} />
            </div>
          )}
          <TextAreaField label={t.fieldNotes} name="notes" defaultValue={v?.notes ?? task?.notes} maxLength={TASK_MAX.notes} rows={3} />
        </>
      )}
    </FormDialog>
  );
}

/** TASK-02, TASK-03: done, with a note for whoever reads it next. */
export function DoneDialog({ task, next, size }: { task: Task; next: string | null; size?: "sm" }) {
  const { t: words } = useWords();
  const t = words.work.tasks;
  return (
    <FormDialog
      trigger={<Button size={size}>{t.markDone}</Button>}
      title={t.doneTitle}
      description={next ? `${t.doneText} ${t.doneRepeat(next)}` : t.doneText}
      action={finishTask.bind(null, task.id)}
      submitLabel={t.markDone}
      size="sm"
    >
      {(v) => <TextAreaField label={t.doneNote} name="note" defaultValue={v?.note} maxLength={TASK_MAX.doneNote} rows={3} />}
    </FormDialog>
  );
}

/** TASK-01: removing an open task asks first and says what stays. */
export function RemoveTask({ id, back }: { id: string; back: string }) {
  const { t: words } = useWords();
  const t = words.work.tasks;
  return (
    <ConfirmButton
      trigger={(open) => <Button onClick={open}>{t.remove}</Button>}
      title={t.removeTitle}
      lines={[
        { tone: "main", result: t.removeGone, detail: t.removeGoneText },
        { tone: "none", result: t.removeKept, detail: t.removeKeptText },
      ]}
      confirmLabel={t.remove}
      pendingLabel={t.removing}
      cancelLabel={t.keep}
      run={() => removeTask(id, back)}
    />
  );
}
