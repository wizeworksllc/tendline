"use client";

import Link from "next/link";
import { DoneBar, TaskList, type TaskListWords, type TaskRowGroup } from "@tendline/ui/tasks";
import { taskHref } from "@/lib/tasks";

/** TASK-04: the shared task list (D-137) with this app's links, and the Undo bar under it. */
export function TaskRows({ groups, chosenId, page, words, undoLabel, toolbar, footer, empty }: {
  groups: TaskRowGroup[];
  chosenId: string | null;
  page: number;
  words: TaskListWords;
  undoLabel: string;
  toolbar: React.ReactNode;
  footer: React.ReactNode;
  empty: React.ReactNode;
}) {
  return (
    <>
      <TaskList groups={groups} chosenId={chosenId} href={(id) => taskHref(id, page)} words={words} link={Link} toolbar={toolbar} footer={footer} empty={empty} />
      <DoneBar undoLabel={undoLabel} />
    </>
  );
}
