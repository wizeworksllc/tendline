"use client";

import type { TaskOptions, TaskView } from "@tendline/contracts";
import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";

type Choice = { value: string; label: string; count: number };

/**
 * TASK-04, D-131: the row above the task list, on the shared index toolbar. Status first (it starts on Not
 * done), then whose tasks (mine, the ones I gave, and every task for Owner and Operations) beside it on a wide
 * screen, then, on All tasks, one person or one individual in the Filters panel. Every choice lives in the
 * address, so the list can be kept as a link; a change goes back to the list, so an open task's panel closes.
 */
export function TaskFilters({ states, views, view, options }: { states: Choice[]; views: readonly TaskView[]; view: TaskView; options: TaskOptions | null }) {
  const { t: words, terms } = useWords();
  const t = words.work.tasks;
  const all = view === "all" && options;
  return (
    <IndexFilters
      path="/tasks"
      title={t.filtersTitle}
      filters={[
        { key: "state", label: t.shown, place: "row", start: "not_done", options: states },
        // A person or an individual is a filter of All tasks only.
        { key: "view", label: t.whose, place: "wide", start: "mine", resets: ["assignee", "client"], options: views.map((v) => ({ value: v, label: terms.taskView[v] })) },
        ...(all
          ? [
              { key: "assignee", label: t.personFilter, place: "panel" as const, options: [{ value: "", label: t.everyone }, ...options.people.map((p) => ({ value: p.id, label: p.name }))] },
              { key: "client", label: t.clientFilter, place: "panel" as const, options: [{ value: "", label: t.allClients }, ...options.clients.map((c) => ({ value: c.id, label: `${c.lastName}, ${c.firstName}` }))] },
            ]
          : []),
      ]}
    />
  );
}
