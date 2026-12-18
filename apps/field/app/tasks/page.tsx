import Link from "next/link";
import { Card, CardBody, EmptyState, List, ListRow } from "@wizeworks/silicaui-react";
import { ChevronRight, ListTodo } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { getMyTasks } from "./data";
import { TASK_TONE, taskClient } from "./tone";

export async function generateMetadata() {
  return { title: (await getWords()).t.tasks.title };
}

/**
 * TASK-04: My tasks in the consultant app, soonest due first. Each row opens the task (D-64).
 * CLIENT-01: the API names a client in full or by initials, by who is reading.
 */
export default async function MyTasksPage() {
  const [list, { t, terms, f }] = await Promise.all([getMyTasks(), getWords()]);
  const w = t.tasks;
  return (
    <>
      <AppBar start={<BackLink href="/me" label={w.backToMe} />} title={w.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        {list.items.length ? (
          <>
            <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>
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
                          <span className="text-sm text-secondary">{[w.due(f.shortDay(task.dueOn)), client].filter(Boolean).join(" · ")}</span>
                        </span>
                        <StateLabel text={terms.taskState[task.state]} tone={TASK_TONE[task.state]} />
                        <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                      </ListRow>
                    );
                  })}
                </List>
              </CardBody>
            </Card>
          </>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<ListTodo aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
