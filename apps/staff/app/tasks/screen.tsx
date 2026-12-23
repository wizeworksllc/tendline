import Link from "next/link";
import { TASK_LIST_QUERY, TASK_PAGE_SIZE, TASK_TABS, type TaskQuery, type TaskTab } from "@tendline/contracts";
import { ListTodo, Plus } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { TasksEmpty, TasksFrame, taskRows } from "@tendline/ui/tasks";
import { Pager } from "@/components/pager";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { getTask, listTasks, myTaskCounts, taskOptions } from "./data";
import { TaskFilters } from "./filters";
import { TaskPanel } from "./task-panel";
import { TaskRows } from "./task-rows";

/** What the API is asked for each Show choice. */
const ASK: Record<TaskTab, TaskQuery> = { todo: { view: "mine" }, done: { view: "mine", state: "done" }, made: { view: "made" }, mine: { view: "both", state: "all" }, all: { view: "all", state: "all" } };

/**
 * TASK-04 (D-137): the reader's tasks, the ones they gave, the ones they finished, all of those together and (Owner and Operations)
 * everyone's, with one task open beside the list. /tasks and /tasks/[id] share it; the id is the open task. A
 * task opened from a notice shows even when the list's choice leaves it out. The same parts as the consultant
 * app (canvas page "All apps: Tasks"): from 1024 px the page fills the window, the tasks under when they are
 * due at the left, the open one at the right with Mark done at its foot.
 */
export async function TasksScreen({ raw, chosenId }: { raw: Record<string, string | undefined>; chosenId?: string }) {
  const asked = Object.fromEntries(TASK_LIST_QUERY.map((k) => [k, raw[k] || undefined])) as Partial<Record<(typeof TASK_LIST_QUERY)[number], string>>;
  const [user, { t: words, terms, f }] = await Promise.all([currentUser(), getWords()]);
  const roles = user?.roles ?? [];
  const tabs = TASK_TABS.filter((x) => x !== "all" || roles.includes("owner") || roles.includes("operations"));
  const tab = tabs.find((x) => x === asked.tab) ?? "todo";
  const all = tab === "all";
  // D-139: these two choices hold open and done tasks together.
  const whole = all || tab === "mine";
  const [list, options, counts, chosen] = await Promise.all([
    listTasks({ ...ASK[tab], ...(all ? { assignee: asked.assignee, client: asked.client } : {}), page: asked.page }),
    taskOptions(),
    myTaskCounts(),
    chosenId ? getTask(chosenId) : Promise.resolve(null),
  ]);
  const w = words.taskView;
  const me = user?.id ?? "";

  const query = new URLSearchParams(Object.entries({ ...asked, ...(all ? {} : { assignee: undefined, client: undefined }) }).filter(([, v]) => v) as [string, string][]).toString();
  const back = `/tasks${query ? `?${query}` : ""}`;
  const open = !!chosenId;
  // From 1024 px the first task shows until one is chosen; below that only a chosen one shows.
  const shown = chosen ?? (open ? null : (list.items[0] ?? null));
  const groups = taskRows(list.items, { me, today: list.today, f, w, repeats: terms.taskRepeat, mixed: whole });
  const markOne = Object.fromEntries(groups.flatMap((g) => g.rows.filter((r) => r.doable).map((r) => [r.id, w.markOne(r.title)])));
  const due = [counts.overdue > 0 && w.overdueCount(counts.overdue), counts.dueToday > 0 && w.todayCount(counts.dueToday)].filter(Boolean).join(", ");
  const lede = tab === "todo" ? (due ? `${due}.` : `${w.nothingDue}.`) : tab === "made" ? w.madeLede(list.counts.not_done, list.counts.overdue) : tab === "done" ? w.doneLede : tab === "mine" ? w.mineLede : w.allLede;
  const filtered = !!(asked.assignee || asked.client) && all;
  // D-131: six fields, so New task is a page of its own. The list's choice goes along, to come back to it.
  const add = (
    <Link href={`/tasks/new${query ? `?${query}` : ""}`} className="btn btn-primary">
      <Plus aria-hidden />
      {w.newTask}
    </Link>
  );

  return (
    <div data-fill-screen="" className="flex flex-col gap-page lg:h-full">
      <div className={open ? "max-lg:hidden" : undefined}>
        <PageHeader title={w.title} description={lede} actions={add} />
      </div>
      <TasksFrame
        chosen={open}
        list={
          <TaskRows
            groups={groups}
            chosenId={shown?.id ?? null}
            query={query}
            words={{ tasks: w.title, find: w.find, noMatch: w.noSearchMatch, clearSearch: w.clearSearch, markDone: w.markDone, markOne }}
            undoLabel={w.undo}
            toolbar={<TaskFilters tabs={tabs.map((x) => ({ value: x, label: w.tab[x], ...(x === "todo" ? { count: counts.open } : x === "made" ? { count: counts.given } : {}) }))} tab={tab} options={all ? options : null} />}
            footer={<Pager page={list.page} pageSize={TASK_PAGE_SIZE} total={list.counts[whole ? "all" : tab === "done" ? "done" : "not_done"]} />}
            empty={
              <TasksEmpty
                icon={<ListTodo />}
                title={w.noneIn[tab]}
                text={w.noneTextIn[tab]}
                action={filtered ? <Link href={`/tasks?tab=all`} className="btn">{words.work.tasks.clearFilters}</Link> : undefined}
              />
            }
          />
        }
        task={
          shown ? (
            <TaskPanel key={shown.id} task={shown} options={options} back={back} me={user?.id ?? null} today={list.today} />
          ) : open ? (
            <TasksEmpty icon={<ListTodo />} title={w.notFound} text={w.notFoundText} />
          ) : null
        }
      />
    </div>
  );
}
