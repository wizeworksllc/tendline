"use client";

import Link from "next/link";
import { useCallback } from "react";
import type { TaskQuery } from "@tendline/contracts";
import { TaskList, type TaskListWords, type TaskRowsPage } from "@tendline/ui/tasks";
import { ListFoot } from "@/components/list-parts";
import { findTasks } from "./search-actions";

/** TASK-04: the shared task list (D-137) with the office's links. `query`: the list's filters; `asked`: what the API was asked for. */
export function TaskRows({ rows, asked, mixed, grouped, chosenId, query, words, empty }: {
  rows: TaskRowsPage;
  asked: TaskQuery;
  mixed: boolean;
  grouped: boolean;
  chosenId: string | null;
  query: string;
  words: TaskListWords;
  empty: React.ReactNode;
}) {
  const key = JSON.stringify(asked);
  const find = useCallback((q: string, page: number) => findTasks({ ...(JSON.parse(key) as TaskQuery), q, page: String(page) }, { mixed, grouped }), [key, mixed, grouped]);
  return <TaskList rows={rows} find={find} chosenId={chosenId} href={(id) => `/tasks/${id}${query ? `?${query}` : ""}`} words={words} link={Link} foot={ListFoot} empty={empty} />;
}
