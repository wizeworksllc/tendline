"use client";

import { useCallback, type ReactNode } from "react";
import { nextTaskDue } from "@tendline/contracts";
import { TaskDoneProvider as Shared, type Doable } from "@tendline/ui/tasks";
import { finishTask, undoTask } from "@/app/tasks/actions";
import { useWords } from "@/components/lang";
import { failedWords, withDeadline } from "@/lib/settle";

/** TASK-02: the shared tick and Undo (D-137), sent through this app's actions, with its time limit and offline words. */
export function TaskDoneProvider({ children }: { children: ReactNode }) {
  const { t, f } = useWords();
  const w = t.tasks;
  const settle = useCallback((send: Promise<string | null>) => withDeadline(send).catch((e: unknown) => failedWords(e, t.outbox)), [t]);
  const finish = useCallback((id: string, note: string) => settle(finishTask(id, note)), [settle]);
  const undo = useCallback((id: string) => settle(undoTask(id)), [settle]);
  const told = useCallback(
    (task: Doable) => {
      const next = nextTaskDue(task.dueOn, task.repeat);
      return { title: w.doneOne(task.fromCrisisCall ? w.crisisFollowUp : task.title), text: next ? w.nextOne(f.longDay(next)) : w.movedToDone };
    },
    [w, f],
  );
  return (
    <Shared finish={finish} undo={undo} told={told} undoLabel={w.undo}>
      {children}
    </Shared>
  );
}
