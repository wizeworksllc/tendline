import { MY_TASK_TABS, TASK_SORT_START, TASK_SORTS, listSort, type MyTaskTab } from "@tendline/contracts";
import { ListTodo } from "@tendline/ui/icons";
import { ListSearch } from "@tendline/ui/list-rows";
import { TasksEmpty, TasksFrame, taskPage } from "@tendline/ui/tasks";
import { getMyTasks, getMyTaskTabs, getTask } from "@/app/tasks/data";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { IndexFilters } from "@/components/list-parts";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { taskClient } from "@/lib/task-client";
import { listHref, tabOf, type TaskPlace } from "@/lib/tasks";
import { readerToday } from "@/lib/zone";
import { TaskRows } from "./task-list";
import { TaskPanel } from "./task-panel";
import { NewTask } from "./task-sheet";
import { BAR_ACTIONS } from "@/lib/title";

/**
 * TASK-01 to TASK-04 (D-98, D-137): the tasks and, from 1024 px, the open one beside them: the one asked for
 * (`id`), or the first. Below 1024 px the list and the task are two screens. A task's own address opens the
 * choice it is on. The same parts as the office app (canvas page "All apps: Tasks"): the page fills the window,
 * one search bar over both (D-159) with To do, Done, Given by me and All my tasks, kept as `?tab=`, the tasks under when they are due.
 */
export async function TasksScreen({ id, tab: asked, place }: { id?: string; tab?: MyTaskTab; place: TaskPlace }) {
  const [me, today, { t, f, terms }, counts, chosen] = await Promise.all([signedIn(), readerToday(), getWords(), getMyTaskTabs(), id ? getTask(id) : null]);
  const tab = asked ?? (chosen ? tabOf(chosen, me.id) : "todo");
  const list = await getMyTasks(tab, place);
  const w = t.tasks;
  const alone = id !== undefined;
  const open = alone ? chosen : (list.items[0] ?? null);
  const back = listHref(tab, place);
  // The headings say when a task is due, so they show only in the order of the due days.
  const sort = listSort(place.sort, TASK_SORTS, TASK_SORT_START);
  const rows = taskPage(list, { me: me.id, today, f, w, repeats: terms.taskRepeat, mixed: tab === "mine", grouped: sort.key === "due" && !sort.down, clientName: (task) => taskClient(task, w.hiddenClient) });
  const due = [counts.overdue > 0 && w.overdueCount(counts.overdue), counts.dueToday > 0 && w.todayCount(counts.dueToday)].filter(Boolean).join(", ");
  const lede = tab === "todo" ? due || w.nothingDue : tab === "made" ? w.madeLede(list.counts.not_done, list.counts.overdue) : tab === "mine" ? w.mineLede : w.doneLede;
  return (
    <ListSearch>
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
        <div className={alone ? "max-lg:hidden" : ""}>
          <IndexFilters
            path="/tasks"
            filters={[
              {
                key: "tab",
                label: w.tabs,
                icon: "show",
                menu: true,
                // A task's own address has no tab: the bar shows the one the task is on.
                start: asked ? "todo" : tab,
                options: MY_TASK_TABS.map((x) => ({ value: x, label: w.tab[x], ...(x === "todo" ? { count: counts.open } : x === "made" ? { count: counts.given } : {}) })),
              },
            ]}
            sorts={{
              columns: [
                { key: "due", label: w.sortDue, holds: "date" },
                { key: "title", label: w.one, holds: "text" },
                { key: "person", label: w.sortPerson, holds: "text" },
              ],
              start: TASK_SORT_START,
            }}
            find="findTask"
          />
        </div>
        <TasksFrame
          chosen={alone}
          list={
            <TaskRows
              rows={rows}
              tab={tab}
              place={place}
              chosenId={open?.id ?? null}
              words={{ tasks: w.title, noMatch: w.noSearchMatch, searching: w.searching, clearSearch: w.clearSearch, markDone: w.markDone }}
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
    </ListSearch>
  );
}
