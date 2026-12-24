import { MY_TASK_TABS, TASK_PAGE_SIZE, type MyTaskTab } from "@tendline/contracts";
import { ListTodo } from "@tendline/ui/icons";
import { TasksEmpty, TasksFrame, taskRows } from "@tendline/ui/tasks";
import { getMyTasks, getMyTaskTabs, getTask } from "@/app/tasks/data";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { IndexFilters } from "@/components/index-filters";
import { Pager } from "@/components/pager";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { taskClient } from "@/lib/task-client";
import { listHref, tabOf } from "@/lib/tasks";
import { readerToday } from "@/lib/zone";
import { TaskRows } from "./task-list";
import { TaskPanel } from "./task-panel";
import { NewTask } from "./task-sheet";
import { BAR_ACTIONS } from "@/lib/title";

/** The page of a long list, from the address. */
export const pageOf = (page: string | undefined) => Math.max(1, Number.parseInt(page ?? "1", 10) || 1);

/**
 * TASK-01 to TASK-04 (D-98, D-137): the tasks and, from 1024 px, the open one beside them: the one asked for
 * (`id`), or the first. Below 1024 px the list and the task are two screens. A task's own address opens the
 * choice it is on. The same parts as the office app (canvas page "All apps: Tasks"): the page fills the window,
 * one Show menu (To do, Done, Given by me, All my tasks, kept as `?tab=`), a find box, the tasks under when they are due.
 */
export async function TasksScreen({ id, tab: asked, page }: { id?: string; tab?: MyTaskTab; page: number }) {
  const [me, today, { t, f, terms }, counts, chosen] = await Promise.all([signedIn(), readerToday(), getWords(), getMyTaskTabs(), id ? getTask(id) : null]);
  const tab = asked ?? (chosen ? tabOf(chosen, me.id) : "todo");
  const list = await getMyTasks(tab, page);
  const w = t.tasks;
  const alone = id !== undefined;
  const open = alone ? chosen : (list.items[0] ?? null);
  const back = listHref(tab, page);
  const groups = taskRows(list.items, { me: me.id, today, f, w, repeats: terms.taskRepeat, mixed: tab === "mine", clientName: (task) => taskClient(task, w.hiddenClient) });
  const due = [counts.overdue > 0 && w.overdueCount(counts.overdue), counts.dueToday > 0 && w.todayCount(counts.dueToday)].filter(Boolean).join(", ");
  const lede = tab === "todo" ? due || w.nothingDue : tab === "made" ? w.madeLede(list.counts.not_done, list.counts.overdue) : tab === "mine" ? w.mineLede : w.doneLede;
  const markOne = Object.fromEntries(groups.flatMap((g) => g.rows.filter((r) => r.doable).map((r) => [r.id, w.markOne(r.title)])));
  return (
    <>
      <AppBar
        {...(alone ? { start: <span className="lg:hidden"><BackLink href={back} label={w.backToTasks} /></span> } : {})}
        title={
          alone ? (
            <>
              <span className="lg:hidden">{w.one}</span>
              <span className="max-lg:hidden">{w.title}</span>
            </>
          ) : (
            w.title
          )
        }
        end={<span className={`${BAR_ACTIONS} ${alone ? "max-lg:hidden" : ""}`}><NewTask me={me.id} today={today} /></span>}
        sync
      />
      <main data-fill-screen="" className={`${PAGE} flex min-h-0 flex-1 flex-col gap-page pb-28 lg:pb-0`}>
        <PageLede className={alone ? "max-lg:hidden" : ""}>{lede}</PageLede>
        <TasksFrame
          chosen={alone}
          list={
            <TaskRows
              groups={groups}
              chosenId={open?.id ?? null}
              page={page}
              words={{ tasks: w.title, find: w.find, noMatch: w.noSearchMatch, clearSearch: w.clearSearch, markDone: w.markDone, markOne }}
              undoLabel={w.undo}
              toolbar={
                <IndexFilters
                  path="/tasks"
                  title={w.title}
                  filters={[
                    {
                      key: "tab",
                      label: w.tabs,
                      place: "row",
                      // A task's own address has no tab: the select shows the one the task is on.
                      start: asked ? "todo" : tab,
                      options: MY_TASK_TABS.map((x) => ({ value: x, label: w.tab[x], ...(x === "todo" ? { count: counts.open } : x === "made" ? { count: counts.given } : {}) })),
                    },
                  ]}
                />
              }
              footer={<Pager page={list.page} pageSize={TASK_PAGE_SIZE} total={list.counts[tab === "mine" ? "all" : tab === "done" ? "done" : "not_done"]} />}
              empty={<TasksEmpty icon={<ListTodo />} title={w.noneIn[tab]} text={w.noneTextIn[tab]} />}
            />
          }
          task={
            open ? (
              <TaskPanel key={open.id} task={open} me={me.id} today={today} back={back} />
            ) : alone ? (
              <TasksEmpty icon={<ListTodo />} title={w.notFound} text={w.notFoundText} />
            ) : null
          }
        />
      </main>
    </>
  );
}
