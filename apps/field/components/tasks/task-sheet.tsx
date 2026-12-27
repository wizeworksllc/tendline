"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertDescription, Button, Field, FieldControl, FieldLabel, FieldStatus, Fieldset, FieldsetLegend, Input, NativeSelect, Textarea } from "@wizeworks/silicaui-react";
import { TASK_MAX, TASK_REPEATS, type Task, type TaskInput, type TaskOptions, type TaskRepeat } from "@tendline/contracts";
import { Plus } from "@tendline/ui/icons";
import { saveTask, taskOptions } from "@/app/tasks/actions";
import { FormSheet } from "@/components/form-sheet";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { PickField } from "@/components/pick-field";
import { clientName } from "@/lib/format";
import { failedWords, withDeadline } from "@/lib/settle";
import { listHref } from "@/lib/tasks";
import { DayPick } from "./day-pick";

/** The choices are read when the form opens, so a look at the list reads no individuals' names. */
export function useTaskOptions() {
  const { t } = useWords();
  const [options, setOptions] = useState<TaskOptions | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  async function load() {
    setLoading(true);
    setFailed(null);
    await withDeadline(taskOptions()).then(setOptions, (e: unknown) => setFailed(failedWords(e, t.outbox)));
    setLoading(false);
  }
  return { options, loading, failed, open: () => void load(), close: () => setOptions(null) };
}

/** TASK-01: a new task, for this person or a colleague. */
export function NewTask({ me, today }: { me: string; today: string }) {
  const w = useWords().t.tasks;
  const form = useTaskOptions();
  return (
    <span className="relative">
      <Button color="primary" onClick={form.open} disabled={form.loading} aria-label={w.newTask} className="max-md:px-3">
        <Plus aria-hidden />
        {/* A very narrow phone keeps the page's title and shows the icon alone. */}
        <span className="max-[22.4rem]:hidden">{w.newTask}</span>
      </Button>
      {form.failed && (
        <PageNote color="error" role="alert" className="absolute top-full right-0 z-30 mt-2 w-72 max-w-[calc(100vw-2rem)]">
          <AlertDescription>{form.failed}</AlertDescription>
        </PageNote>
      )}
      {form.options && <TaskSheet options={form.options} me={me} today={today} onClose={form.close} />}
    </span>
  );
}

/** TASK-01: one task's fields, new or to change. A crisis call's follow-up keeps its words and its individual, and does not repeat. */
export function TaskSheet({ task, options, me, today, onClose }: { task?: Task; options: TaskOptions; me: string; today: string; onClose: () => void }) {
  const { t, terms } = useWords();
  const w = t.tasks;
  const router = useRouter();
  const crisis = task?.fromCrisisCall ?? false;
  const before = { title: task?.title ?? "", who: task?.assignee.id ?? me, due: task?.dueOn ?? today, client: task?.client?.id ?? "", repeat: task?.repeat ?? ("none" as TaskRepeat), notes: task?.notes ?? "" };
  const [v, setV] = useState(before);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<typeof before>) => setV((was) => ({ ...was, ...patch }));
  const people = [...options.people].sort((a, b) => Number(b.id === me) - Number(a.id === me)).map((p) => ({ value: p.id, label: p.id === me ? w.me(p.name) : p.name }));
  const missing = { title: !crisis && !v.title.trim(), who: !v.who, due: !v.due };

  async function save() {
    setTried(true);
    setError(null);
    if (missing.title || missing.who || missing.due) return;
    setSaving(true);
    const input: Partial<TaskInput> = {
      dueOn: v.due,
      assigneeId: v.who,
      notes: v.notes.trim(),
      // An individual this person does not see stays on the task: only a change is sent.
      ...(crisis ? {} : { title: v.title.trim(), repeat: v.repeat, ...(v.client === before.client ? {} : { clientId: v.client || null }) }),
    };
    const refused = await withDeadline(saveTask(task?.id ?? null, input)).catch((e: unknown) => failedWords(e, t.outbox));
    setSaving(false);
    if (refused) return setError(refused);
    onClose();
    if (!task) router.push(listHref(v.who === me ? "todo" : "made"));
  }

  return (
    <FormSheet
      open
      onClose={onClose}
      title={task ? w.editTask : w.newTask}
      typed={JSON.stringify(v) !== JSON.stringify(before)}
      busy={saving}
      save={
        <Button color="primary" size="lg" loading={saving} className="max-md:w-full" onClick={() => void save()}>
          {saving ? w.saving : w.save}
        </Button>
      }
    >
      {!crisis && (
        <Field>
          <FieldLabel className="font-semibold">{w.what}</FieldLabel>
          <FieldControl
            render={<Input size="lg" maxLength={TASK_MAX.title} autoComplete="off" placeholder={w.whatHint} />}
            value={v.title}
            aria-invalid={(tried && missing.title) || undefined}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ title: e.target.value })}
          />
          {tried && missing.title && <FieldStatus status="error" attached={false}>{w.whatMissing}</FieldStatus>}
        </Field>
      )}
      <div className="flex flex-col gap-1.5">
        <PickField label={w.whoDoes} items={people} value={v.who} onPick={(who) => set({ who })} placeholder={w.pickPerson} empty={w.noMatch} error={tried && missing.who ? w.personMissing : undefined} />
        {v.who !== "" && v.who !== me && <p className="text-sm text-secondary">{w.theyHear}</p>}
      </div>
      <Fieldset>
        <FieldsetLegend className="mb-2">{w.dueLabel}</FieldsetLegend>
        <DayPick label={w.dueLabel} value={v.due} today={today} onPick={(due) => set({ due })} />
        {tried && missing.due && <FieldStatus status="error" attached={false}>{w.dayMissing}</FieldStatus>}
      </Fieldset>
      {!crisis && (
        <>
          <PickField label={w.client} items={options.clients.map((c) => ({ value: c.id, label: clientName(c) }))} value={v.client} onPick={(client) => set({ client })} placeholder={w.pickPerson} empty={w.noMatch} optional />
          <Field>
            <FieldLabel className="font-semibold">{w.repeats}</FieldLabel>
            <FieldControl
              render={
                <NativeSelect size="lg">
                  {TASK_REPEATS.map((r) => <option key={r} value={r}>{terms.taskRepeat[r]}</option>)}
                </NativeSelect>
              }
              value={v.repeat}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ repeat: e.target.value as TaskRepeat })}
            />
          </Field>
        </>
      )}
      <Field>
        <FieldLabel className="font-semibold">{w.notesLabel} <OptionalMark /></FieldLabel>
        <FieldControl
          render={<Textarea rows={3} maxLength={TASK_MAX.notes} placeholder={w.notesHint} />}
          value={v.notes}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ notes: e.target.value })}
        />
      </Field>
      {error && (
        <PageNote color="error" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </PageNote>
      )}
    </FormSheet>
  );
}
