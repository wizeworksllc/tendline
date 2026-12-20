"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, AlertActions, AlertContent, AlertDescription, AlertTitle, Button } from "@wizeworks/silicaui-react";
import { nextTaskDue, type Task } from "@tendline/contracts";
import { Circle, CircleAlert, CircleCheck } from "@tendline/ui/icons";
import { finishTask, undoTask } from "@/app/tasks/actions";
import { useWords } from "@/components/lang";
import { failedWords, withDeadline } from "@/lib/settle";

type Doable = Pick<Task, "id" | "title" | "fromCrisisCall" | "dueOn" | "repeat">;
interface Said {
  /** The task that can be undone; null when the bar says why it could not. */
  id: string | null;
  title: string;
  text: string;
}
interface Done {
  /** Marks a task done and shows the bar. Returns why it was refused, or null. */
  finish: (task: Doable, note: string) => Promise<string | null>;
  undo: () => void;
  /** The task being sent now. */
  busy: string | null;
  said: Said | null;
}

const Context = createContext<Done | null>(null);

export function useTaskDone(): Done {
  const done = useContext(Context);
  if (!done) throw new Error("useTaskDone needs TaskDoneProvider");
  return done;
}

/** TASK-02: marking done is one tap, so the way back is one tap too. The bar stays until the next one, or until the person leaves Tasks. */
export function TaskDoneProvider({ children }: { children: ReactNode }) {
  const { t, f } = useWords();
  const w = t.tasks;
  const [busy, setBusy] = useState<string | null>(null);
  const [said, setSaid] = useState<Said | null>(null);

  const value = useMemo<Done>(() => {
    const run = async (id: string, send: () => Promise<string | null>) => {
      setBusy(id);
      const refused = await withDeadline(send()).catch((e: unknown) => failedWords(e, t.outbox));
      setBusy(null);
      return refused;
    };
    return {
      busy,
      said,
      async finish(task, note) {
        const refused = await run(task.id, () => finishTask(task.id, note));
        if (refused) return refused;
        const next = nextTaskDue(task.dueOn, task.repeat);
        setSaid({ id: task.id, title: w.doneOne(task.fromCrisisCall ? w.crisisFollowUp : task.title), text: next ? w.nextOne(f.longDay(next)) : w.movedToDone });
        return null;
      },
      undo() {
        const id = said?.id;
        if (id) void run(id, () => undoTask(id)).then((refused) => setSaid(refused ? { id: null, title: refused, text: "" } : null));
      },
    };
  }, [busy, said, t, f, w]);
  return <Context value={value}>{children}</Context>;
}

/** Above the dock on a phone; above the list from 1024 px, where it stays in view. */
export function DoneBar() {
  const { t } = useWords();
  const { said, undo, busy } = useTaskDone();
  const button = useRef<HTMLButtonElement>(null);
  const id = said?.id;
  // The row that was tapped is gone, so the keyboard goes to the way back.
  useEffect(() => {
    if (id) button.current?.focus({ preventScroll: true });
  }, [id]);
  if (!said) return null;
  return (
    <div className="z-20 max-lg:fixed max-lg:inset-x-3 max-lg:bottom-[calc(var(--dock-h)+0.75rem)] md:max-lg:inset-x-8 lg:sticky lg:top-4">
      <Alert role="status" color={id ? "neutral" : "error"} className="items-center">
        {id ? <CircleCheck aria-hidden /> : <CircleAlert aria-hidden />}
        <AlertContent className="min-w-0">
          <AlertTitle>{said.title}</AlertTitle>
          {said.text && <AlertDescription>{said.text}</AlertDescription>}
        </AlertContent>
        {id && (
          <AlertActions>
            <Button ref={button} onClick={undo} disabled={busy !== null}>{t.tasks.undo}</Button>
          </AlertActions>
        )}
      </Alert>
    </div>
  );
}

/** TASK-02: the round button at the start of a row. One tap, then Undo. */
export function DoneCircle({ task }: { task: Doable }) {
  const { t } = useWords();
  const { finish, busy } = useTaskDone();
  const [refused, setRefused] = useState<string | null>(null);
  const sending = busy === task.id;
  return (
    <>
      <Button
        variant="ghost"
        shape="circle"
        aria-label={t.tasks.markOne(task.fromCrisisCall ? t.tasks.crisisFollowUp : task.title)}
        title={t.tasks.markDone}
        disabled={sending}
        className="row-link-over size-12 shrink-0 text-secondary hover:text-primary"
        onClick={() => void finish(task, "").then(setRefused)}
      >
        {sending ? <CircleCheck aria-hidden className="size-6" /> : <Circle aria-hidden className="size-6" />}
      </Button>
      {refused && <span role="alert" className="order-last w-full pr-4 pb-2 pl-12 text-sm font-medium text-error">{refused}</span>}
    </>
  );
}
