import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { TASK_FILTERS, TASK_QUERY, TASK_PAGE_SIZE, TASK_VIEWS, type TaskQuery } from "@tendline/contracts";
import { ListTodo } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { ListAndPanel } from "@/components/list-and-panel";
import { Pager } from "@/components/pager";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { getTask, listTasks, myTaskCounts, taskOptions } from "./data";
import { TaskFilters } from "./filters";
import { TaskPanel } from "./task-panel";
import { TasksTable } from "./tasks-table";

/**
 * TASK-04: My tasks, the tasks I gave, and (Owner and Operations) All tasks, with one task open
 * beside the list. /tasks and /tasks/[id] share it; the id is the open task. A task opened from a
 * notice shows even when the list's filters leave it out.
 * D-131, the index page standard: the header, the row of filters (Status first), then the table and its pager.
 * Table only: the open task sits beside the list, so the list stays one short line per task.
 */
export async function TasksScreen({ raw, chosenId }: { raw: Record<string, string | undefined>; chosenId?: string }) {
  const f: TaskQuery = Object.fromEntries(TASK_QUERY.map((k) => [k, raw[k] || undefined]));
  const [user, { t: words, terms }] = await Promise.all([currentUser(), getWords()]);
  const roles = user?.roles ?? [];
  const views = TASK_VIEWS.filter((v) => v !== "all" || roles.includes("owner") || roles.includes("operations"));
  const view = views.find((v) => v === f.view) ?? "mine";
  const state = TASK_FILTERS.find((s) => s === f.state) ?? "not_done";
  const [list, options, mine, chosen] = await Promise.all([
    listTasks({ ...f, view }),
    taskOptions(),
    myTaskCounts(),
    chosenId ? getTask(chosenId) : Promise.resolve(null),
  ]);
  const t = words.work.tasks;

  const query = (changes: TaskQuery) =>
    new URLSearchParams(Object.entries({ ...f, ...changes }).filter(([, v]) => v) as [string, string][]).toString();
  const href = (changes: TaskQuery) => {
    const q = query(changes);
    return `/tasks${q ? `?${q}` : ""}`;
  };
  const back = href({});
  const lede = view === "mine" ? t.lede(mine.overdue, mine.dueToday) : view === "made" ? t.madeLede : t.allLede;
  const open = !!chosen;
  // On a wide screen the panel shows the first task until one is chosen; below xl only a chosen one shows.
  const shown = chosen ?? list.items[0] ?? null;
  // D-131: six fields, so Add task is a page of its own. The list's filters go along, to come back to them.
  const filters = query({});
  const add = <Link href={`/tasks/new${filters ? `?${filters}` : ""}`} className="btn btn-primary">{t.add}</Link>;

  return (
    <div className="flex flex-col gap-page">
      <PageHeader title={t.title} description={<span className={open ? "max-xl:hidden" : undefined}>{lede}</span>} actions={<span className={open ? "max-xl:hidden" : undefined}>{add}</span>} />
      {/* D-131: the toolbar sits gap-3 above its list. */}
      <div className="flex flex-col gap-3">
        <div className={open ? "max-xl:hidden" : "contents"}>
          <TaskFilters
            states={TASK_FILTERS.map((s) => ({ value: s, label: terms.taskFilter[s], count: list.counts[s] }))}
            views={views}
            view={view}
            options={view === "all" ? options : null}
          />
        </div>
        {shown ? (
          <ListAndPanel
            chosen={open}
            labelledBy="task-title"
            list={
              list.items.length ? (
                <>
                  <TasksTable items={list.items} view={view} selected={shown.id} query={query({})} />
                  <Pager page={list.page} pageSize={TASK_PAGE_SIZE} total={list.counts[state]} />
                </>
              ) : (
                <Card>
                  <CardBody>
                    <EmptyState size="sm" icon={<ListTodo aria-hidden />} title={t.noneTitle(terms.taskFilter[state])} description={terms.taskFilterEmpty[state]} />
                  </CardBody>
                </Card>
              )
            }
            panel={<TaskPanel key={shown.id} task={shown} options={options} back={back} today={list.today} />}
          />
        ) : (
          <Card>
            <CardBody>
              <EmptyState
                icon={<ListTodo aria-hidden />}
                title={t.noneTitle(terms.taskFilter[state])}
                description={terms.taskFilterEmpty[state]}
                actions={f.assignee || f.client ? <Link href={href({ assignee: undefined, client: undefined, page: undefined })} className="btn">{t.clearFilters}</Link> : undefined}
              />
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
