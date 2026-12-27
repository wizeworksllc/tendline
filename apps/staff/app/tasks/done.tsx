"use client";

import { useCallback, type ReactNode } from "react";
import { nextTaskDue } from "@tendline/contracts";
import { TaskDoneProvider as Shared, type Doable } from "@tendline/ui/tasks";
import { useWords } from "@/components/lang";
import { markDone, reopenTask } from "./actions";

/** TASK-02: the shared tick and Undo (D-137), sent through the office's actions. */
export function TaskDoneProvider({ children }: { children: ReactNode }) {
  const { t, f } = useWords();
  const w = t.taskView;
  const told = useCallback(
    (task: Doable) => {
      const next = nextTaskDue(task.dueOn, task.repeat);
      return { title: w.doneOne(task.fromCrisisCall ? w.crisisFollowUp : task.title), text: next ? w.nextOne(f.longDay(next)) : w.movedToDone };
    },
    [w, f],
  );
  return (
    <Shared finish={markDone} undo={reopenTask} told={told} undoLabel={w.undo}>
      {children}
    </Shared>
  );
}
