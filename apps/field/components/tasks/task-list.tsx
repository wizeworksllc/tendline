import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { MyTaskTab, Task } from "@tendline/contracts";
import { ChevronRight, CircleCheck, ListTodo, Repeat } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";
import { addDays } from "@/lib/days";
import { taskClient } from "@/lib/task-client";
import { daysLate, groupTasks, taskHref } from "@/lib/tasks";
import { DoneCircle } from "./done-bar";

type RowProps = { task: Task; tab: MyTaskTab; page: number; me: string; today: string; shown: boolean; words: Words };

/** One task (D-64): the circle marks it done, the rest of the row opens it. */
function TaskRow({ task, tab, page, me, today, shown, words: { t, f, terms } }: RowProps) {
  const w = t.tasks;
  const late = task.done ? 0 : daysLate(task.dueOn, today);
  const from = tab === "made" ? task.assignee.name : task.createdBy?.id === me ? w.fromYou : task.createdBy && w.fromWho(task.createdBy.name);
  const about = [task.done ? f.label(f.dayTime(task.done.at, today)) : from, taskClient(task, w.hiddenClient)].filter(Boolean).join(" · ");
  const circle = tab === "todo" && task.can.finish;
  return (
    <ListRow className={`row-link-host min-h-16 flex-wrap items-center gap-0 border-t border-base-300 p-0 ${shown ? "xl:bg-primary/10" : ""}`}>
      {circle && <DoneCircle task={task} />}
      {task.done && <CircleCheck aria-hidden className="mx-3 size-6 shrink-0 text-success" />}
      <span className={`flex min-w-0 flex-1 items-center gap-3 py-2.5 pr-4 md:pr-5 ${circle || task.done ? "" : "pl-4 md:pl-5"}`}>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Link href={taskHref(task.id, page)} className="row-link font-semibold text-base-content no-underline">
            {task.fromCrisisCall ? w.crisisFollowUp : task.title}
          </Link>
          <span className="flex flex-wrap items-center gap-x-3 text-sm text-secondary">
            {about && <span>{about}</span>}
            {task.repeat !== "none" && (
              <span className="inline-flex items-center gap-1">
                <Repeat aria-hidden className="size-3.5" />
                {terms.taskRepeat[task.repeat]}
              </span>
            )}
          </span>
          {/* A phone's row keeps its width for the title. */}
          {late > 0 && <span className="pt-0.5 sm:hidden"><StateLabel text={w.daysLate(late)} tone="error" /></span>}
        </span>
        {late > 0 && <span className="max-sm:hidden"><StateLabel text={w.daysLate(late)} tone="error" /></span>}
        {!task.done && task.dueOn > today && <span className="shrink-0 text-sm text-secondary">{task.dueOn === addDays(today, 1) ? w.tomorrow : f.shortDay(task.dueOn)}</span>}
        <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
      </span>
    </ListRow>
  );
}

/** TASK-03, TASK-04: the tasks of one tab under when they are due, or were done. `shown`: the one beside the list from 1280 px. */
export function TaskList({ tasks, shown, ...row }: Omit<RowProps, "task" | "shown"> & { tasks: Task[]; shown: string | null }) {
  const w = row.words.t.tasks;
  if (!tasks.length) {
    return (
      <Card>
        <CardBody>
          <EmptyState icon={row.tab === "todo" ? <CircleCheck aria-hidden /> : <ListTodo aria-hidden />} title={w.noneIn[row.tab]} description={w.noneTextIn[row.tab]} />
        </CardBody>
      </Card>
    );
  }
  return (
    <Card className="overflow-hidden">
      {groupTasks(tasks, row.today).map(({ group, tasks: rows }) => (
        <section key={group} aria-labelledby={`tasks-${group}`}>
          <Heading id={`tasks-${group}`} level={2} size={6} className={`px-4 pt-4 pb-2 text-sm md:px-5 ${group === "overdue" ? "text-error" : "text-secondary"}`}>{w.group[group]}</Heading>
          <List>
            {rows.map((task) => <TaskRow key={task.id} {...row} task={task} shown={task.id === shown} />)}
          </List>
        </section>
      ))}
    </Card>
  );
}
