"use client";

import { PageNote } from "@tendline/ui/page-note";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertDescription, Button } from "@wizeworks/silicaui-react";
import type { Task, TaskOptions } from "@tendline/contracts";
import { ChevronLeft, MessagesSquare } from "@tendline/ui/icons";
import { MoreMenu } from "@tendline/ui/more-menu";
import { ChangeDay, daysLate, DoneFoot, otherPerson, TaskDueBadge, TaskFacts, TaskHeader, TaskNote, TaskPane, taskClientName, taskTitle, type TaskFact } from "@tendline/ui/tasks";
import { SidePanelBody } from "@tendline/ui/side-panel";
import { useWords } from "@/components/lang";
import { ViewPanel } from "@/components/view-panel";
import { messagePerson, moveTask } from "./actions";
import { CrisisTaskDialog, RemoveTask } from "./dialogs";

const LINK = "link link-hover font-semibold text-primary";
const firstName = (name: string) => name.split(" ")[0]!;

/**
 * TASK-01 to TASK-03 (D-137): one task beside the list, the same parts as the consultant app. What it asks and
 * by when; Change day, Write to the person at the other end, and More (Edit, Remove); who it is from and for, the
 * individual, what it came from; Mark done at its foot. `back`: the list with its filters, never a name.
 */
export function TaskPanel({ task, options, back, me, today, beside = false }: { task: Task; options: TaskOptions | null; back: string; me: string | null; today: string; /** In the side panel of another page (D-152), not on Tasks. */ beside?: boolean }) {
  const { lang, t: words, terms, f } = useWords();
  const w = words.taskView;
  const t = words.work.tasks;
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const client = taskClientName(task, w);
  const mine = task.assignee.id === me;
  const own = !!me && task.createdBy?.id === me;
  const other = me ? otherPerson(task, me) : null;
  const late = task.done ? 0 : daysLate(task.dueOn, today);
  const query = back.includes("?") ? back.slice(back.indexOf("?")) : "";
  const badge = task.done ? <TaskDueBadge tone="done" text={w.doneState} /> : late ? <TaskDueBadge tone="late" text={w.daysLate(late)} /> : task.dueOn === today && <TaskDueBadge tone="today" text={w.dueToday} />;
  const line = task.done ? f.label(f.dayTime(task.done.at, today)) : late ? w.wasDue(f.longDay(task.dueOn)) : w.due(f.longDay(task.dueOn));
  const from: TaskFact = task.createdBy
    ? { label: w.from, value: task.createdBy.id === me ? w.you : task.createdBy.name, sub: w.gaveIt(f.longDay(task.createdAt.day)) }
    : { label: w.from, value: w.crisisCall };
  const call = task.crisisCall;
  const facts: TaskFact[] = [
    ...(mine ? [from, { label: w.forLabel, value: w.you }] : [{ label: w.forLabel, value: task.assignee.name, sub: task.done ? t.doneBy(f.label(f.dayTime(task.done.at, today)), task.done.by) : w.notDoneYet }, from]),
    ...(client ? [{ label: w.client, value: task.client?.named ? <Link href={`/individuals/${task.client.id}`} className={LINK}>{client}</Link> : client }] : []),
    ...(call ? [{ label: w.madeFrom, value: <Link href={`/individuals/${call.clientId}/crisis-calls?call=${call.id}#call`} className={LINK}>{t.openCall}</Link>, sub: f.label(f.dayTime(call.at, today)) }] : []),
    ...(task.incident ? [{ label: w.madeFrom, value: <Link href={`/incidents/${task.incident.id}`} className={LINK}>{t.openIncident}</Link> }] : []),
    { label: w.repeats, value: terms.taskRepeat[task.repeat] },
  ];
  const editable = task.can.edit && !task.done && options;
  const more = [
    ...(editable ? [{ label: w.edit, onSelect: () => (task.fromCrisisCall ? setEditing(true) : router.push(`/tasks/${task.id}/edit${query}`)) }] : []),
    ...(task.can.remove ? [{ label: w.remove, onSelect: () => setRemoving(true), danger: true }] : []),
  ];
  const actions = (
    <>
      {mine && !own && task.can.edit && !task.done && (
        <ChangeDay
          dueOn={task.dueOn}
          today={today}
          lang={lang}
          save={(day) => moveTask(task.id, day)}
          words={{ changeDay: w.changeDay, newDay: w.newDay, pickDay: w.pickDay, day: w.day }}
          {...(task.createdBy ? { tells: w.tellsMaker(firstName(task.createdBy.name)) } : {})}
        />
      )}
      {other && (
        <Button aria-label={w.writeTo(firstName(other.name))} onClick={() => void messagePerson(other.id).then(setRefused)}>
          <MessagesSquare aria-hidden />
          {w.write}
        </Button>
      )}
      <MoreMenu label={w.more} items={more} />
      {refused && (
        <PageNote color="error" role="alert" className="order-last basis-full">
          <AlertDescription>{refused}</AlertDescription>
        </PageNote>
      )}
    </>
  );
  const rest = (
    <>
      {task.notes && <TaskNote>{task.notes}</TaskNote>}
      {task.done?.note && <TaskNote label={w.doneNoteLabel}>{task.done.note}</TaskNote>}
      <TaskFacts facts={facts} />
    </>
  );
  const foot = task.can.finish && !task.done && (
    // Beside another page the task stays, and says it is done.
    <DoneFoot task={task} words={{ label: w.doneNoteLabel, optional: w.optional, hint: w.doneNoteHint, markDone: w.markDone, marking: w.marking }} {...(beside ? {} : { after: () => router.push(back) })} />
  );
  return (
    <>
      {beside ? (
        <ViewPanel path={`/tasks/${task.id}`} back={back} title={taskTitle(task, w)} badge={badge} sub={line}>
          <SidePanelBody>
            <div className="flex flex-wrap gap-2">{actions}</div>
            {rest}
          </SidePanelBody>
          {foot && <div className="shrink-0 border-t border-base-300 bg-base-200 px-4 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:px-6">{foot}</div>}
        </ViewPanel>
      ) : (
      <TaskPane
        header={
          <TaskHeader
            title={taskTitle(task, w)}
            badge={badge}
            line={line}
            back={
              <Link href={back} className="btn btn-ghost btn-sm -ms-2">
                <ChevronLeft aria-hidden />
                {w.title}
              </Link>
            }
            actions={actions}
          />
        }
        foot={foot}
      >
        {rest}
      </TaskPane>
      )}
      {editable && task.fromCrisisCall && <CrisisTaskDialog task={task} options={options} open={editing} onOpenChange={setEditing} />}
      {task.can.remove && <RemoveTask id={task.id} back={back} open={removing} onOpenChange={setRemoving} />}
    </>
  );
}
