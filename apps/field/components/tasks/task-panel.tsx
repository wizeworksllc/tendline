"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Task } from "@tendline/contracts";
import { daysLate, DoneFoot, TaskDueBadge, TaskFacts, TaskHeader, TaskNote, TaskPane, taskTitle, type TaskFact } from "@tendline/ui/tasks";
import { kindName } from "@/app/incidents/kind";
import { SidePanelBody } from "@tendline/ui/side-panel";
import { useWords } from "@/components/lang";
import { ViewPanel } from "@/components/view-panel";
import { taskClient } from "@/lib/task-client";
import { TaskActions } from "./task-actions";

const LINK = "link link-hover font-semibold text-primary";

/**
 * TASK-01 to TASK-03 (D-137): one task: what it asks and by when, who it is from, what it is about, and Mark
 * done at its foot. From 1024 px it sits beside the list; under that it is the screen. `back`: its list.
 */
export function TaskPanel({ task, me, today, back, beside = false }: { task: Task; me: string; today: string; back: string; /** In the side panel of another page (D-152), not on Tasks. */ beside?: boolean }) {
  const { lang, t, terms, f } = useWords();
  const w = t.tasks;
  const router = useRouter();
  const client = taskClient(task, w.hiddenClient);
  const given = f.longDay(task.createdAt.day);
  const mine = task.assignee.id === me;
  const late = task.done ? 0 : daysLate(task.dueOn, today);
  const badge = task.done ? (
    <TaskDueBadge tone="done" text={w.doneState} />
  ) : late ? (
    <TaskDueBadge tone="late" text={w.daysLate(late)} />
  ) : (
    task.dueOn === today && <TaskDueBadge tone="today" text={w.dueToday} />
  );
  const line = task.done ? f.label(f.dayTime(task.done.at, today)) : late ? w.wasDue(f.longDay(task.dueOn)) : w.due(f.longDay(task.dueOn));
  const from: TaskFact = task.createdBy
    ? { label: w.from, value: task.createdBy.id === me ? w.you : task.createdBy.name, sub: w.gaveIt(given) }
    : { label: w.from, value: w.crisisCall };
  const facts: TaskFact[] = [
    ...(mine ? [from, { label: w.forLabel, value: w.you }] : [{ label: w.forLabel, value: task.assignee.name, sub: task.done ? w.doneState : w.notDoneYet }, from]),
    ...(client ? [{ label: w.client, value: task.client?.named ? <Link href={`/individuals/${task.client.id}`} className={LINK}>{client}</Link> : client }] : []),
    ...(task.crisisCall ? [{ label: w.madeFrom, value: f.label(f.dayTime(task.crisisCall.at, today)), sub: terms.crisisOutcome[task.crisisCall.outcome] }] : []),
    ...(task.incident
      ? [{ label: w.madeFrom, value: <Link href={`/incidents/${task.incident.id}`} className={LINK}>{w.openIncident}</Link>, sub: `${kindName(task.incident.kind, lang, terms)} · ${f.dayTime(task.incident.at, today)}` }]
      : []),
    { label: w.repeats, value: terms.taskRepeat[task.repeat] },
  ];
  const doable = mine && task.can.finish && !task.done;
  const actions = <TaskActions task={task} me={me} today={today} back={back} />;
  const rest = (
    <>
      {task.notes && <TaskNote>{task.notes}</TaskNote>}
      {task.done?.note && <TaskNote label={w.doneNoteLabel}>{task.done.note}</TaskNote>}
      <TaskFacts facts={facts} />
    </>
  );
  const foot = doable && (
    // Beside another page the task stays, and says it is done.
    <DoneFoot task={task} words={{ label: w.doneNoteLabel, optional: t.optional, hint: w.doneNoteHint, markDone: w.markDone, marking: w.marking }} {...(beside ? {} : { after: () => router.push(back) })} />
  );
  if (beside) {
    return (
      <ViewPanel path={`/tasks/${task.id}`} back={back} title={taskTitle(task, w)} badge={badge} sub={line}>
        <SidePanelBody>
          <div className="flex flex-wrap gap-2 empty:hidden">{actions}</div>
          {rest}
        </SidePanelBody>
        {foot && <div className="shrink-0 border-t border-base-300 bg-base-200 px-4 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:px-6">{foot}</div>}
      </ViewPanel>
    );
  }
  return (
    <TaskPane header={<TaskHeader title={taskTitle(task, w)} badge={badge} line={line} actions={actions} />} foot={foot}>
      {rest}
    </TaskPane>
  );
}
