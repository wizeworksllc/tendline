import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { MY_TASK_TABS, TASK_PAGE_SIZE, type MyTaskTab } from "@tendline/contracts";
import { ListTodo } from "@tendline/ui/icons";
import { getMyTasks, getMyTaskTabs, getTask } from "@/app/tasks/data";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { IndexFilters } from "@/components/index-filters";
import { Pager } from "@/components/pager";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { listHref, tabOf } from "@/lib/tasks";
import { readerToday } from "@/lib/zone";
import { DoneBar } from "./done-bar";
import { TaskList } from "./task-list";
import { TaskPanel } from "./task-panel";
import { NewTask } from "./task-sheet";

/** The page of a long list, from the address. */
export const pageOf = (page: string | undefined) => Math.max(1, Number.parseInt(page ?? "1", 10) || 1);

/**
 * TASK-01 to TASK-04 (D-98): the tasks and, from 1280 px, the open one beside
 * them: the one asked for (`id`), or the first. Under 1280 px the list and the
 * task are two screens. A task's own address opens the choice it is on.
 * D-131, the index page standard: the line of what is due, then one filter, Which tasks (To do, Done, Given
 * by me, kept as `?tab=`), the list and its pager. A list, not a table: the open task sits beside it.
 */
export async function TasksScreen({ id, tab: asked, page }: { id?: string; tab?: MyTaskTab; page: number }) {
  const [me, today, words, counts, chosen] = await Promise.all([signedIn(), readerToday(), getWords(), getMyTaskTabs(), id ? getTask(id) : null]);
  const tab = asked ?? (chosen ? tabOf(chosen, me.id) : "todo");
  const list = await getMyTasks(tab, page);
  const w = words.t.tasks;
  const alone = id !== undefined;
  const open = alone ? chosen : (list.items[0] ?? null);
  const back = listHref(tab, page);
  // Under 1280 px a task's own screen leaves the list out.
  const listOnly = alone ? "max-xl:hidden" : "";
  const due = [counts.overdue > 0 && w.overdueCount(counts.overdue), counts.dueToday > 0 && w.todayCount(counts.dueToday)].filter(Boolean).join(", ");
  return (
    <>
      <AppBar
        {...(alone ? { start: <span className="xl:hidden"><BackLink href={back} label={w.backToTasks} /></span> } : {})}
        title={
          alone ? (
            <>
              <span className="xl:hidden">{w.one}</span>
              <span className="max-xl:hidden">{w.title}</span>
            </>
          ) : (
            w.title
          )
        }
        end={<span className={listOnly}><NewTask me={me.id} today={today} /></span>}
        sync
      />
      <main className={`${PAGE} flex flex-1 flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <div className={`flex flex-col gap-3 ${listOnly}`}>
          <p className="text-secondary">{due || w.nothingDue}</p>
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
                options: MY_TASK_TABS.map((x) => ({ value: x, label: w.tab[x], ...(x === "done" ? {} : { count: x === "todo" ? counts.open : counts.given }) })),
              },
            ]}
          />
        </div>
        <div className={`contents ${listOnly}`}>
          <DoneBar />
        </div>
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(24rem,1fr)]">
          <div className={`flex min-w-0 flex-col gap-4 ${listOnly}`}>
            <TaskList tasks={list.items} tab={tab} page={page} me={me.id} today={today} shown={open?.id ?? null} words={words} />
            <Pager page={list.page} pageSize={TASK_PAGE_SIZE} total={tab === "done" ? list.counts.done : list.counts.not_done} />
          </div>
          {open ? (
            <section aria-label={w.one} className={`min-w-0 ${alone ? "" : "max-xl:hidden"}`}>
              <TaskPanel key={open.id} task={open} me={me.id} today={today} back={back} alone={alone} />
            </section>
          ) : (
            alone && (
              <Card>
                <CardBody>
                  <EmptyState icon={<ListTodo aria-hidden />} title={w.notFound} description={w.notFoundText} />
                </CardBody>
              </Card>
            )
          )}
        </div>
      </main>
    </>
  );
}
