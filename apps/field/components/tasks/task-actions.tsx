"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, AlertDescription, Button } from "@wizeworks/silicaui-react";
import type { Task } from "@tendline/contracts";
import { ConsequenceDialog } from "@tendline/ui/consequence-dialog";
import { CalendarDays, MessagesSquare, Pencil, Trash2 } from "@tendline/ui/icons";
import { messagePerson, removeTask, saveTask } from "@/app/tasks/actions";
import { useWords } from "@/components/lang";
import { failedWords, withDeadline } from "@/lib/settle";
import { DayPick } from "./day-pick";
import { TaskSheet, useTaskOptions } from "./task-sheet";

const firstName = (name: string) => name.split(" ")[0]!;

/**
 * TASK-01, MSG-01: what else a person does with a task. One someone gave them: a
 * new day, which its maker hears about (D-98). One they made: Edit and Remove.
 * Either way, a message to whoever is at the other end.
 */
export function TaskActions({ task, me, today, back }: { task: Task; me: string; today: string; /** The list it is on. */ back: string }) {
  const { t } = useWords();
  const w = t.tasks;
  const router = useRouter();
  const form = useTaskOptions();
  const [moving, setMoving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const own = task.createdBy?.id === me;
  const other = own ? (task.assignee.id === me ? null : task.assignee) : task.createdBy;
  const edits = own && task.can.edit;
  const moves = !own && task.can.edit;
  const error = refused ?? form.failed;

  /** True when it went through; else the reason shows under the buttons. */
  async function run(send: () => Promise<string | null>) {
    setBusy(true);
    setRefused(null);
    const why = await withDeadline(send()).catch((e: unknown) => failedWords(e, t.outbox));
    setBusy(false);
    setRefused(why);
    return why === null;
  }
  async function move(day: string) {
    if (day && (day === task.dueOn || (await run(() => saveTask(task.id, { dueOn: day }))))) setMoving(false);
  }
  async function remove() {
    if (await run(() => removeTask(task.id))) router.push(back);
  }

  if (!edits && !moves && !other) return null;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {moves && (
          <Button aria-expanded={moving} onClick={() => setMoving(!moving)} disabled={busy}>
            <CalendarDays aria-hidden />
            {w.changeDay}
          </Button>
        )}
        {other && (
          <Button onClick={() => void run(() => messagePerson(other.id))} disabled={busy}>
            <MessagesSquare aria-hidden />
            {w.message}
          </Button>
        )}
        {edits && (
          <Button onClick={form.open} disabled={busy || form.loading}>
            <Pencil aria-hidden />
            {w.edit}
          </Button>
        )}
        {own && task.can.remove && (
          <Button onClick={() => setAsking(true)} disabled={busy}>
            <Trash2 aria-hidden />
            {w.remove}
          </Button>
        )}
      </div>
      {moving && (
        <div className="flex flex-col gap-3 rounded-field bg-base-200 p-4" aria-busy={busy}>
          <p className="font-semibold">{w.newDay}</p>
          <DayPick label={w.newDay} value={task.dueOn < today ? "" : task.dueOn} today={today} onPick={(day) => void move(day)} />
          {task.createdBy && <p className="text-sm text-secondary">{w.tellsMaker(firstName(task.createdBy.name))}</p>}
        </div>
      )}
      {error && !asking && (
        <Alert color="error" variant="soft" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {form.options && <TaskSheet task={task} options={form.options} me={me} today={today} onClose={form.close} />}
      <ConsequenceDialog
        open={asking}
        onOpenChange={setAsking}
        title={w.removeTitle}
        lines={[{ tone: "main", result: w.removeGone, detail: w.removeGoneText }]}
        error={refused}
        confirmLabel={w.remove}
        pendingLabel={w.removing}
        cancelLabel={w.keep}
        loadingLabel=""
        pending={busy}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
