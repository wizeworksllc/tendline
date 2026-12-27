"use client";

import Link from "next/link";
import { useCallback } from "react";
import type { MyTaskTab } from "@tendline/contracts";
import { TaskList, type TaskListWords, type TaskRowsPage } from "@tendline/ui/tasks";
import { findMyTasks } from "@/app/tasks/search-actions";
import { ListFoot } from "@/components/list-parts";
import { taskHref, type TaskPlace } from "@/lib/tasks";

/** TASK-04: the shared task list (D-137) with this app's links. `place`: the sort and the page the list is at. */
export function TaskRows({ rows, tab, place, chosenId, words, empty }: {
  rows: TaskRowsPage;
  tab: MyTaskTab;
  place: TaskPlace;
  chosenId: string | null;
  words: TaskListWords;
  empty: React.ReactNode;
}) {
  const { sort, size } = place;
  const find = useCallback((q: string, page: number) => findMyTasks(tab, { sort, size, page: String(page) }, q), [tab, sort, size]);
  return <TaskList rows={rows} find={find} chosenId={chosenId} href={(id) => taskHref(id, place)} words={words} link={Link} foot={ListFoot} empty={empty} />;
}
