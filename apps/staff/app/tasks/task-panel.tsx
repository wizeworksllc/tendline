"use client";

import Link from "next/link";
import { nextTaskDue, type Task, type TaskOptions } from "@tendline/contracts";
import { Definitions, Muted } from "@/components/definitions";
import { SidePanel, SidePanelHeader } from "@/components/list-and-panel";
import { StateLabel } from "@/components/state-label";
import { useWords } from "@/components/lang";
import { CrisisTaskDialog, DoneDialog, RemoveTask } from "./dialogs";
import { TASK_TONE, useTaskClient, useTaskTitle } from "./tasks-table";

/**
 * TASK-01 to TASK-03: one task beside the list. What it is, who it is for and from,
 * the client, when it is due and how it repeats; Mark done stays in view.
 */
export function TaskPanel({ task, options, back, today }: { task: Task; options: TaskOptions | null; back: string; today: string }) {
  const { t: words, terms, f } = useWords();
  const t = words.work.tasks;
  const title = useTaskTitle()(task);
  const client = useTaskClient()(task);
  const next = nextTaskDue(task.dueOn, task.repeat);
  const call = task.crisisCall;
  const editable = task.can.edit && options;
  return (
    <SidePanel
      back={back}
      backLabel={t.back}
      footer={
        task.done || !(task.can.finish || editable || task.can.remove) ? undefined : (
          <>
            {task.can.finish && <DoneDialog task={task} next={next ? f.dateShort(next) : null} />}
            {editable &&
              (task.fromCrisisCall ? (
                <CrisisTaskDialog task={task} options={options} />
              ) : (
                // The list's filters only (`back` is /tasks?…), never a name.
                <Link href={`/tasks/${task.id}/edit${back.includes("?") ? back.slice(back.indexOf("?")) : ""}`} className="btn">{t.edit}</Link>
              ))}
            {task.can.remove && <RemoveTask id={task.id} back={back} />}
          </>
        )
      }
    >
      <SidePanelHeader id="task-title" title={title} aside={<StateLabel text={terms.taskState[task.state]} tone={TASK_TONE[task.state]} />}>
        <span className="text-sm text-secondary">{task.createdBy ? t.from(task.createdBy.name) : t.crisisFollowUp}</span>
      </SidePanelHeader>
      {task.notes ? <p className="whitespace-pre-line">{task.notes}</p> : <p className="text-secondary">{t.noNotes}</p>}
      <Definitions
        rows={[
          [t.person, task.assignee.name],
          [t.due, f.date(task.dueOn)],
          [t.repeats, terms.taskRepeat[task.repeat]],
          [t.client, client ?? <Muted>{t.noClient}</Muted>],
          [t.made, f.label(f.dayTime(task.createdAt, today))],
          ...(task.done
            ? ([
                [t.done, t.doneBy(f.label(f.dayTime(task.done.at, today)), task.done.by)],
                ...(task.done.note ? [[t.note, <span key="note" className="whitespace-pre-line">{task.done.note}</span>]] : []),
              ] as [string, React.ReactNode][])
            : []),
        ]}
      />
      {task.incident && (
        <Link href={`/incidents/${task.incident.id}`} className="btn self-start">
          {t.openIncident}
        </Link>
      )}
      {call && (
        <Link href={`/individuals/${call.clientId}/crisis-calls?call=${call.id}#call`} className="btn self-start">
          {t.openCall}
        </Link>
      )}
    </SidePanel>
  );
}
