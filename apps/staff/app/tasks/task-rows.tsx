"use client";

import Link from "next/link";
import { DoneBar, TaskList, type TaskListWords, type TaskRowGroup } from "@tendline/ui/tasks";

/** TASK-04: the shared task list (D-137) with the office's links, and the Undo bar under it. `query`: the list's filters. */
export function TaskRows({ groups, chosenId, query, words, undoLabel, toolbar, footer, empty }: {
  groups: TaskRowGroup[];
  chosenId: string | null;
  query: string;
  words: TaskListWords;
  undoLabel: string;
  toolbar: React.ReactNode;
  footer: React.ReactNode;
  empty: React.ReactNode;
}) {
  return (
    <>
      <TaskList groups={groups} chosenId={chosenId} href={(id) => `/tasks/${id}${query ? `?${query}` : ""}`} words={words} link={Link} toolbar={toolbar} footer={footer} empty={empty} />
      <DoneBar undoLabel={undoLabel} />
    </>
  );
}
