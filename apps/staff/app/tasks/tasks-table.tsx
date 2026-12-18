"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { Task, TaskState, TaskView } from "@tendline/contracts";
import { StateLabel, type Tone } from "@/components/state-label";
import { useWords } from "@/components/lang";
import { clientLabel } from "@/lib/clients";

/** TASK-03: late is red, due within two days amber, later on its way, done over. */
export const TASK_TONE: Record<TaskState, Tone> = { overdue: "error", due_soon: "warning", open: "waiting", done: "muted" };

/** The task's name on every screen: a crisis follow-up has no title of its own. */
export function useTaskTitle() {
  const t = useWords().t.work.tasks;
  return (task: Pick<Task, "title" | "fromCrisisCall">) => (task.fromCrisisCall ? t.crisisFollowUp : task.title);
}

/** CLIENT-01: named in full when the reader's role allows, initials otherwise; a client the reader can't see is said so. */
export function useTaskClient() {
  const t = useWords().t.work.tasks;
  return (task: Pick<Task, "client" | "clientHidden">) => (task.client ? clientLabel(task.client, task.client.named) : task.clientHidden ? t.hiddenClient : null);
}

/**
 * TASK-04: the list, soonest due first. D-64: the title is the row's one link, stretched over the row,
 * and opens the task beside the list. The person column shows only where the tasks are not all the reader's.
 */
export function TasksTable({ items, view, selected, query }: { items: Task[]; view: TaskView; selected: string | null; query: string }) {
  const { t: words, terms, f } = useWords();
  const t = words.work.tasks;
  const title = useTaskTitle();
  const client = useTaskClient();
  const person = view !== "mine";
  return (
    <Card>
      <Table size="sm" stack="lg">
        <thead>
          <tr>
            <th scope="col">{t.colTask}</th>
            <th scope="col">{t.colClient}</th>
            {person && <th scope="col">{t.colPerson}</th>}
            <th scope="col">{t.colDue}</th>
            <th scope="col">{t.colState}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((task) => {
            const name = title(task);
            const about = client(task);
            return (
              <tr key={task.id} aria-current={task.id === selected ? "true" : undefined} className="row-link-host">
                <th scope="row" className="w-full max-w-0 min-w-48 font-normal @max-lg:max-w-none">
                  <Link
                    href={`/tasks/${task.id}${query ? `?${query}` : ""}`}
                    scroll={false}
                    className="row-link line-clamp-2 font-semibold"
                    aria-label={t.openTask(name, f.dateShort(task.dueOn))}
                  >
                    {name}
                  </Link>
                </th>
                <td data-label={t.colClient} className={`whitespace-nowrap ${about ? "" : "text-secondary"}`}>{about ?? t.noClient}</td>
                {person && <td data-label={t.colPerson} className="whitespace-nowrap">{task.assignee.name}</td>}
                <td data-label={t.colDue} className="whitespace-nowrap tabular-nums">{f.dateShort(task.dueOn)}</td>
                <td data-label={t.colState}>
                  <StateLabel text={terms.taskState[task.state]} tone={TASK_TONE[task.state]} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
