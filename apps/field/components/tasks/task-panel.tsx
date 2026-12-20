"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Alert, AlertDescription, Button, Card, CardBody, Field, FieldControl, FieldLabel, Heading, MetadataItem, MetadataList, Textarea } from "@wizeworks/silicaui-react";
import { nextTaskDue, TASK_MAX, type Task } from "@tendline/contracts";
import { Check } from "@tendline/ui/icons";
import { kindName } from "@/app/incidents/kind";
import { ActionFooter } from "@/components/action-footer";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { StateLabel } from "@/components/state-label";
import { taskClient } from "@/lib/task-client";
import { useTaskDone } from "./done-bar";
import { TaskActions } from "./task-actions";

/** A fact, with a quieter line under it. */
function Fact({ children, text }: { children: ReactNode; text: string }) {
  return (
    <span className="flex flex-col items-start">
      <span className="font-medium">{children}</span>
      <span className="text-sm text-secondary">{text}</span>
    </span>
  );
}

const LINK = "link link-hover font-semibold text-primary";

/**
 * TASK-01 to TASK-03: one task: what it asks and by when, who it is from, what
 * it is about, and Mark done. From 1280 px it sits beside the list; under that
 * it is the screen (`alone`), and on a phone or tablet Mark done is the footer. `back`: its list.
 */
export function TaskPanel({ task, me, today, back, alone }: { task: Task; me: string; today: string; back: string; alone: boolean }) {
  const { lang, t, terms, f } = useWords();
  const w = t.tasks;
  const router = useRouter();
  const { finish, busy } = useTaskDone();
  const [note, setNote] = useState("");
  const [refused, setRefused] = useState<string | null>(null);
  const client = taskClient(task, w.hiddenClient);
  const next = nextTaskDue(task.dueOn, task.repeat);
  const given = f.longDay(task.createdAt.day);
  const mine = task.assignee.id === me;
  const doable = mine && task.can.finish;
  const sending = busy === task.id;

  async function done() {
    const why = await finish(task, note.trim());
    setRefused(why);
    if (!why) router.push(back);
  }
  const button = (wide: string) => (
    <Button color="primary" size="lg" disabled={sending} className={wide} onClick={() => void done()}>
      <Check aria-hidden />
      {sending ? w.marking : w.markDone}
    </Button>
  );
  const says = refused ? (
    <Alert color="error" variant="soft" role="alert" className="py-2">
      <AlertDescription>{refused}</AlertDescription>
    </Alert>
  ) : (
    next && <p className="text-sm text-secondary">{w.nextOne(f.longDay(next))}</p>
  );

  return (
    <>
      <Card>
        <CardBody className="gap-4">
          <header className="flex flex-col gap-2">
            <Heading level={2} size={4}>{task.fromCrisisCall ? w.crisisFollowUp : task.title}</Heading>
            <div className="flex flex-wrap items-center gap-2">
              {task.done ? <StateLabel text={w.doneState} tone="ok" /> : task.dueOn < today ? <StateLabel text={w.overdue} tone="error" /> : task.dueOn === today && <StateLabel text={w.dueToday} tone="warning" />}
              <span className="text-secondary">{task.done ? f.label(f.dayTime(task.done.at, today)) : task.dueOn === today ? f.label(f.longDay(today)) : w.due(f.longDay(task.dueOn))}</span>
            </div>
          </header>
          {task.notes && <p className="whitespace-pre-line">{task.notes}</p>}
          {task.done?.note && (
            <div className="rounded-field bg-base-200 px-4 py-3">
              <p className="text-sm font-semibold">{w.doneNote}</p>
              <p className="whitespace-pre-line">{task.done.note}</p>
            </div>
          )}
          <MetadataList layout="stack">
            {mine ? (
              <MetadataItem label={w.from}>
                {task.createdBy?.id === me ? <Fact text={w.made(given)}>{w.you}</Fact> : task.createdBy ? <Fact text={w.gaveYou(given)}>{task.createdBy.name}</Fact> : w.crisisCall}
              </MetadataItem>
            ) : (
              <MetadataItem label={w.who}><Fact text={w.youGave(given)}>{task.assignee.name}</Fact></MetadataItem>
            )}
            {client && <MetadataItem label={w.client}>{task.client?.named ? <Link href={`/individuals/${task.client.id}`} className={LINK}>{client}</Link> : client}</MetadataItem>}
            {task.crisisCall && <MetadataItem label={w.crisisCall}><Fact text={terms.crisisOutcome[task.crisisCall.outcome]}>{f.label(f.dayTime(task.crisisCall.at, today))}</Fact></MetadataItem>}
            {task.incident && (
              <MetadataItem label={w.incident}>
                <Fact text={`${kindName(task.incident.kind, lang, terms)} · ${f.dayTime(task.incident.at, today)}`}>
                  <Link href={`/incidents/${task.incident.id}`} className={LINK}>{w.openIncident}</Link>
                </Fact>
              </MetadataItem>
            )}
            <MetadataItem label={w.repeats}>{terms.taskRepeat[task.repeat]}</MetadataItem>
          </MetadataList>
          <TaskActions task={task} me={me} today={today} back={back} />
          {doable && (
            <Field>
              <FieldLabel className="font-semibold">{w.doneNote} <OptionalMark /></FieldLabel>
              <FieldControl
                render={<Textarea rows={2} maxLength={TASK_MAX.doneNote} placeholder={w.doneNoteHint} />}
                value={note}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNote(e.target.value)}
              />
            </Field>
          )}
        </CardBody>
        {doable && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-base-300 px-6 py-4 max-lg:hidden">
            {button("px-8")}
            {says}
          </div>
        )}
      </Card>
      {alone && doable && (
        <div className="contents lg:hidden">
          <ActionFooter>
            {says}
            {button("w-full md:w-auto md:px-8")}
          </ActionFooter>
        </div>
      )}
    </>
  );
}
