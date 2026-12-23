"use client";

import type { TaskOptions, TaskTab } from "@tendline/contracts";
import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";

type Choice = { value: TaskTab; label: string; count?: number };

/**
 * TASK-04, D-131, D-137: the row above the task list. One Show menu (To do, Done, Given by me, All my tasks, and Everyone's
 * tasks for Owner and Operations), then, on Everyone's tasks, one person or one individual in the Filters panel.
 * Every choice lives in the address, so the list can be kept as a link; the find box beside it never does.
 */
export function TaskFilters({ tabs, tab, options }: { tabs: Choice[]; tab: TaskTab; options: TaskOptions | null }) {
  const { t: words } = useWords();
  const t = words.work.tasks;
  const all = tab === "all" && options;
  return (
    <IndexFilters
      path="/tasks"
      title={t.filtersTitle}
      filters={[
        // A person or an individual is a filter of Everyone's tasks only.
        { key: "tab", label: words.taskView.tabs, place: "row", start: "todo", resets: ["assignee", "client"], options: tabs },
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
