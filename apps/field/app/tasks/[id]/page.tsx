import { Card, CardBody, EmptyState, Heading, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import { nextTaskDue } from "@tendline/contracts";
import { ListTodo } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { StateLabel } from "@/components/state-label";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { getTask } from "../data";
import { TASK_TONE, taskClient } from "../tone";
import { DoneForm } from "./done-footer";

export async function generateMetadata() {
  return { title: (await getWords()).t.tasks.title };
}

/**
 * TASK-01 to TASK-03: one task, what it asks and by when, and Mark done.
 * A notice about a task opens here; the address holds only the task's id.
 */
export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [task, today, { t, terms, f }] = await Promise.all([getTask(id), readerToday(), getWords()]);
  const w = t.tasks;
  const bar = <AppBar start={<BackLink href="/tasks" label={w.backToTasks} />} title={w.title} />;
  if (!task) {
    return (
      <>
        {bar}
        <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl lg:pb-12`}>
          <Card>
            <CardBody>
              <EmptyState icon={<ListTodo aria-hidden />} title={w.notFound} description={w.notFoundText} />
            </CardBody>
          </Card>
        </main>
      </>
    );
  }
  const client = taskClient(task, w.hiddenClient);
  const next = nextTaskDue(task.dueOn, task.repeat);
  const rows: [string, string][] = [
    [w.from, task.createdBy?.name ?? w.crisisFollowUp],
    ...(client ? ([[w.client, client]] as [string, string][]) : []),
    [w.repeats, terms.taskRepeat[task.repeat]],
  ];
  return (
    <>
      {bar}
      <main className={`${PAGE} flex flex-1 flex-col gap-4 md:max-w-3xl md:gap-5 ${task.can.finish && !task.done ? "" : "pb-28 lg:pb-12"}`}>
        <header className="flex flex-col gap-2">
          <Heading level={2} size={4}>{task.fromCrisisCall ? w.crisisFollowUp : task.title}</Heading>
          <div className="flex flex-wrap items-center gap-2">
            <StateLabel text={terms.taskState[task.state]} tone={TASK_TONE[task.state]} />
            <span className="text-sm text-secondary">{task.done ? w.doneOn(f.dayTime(task.done.at, today)) : w.due(f.longDay(task.dueOn))}</span>
          </div>
        </header>
        {task.notes && (
          <Card>
            <CardBody className="gap-1">
              <span className="text-sm font-semibold">{w.notes}</span>
              <p className="whitespace-pre-line">{task.notes}</p>
            </CardBody>
          </Card>
        )}
        <Card>
          <CardBody>
            <MetadataList layout="stack">
              {rows.map(([label, value]) => (
                <MetadataItem key={label} label={label}>{value}</MetadataItem>
              ))}
            </MetadataList>
          </CardBody>
        </Card>
        {task.can.finish && !task.done && <DoneForm id={task.id} next={next ? f.shortDay(next) : null} />}
      </main>
    </>
  );
}
