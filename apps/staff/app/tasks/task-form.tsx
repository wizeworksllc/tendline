"use client";

import { useMemo } from "react";
import { TASK_MAX, TASK_REPEATS, type Task, type TaskOptions } from "@tendline/contracts";
import { ChoiceField, DateTextField, TextAreaField, TextField } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { useWords } from "@/components/lang";
import { FieldPair, FormSection } from "@/components/record-parts";
import { addTask, editTask } from "./actions";
import { PickField } from "./dialogs";

/**
 * TASK-01 (D-131): add a task, or change one. Six fields, so a form page. The person and the individual are
 * typed to find. `list` is the task list's address query (filters and IDs only), to come back to it.
 */
export function TaskForm({ task, options, me, list }: { task?: Task; options: TaskOptions; me: string | null; list: string }) {
  const { t: words, terms } = useWords();
  const t = words.work.tasks;
  const people = useMemo(() => options.people.map((p) => ({ value: p.id, label: p.name })), [options.people]);
  const clients = useMemo(() => options.clients.map((c) => ({ value: c.id, label: `${c.lastName}, ${c.firstName}` })), [options.clients]);
  const q = list ? `?${list}` : "";
  const back = task ? `/tasks/${task.id}${q}` : `/tasks${q}`;
  return (
    <PageForm action={task ? editTask.bind(null, task.id, false) : addTask} submitLabel={task ? t.save : t.add} cancelHref={back} done={back}>
      {(v) => (
        <>
          {/* A new task opens beside the same list. */}
          {!task && list && <input type="hidden" name="back" value={list} />}
          <FormSection id="task-what" title={t.whatSection}>
            <TextField label={t.fieldTitle} name="title" defaultValue={v?.title ?? task?.title} required maxLength={TASK_MAX.title} />
            <TextAreaField label={t.fieldNotes} name="notes" defaultValue={v?.notes ?? task?.notes} maxLength={TASK_MAX.notes} rows={3} />
          </FormSection>
          <FormSection id="task-who" title={t.whoSection}>
            <FieldPair>
              <PickField label={t.fieldPerson} name="assigneeId" items={people} value={v?.assigneeId ?? task?.assignee.id ?? me ?? ""} placeholder={t.fieldPersonPick} required />
              <DateTextField label={t.fieldDue} name="dueOn" mode="pick" defaultValue={v?.dueOn ?? task?.dueOn} required />
            </FieldPair>
            <FieldPair>
              <PickField label={t.fieldClient} name="clientId" items={clients} value={v?.clientId ?? task?.client?.id ?? ""} placeholder={t.fieldClientPick} hint={t.fieldClientHint} />
              <ChoiceField label={t.fieldRepeat} name="repeat" options={terms.taskRepeat} defaultValue={v?.repeat ?? task?.repeat ?? TASK_REPEATS[0]} hint={t.fieldRepeatHint} />
            </FieldPair>
          </FormSection>
        </>
      )}
    </PageForm>
  );
}
