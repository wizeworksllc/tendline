import Link from "next/link";
import { Card, CardBody, EmptyState, List, ListRow } from "@wizeworks/silicaui-react";
import { MY_TASK_TABS, type MyTaskTab } from "@tendline/contracts";
import { ChevronRight, ListTodo } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { LinkTabs } from "@/components/link-tabs";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { getMyTasks } from "./data";
import { TASK_TONE, taskClient } from "./tone";

export async function generateMetadata() {
  return { title: (await getWords()).t.tasks.title };
}

/**
 * TASK-04: My tasks in the consultant app, soonest due first: to do, done, and the ones this person gave someone else. Each row opens the task (D-64).
 * CLIENT-01: the API names a client in full or by initials, by who is reading.
 */
export default async function MyTasksPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const asked = (await searchParams).tab;
  const tab: MyTaskTab = MY_TASK_TABS.find((x) => x === asked) ?? "todo";
  const [list, { t, terms, f }] = await Promise.all([getMyTasks(tab), getWords()]);
  const w = t.tasks;
  return (
    <>
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>
        <LinkTabs label={w.tabs} tabs={MY_TASK_TABS.map((x) => ({ label: w.tab[x], href: x === "todo" ? "/tasks" : `/tasks?tab=${x}`, current: x === tab }))} />
        {list.items.length ? (
            <Card className="overflow-hidden">
              <CardBody className="p-0">
                <List aria-label={w.title}>
                  {list.items.map((task) => {
                    const client = taskClient(task, w.hiddenClient);
                    return (
                      <ListRow key={task.id} className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <Link href={`/tasks/${task.id}`} className="row-link font-semibold text-base-content no-underline">
                            {task.fromCrisisCall ? w.crisisFollowUp : task.title}
                          </Link>
                          <span className="text-sm text-secondary">{[w.due(f.shortDay(task.dueOn)), client, tab === "made" && task.assignee.name].filter(Boolean).join(" · ")}</span>
                        </span>
                        <StateLabel text={terms.taskState[task.state]} tone={TASK_TONE[task.state]} />
                        <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                      </ListRow>
                    );
                  })}
                </List>
              </CardBody>
            </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<ListTodo aria-hidden />} title={w.noneIn[tab]} description={w.noneTextIn[tab]} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
