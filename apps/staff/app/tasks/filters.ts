import type { TaskOptions, TaskSort, TaskTab } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import type { IndexFilter } from "@tendline/ui/index-filters";
import type { SortColumn } from "@tendline/ui/list-sort";

type Choice = { value: TaskTab; label: string; count?: number };

/** D-159: what the tasks can be sorted by. The list has no column names, so the Filters menu holds these at every width. */
export function taskColumns(t: StaffWords): SortColumn<TaskSort>[] {
  const w = t.taskView;
  return [
    { key: "due", label: w.sortDue, holds: "date" },
    { key: "title", label: w.one, holds: "text" },
    { key: "person", label: w.sortPerson, holds: "text" },
  ];
}

/**
 * TASK-04, D-131, D-137: what narrows the tasks: which ones (Everyone's tasks for Owner and Operations, All my tasks, To do, Done,
 * Given by me), then, on Everyone's tasks, one person or one individual. Every choice lives in the address.
 */
export function taskFilters(t: StaffWords, tabs: Choice[], options: TaskOptions | null): IndexFilter[] {
  const w = t.work.tasks;
  return [
    // A person or an individual is a filter of Everyone's tasks only.
    { key: "tab", label: t.taskView.tabs, icon: "show", menu: true, start: "todo", resets: ["assignee", "client"], options: tabs },
    ...(options
      ? [
          { key: "assignee", label: w.personFilter, icon: "staff" as const, options: [{ value: "", label: w.everyone }, ...options.people.map((p) => ({ value: p.id, label: p.name }))] },
          { key: "client", label: w.clientFilter, icon: "people" as const, options: [{ value: "", label: w.allClients }, ...options.clients.map((c) => ({ value: c.id, label: `${c.firstName} ${c.lastName}` }))] },
        ]
      : []),
  ];
}
