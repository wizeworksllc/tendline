"use client";

import Link from "next/link";
import { TaskList, type TaskListWords, type TaskRowGroup } from "@tendline/ui/tasks";
import { taskHref } from "@/lib/tasks";

/** TASK-04: the shared task list (D-137) with this app's links. */
export function TaskRows({ groups, chosenId, page, words, toolbar, footer, empty }: {
  groups: TaskRowGroup[];
  chosenId: string | null;
  page: number;
  words: TaskListWords;
  toolbar: React.ReactNode;
  footer: React.ReactNode;
  empty: React.ReactNode;
}) {
  return (
    <TaskList groups={groups} chosenId={chosenId} href={(id) => taskHref(id, page)} words={words} link={Link} toolbar={toolbar} footer={footer} empty={empty} />
  );
}
