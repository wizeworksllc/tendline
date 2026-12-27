"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertDescription, Button } from "@wizeworks/silicaui-react";
import type { Task } from "@tendline/contracts";
import { ConsequenceDialog } from "@tendline/ui/consequence-dialog";
import { MessagesSquare } from "@tendline/ui/icons";
import { MoreMenu } from "@tendline/ui/more-menu";
import { ChangeDay, otherPerson } from "@tendline/ui/tasks";
import { messagePerson, removeTask, saveTask } from "@/app/tasks/actions";
import { useWords } from "@/components/lang";
import { failedWords, withDeadline } from "@/lib/settle";
import { TaskSheet, useTaskOptions } from "./task-sheet";

const firstName = (name: string) => name.split(" ")[0]!;

/**
 * TASK-01, MSG-01 (D-137): what else a person does with a task. One someone gave them: Change day, which its
 * maker hears about (D-98). One they made: Edit and Remove, under More. Either way, Write to whoever is at the
 * other end.
 */
export function TaskActions({ task, me, today, back }: { task: Task; me: string; today: string; /** The list it is on. */ back: string }) {
  const { lang, t } = useWords();
  const w = t.tasks;
  const router = useRouter();
  const form = useTaskOptions();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const own = task.createdBy?.id === me;
  const other = otherPerson(task, me);
  const moves = !own && task.can.edit && !task.done;
  const error = refused ?? form.failed;
  const settle = (send: Promise<string | null>) => withDeadline(send).catch((e: unknown) => failedWords(e, t.outbox));

  /** True when it went through; else the reason shows under the buttons. */
  async function run(send: () => Promise<string | null>) {
    setBusy(true);
    setRefused(null);
    const why = await settle(send());
    setBusy(false);
    setRefused(why);
    return why === null;
  }
  async function remove() {
    if (await run(() => removeTask(task.id))) router.push(back);
  }

  const more = [
    ...(own && task.can.edit ? [{ label: w.edit, onSelect: form.open }] : []),
    ...(own && task.can.remove ? [{ label: w.remove, onSelect: () => setAsking(true), danger: true }] : []),
  ];
  if (!moves && !other && !more.length) return null;
  return (
    <>
      {moves && (
        <ChangeDay
          dueOn={task.dueOn}
          today={today}
          lang={lang}
          save={(day) => settle(saveTask(task.id, { dueOn: day }))}
          words={{ changeDay: w.changeDay, newDay: w.newDay, pickDay: w.pickDay, day: w.day }}
          {...(task.createdBy ? { tells: w.tellsMaker(firstName(task.createdBy.name)) } : {})}
        />
      )}
      {other && (
        <Button aria-label={w.writeTo(firstName(other.name))} onClick={() => void run(() => messagePerson(other.id))} disabled={busy}>
          <MessagesSquare aria-hidden />
          {w.write}
        </Button>
      )}
      <MoreMenu label={w.more} items={more} />
      {error && !asking && (
        <PageNote color="error" role="alert" className="order-last basis-full">
          <AlertDescription>{error}</AlertDescription>
        </PageNote>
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
    </>
  );
}
