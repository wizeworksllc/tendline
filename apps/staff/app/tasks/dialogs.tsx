"use client";

import { useId, useMemo, useState } from "react";
import { Button, Combobox, Label } from "@wizeworks/silicaui-react";
import { TASK_MAX, type Task, type TaskOptions } from "@tendline/contracts";
import { ConfirmButton } from "@/components/confirm-button";
import { DateTextField, FormDialog, TextAreaField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { editTask, finishTask, removeTask } from "./actions";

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
 * TASK-01: change a crisis call follow-up: who it is for, when it is due and its notes. It keeps its individual
 * and does not repeat, so three fields and a dialog (D-131). Every other task changes on its own page.
 */
export function CrisisTaskDialog({ task, options, open, onOpenChange }: { task: Task; options: TaskOptions; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t: words } = useWords();
  const t = words.work.tasks;
  const people = useMemo(() => options.people.map((p) => ({ value: p.id, label: p.name })), [options.people]);
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={t.editTitle} description={t.crisisEditText} action={editTask.bind(null, task.id, true)} submitLabel={t.save}>
      {(v) => (
        <>
          <PickField label={t.fieldPerson} name="assigneeId" items={people} value={v?.assigneeId ?? task.assignee.id} placeholder={t.fieldPersonPick} required />
          <DateTextField label={t.fieldDue} name="dueOn" mode="pick" defaultValue={v?.dueOn ?? task.dueOn} required />
          <TextAreaField label={t.fieldNotes} name="notes" defaultValue={v?.notes ?? task.notes} maxLength={TASK_MAX.notes} rows={3} />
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

/** TASK-01: removing an open task asks first and says what stays. Opened from the task's More menu. */
export function RemoveTask({ id, back, open, onOpenChange }: { id: string; back: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t: words } = useWords();
  const t = words.work.tasks;
  return (
    <ConfirmButton
      open={open}
      onOpenChange={onOpenChange}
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
