"use client";

import { PageNote } from "../page-note/page-note.tsx";
import { createContext, useContext, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { useToast, AlertDescription, Button, EmptyState, Field, FieldControl, FieldLabel, Filter, FilterItem, List, ListRow, Textarea } from "@wizeworks/silicaui-react";
import { TASK_MAX } from "@tendline/contracts";
import type { Lang } from "@tendline/i18n";
import { CalendarDays, Check, Circle, CircleCheck, Repeat } from "../../icons.ts";
import { DateField } from "../date-field/date-field.tsx";
import { useListSearch } from "../list-page/list-rows.tsx";
import { TaskDueBadge } from "./tasks.tsx";
import { quickDays, type Doable, type TaskRowsPage } from "./view.ts";

// The parts of the Tasks page a person clicks (D-137): the tick at the start of a row
// and its Undo, the list and what its search finds, Mark done with a note, and Change day.

/** Long enough to read the toast and reach Undo. */
const UNDO_MS = 10_000;

interface Done {
  /** Marks a task done and shows the toast. Returns why it was refused, or null. */
  finish: (task: Doable, note: string) => Promise<string | null>;
  /** The task being sent now. */
  busy: string | null;
}

const Context = createContext<Done | null>(null);

export function useTaskDone(): Done {
  const done = useContext(Context);
  if (!done) throw new Error("useTaskDone needs TaskDoneProvider");
  return done;
}

/**
 * TASK-02: marking done is one tap, so the way back is one tap too. The toast has Undo (D-158). `finish` and `undo` are the app's actions (they return why it was refused, or null);
 * `told` says what the toast says once a task is done, `undoLabel` is its button.
 */
export function TaskDoneProvider({ finish, undo, told, undoLabel, children }: {
  finish: (id: string, note: string) => Promise<string | null>;
  undo: (id: string) => Promise<string | null>;
  told: (task: Doable) => { title: string; text: string };
  undoLabel: string;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const { add, close } = useToast();
  const value = useMemo<Done>(() => {
    const run = async (id: string, send: () => Promise<string | null>) => {
      setBusy(id);
      const refused = await send();
      setBusy(null);
      return refused;
    };
    return {
      busy,
      async finish(task, note) {
        const refused = await run(task.id, () => finish(task.id, note));
        if (refused) return refused;
        const { title, text } = told(task);
        const shown = add({
          title,
          description: text,
          type: "success",
          timeout: UNDO_MS,
          actionProps: {
            children: undoLabel,
            onClick: () => {
              close(shown);
              void run(task.id, () => undo(task.id)).then((no) => no && add({ title: no, type: "error", timeout: 0 }));
            },
          },
        });
        return null;
      },
    };
  }, [busy, finish, undo, told, undoLabel, add, close]);
  return <Context value={value}>{children}</Context>;
}

/** TASK-02: the round button at the start of a row. One tap, then Undo. */
export function DoneCircle({ task, label, title }: { task: Doable; label: string; title: string }) {
  const { finish, busy } = useTaskDone();
  const [refused, setRefused] = useState<string | null>(null);
  const sending = busy === task.id;
  return (
    <>
      <Button variant="ghost" shape="circle" aria-label={label} title={title} disabled={sending} className="row-link-over size-11 shrink-0 text-secondary hover:text-primary" onClick={() => void finish(task, "").then(setRefused)}>
        {sending ? <CircleCheck aria-hidden className="size-6" /> : <Circle aria-hidden className="size-6" />}
      </Button>
      {refused && <span role="alert" className="order-last w-full pb-2 ps-14 text-sm font-medium text-error">{refused}</span>}
    </>
  );
}

/** The words the list needs, worked out on the server. */
export interface TaskListWords {
  tasks: string;
  noMatch: string;
  searching: string;
  clearSearch: string;
  markDone: string;
}

type LinkLike = React.ComponentType<{ href: string; className?: string; "aria-current"?: "page" | undefined; "aria-label"?: string; scroll?: boolean; children: React.ReactNode }>;

/** Search after a short pause in typing. */
const FIND_AFTER_MS = 250;

/**
 * TASK-04: the tasks under Overdue, Today, Next 7 days and Later (Done: This week, Earlier), or in one run when they are
 * sorted another way. D-159: words typed in the page's search bar (`ListSearch`) show what `find`, the app's action,
 * answers instead; they never go in the address (a name there is PHI). Each row opens its task (D-64); the circle ticks
 * it off. `link` is the app's own Link, `foot` its ListFoot. `empty`: what shows when the choice holds no task at all.
 */
export function TaskList({ rows, find, chosenId, href, words, link: Link, foot: Foot, empty }: {
  rows: TaskRowsPage;
  find: (words: string, page: number) => Promise<TaskRowsPage>;
  chosenId: string | null;
  href: (id: string) => string;
  words: TaskListWords;
  link: LinkLike;
  foot: React.ComponentType<{ page: number; total: number }>;
  empty: React.ReactNode;
}) {
  const search = useListSearch();
  const typed = search?.words.trim() ?? "";
  const at = search?.page ?? 1;
  const [found, setFound] = useState<{ typed: string; rows: TaskRowsPage } | null>(null);
  const [pending, start] = useTransition();
  // `rows` is new once a task is ticked off, so what was found is looked up again.
  useEffect(() => {
    if (!typed) return setFound(null);
    let current = true;
    const wait = setTimeout(() => {
      start(async () => {
        const next = await find(typed, at);
        if (current) setFound({ typed, rows: next });
      });
    }, FIND_AFTER_MS);
    return () => {
      current = false;
      clearTimeout(wait);
    };
  }, [typed, at, find, rows]);
  const shown = typed ? (found?.rows ?? null) : rows;
  const waiting = typed !== "" && (pending || found?.typed !== typed);
  return (
    <nav aria-label={words.tasks} aria-busy={waiting} className="flex min-h-0 flex-1 flex-col">
      {typed !== "" && <p role="status" className={waiting ? "px-5 pt-3 text-sm text-secondary" : "sr-only"}>{waiting ? words.searching : shown?.total ? "" : words.noMatch}</p>}
      {!typed && !rows.groups.length ? (
        empty
      ) : shown?.groups.length ? (
        <>
        <div className="flex flex-col gap-4 px-2 py-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {shown.groups.map((g) => (
            <section key={g.group} aria-labelledby={g.heading ? `tasks-${g.group}` : undefined} className="flex flex-col gap-1">
              {g.heading && <h3 id={`tasks-${g.group}`} className={`px-3 text-sm font-semibold ${g.group === "overdue" ? "text-error" : "text-secondary"}`}>{g.heading}</h3>}
              <List className="gap-0.5">
                {g.rows.map((r) => {
                  const current = r.id === chosenId;
                  return (
                    <ListRow key={r.id} className={`row-link-host flex-wrap items-start gap-2 rounded-field py-2 pe-3 ps-1 hover:bg-base-200 ${current ? "lg:bg-primary/10 lg:hover:bg-primary/10" : ""}`}>
                      {r.doable ? <DoneCircle task={r.doable} label={shown.markOne[r.id] ?? words.markDone} title={words.markDone} /> : <span aria-hidden className="size-11 shrink-0" />}
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5 pt-2">
                        <Link href={href(r.id)} scroll={false} aria-current={current ? "page" : undefined} aria-label={r.label} className={`row-link font-semibold text-base-content no-underline ${r.done ? "text-secondary" : ""}`}>
                          {r.title}
                        </Link>
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                          <span>{r.meta}</span>
                          {r.repeat && (
                            <span className="inline-flex items-center gap-1">
                              <Repeat aria-hidden className="size-3.5" />
                              {r.repeat}
                            </span>
                          )}
                        </span>
                        {r.tone === "late" && <span className="pt-1 sm:hidden"><TaskDueBadge tone="late" text={r.due} /></span>}
                      </span>
                      <span className={`shrink-0 pt-2 text-sm ${r.tone === "late" ? "max-sm:hidden" : ""} ${r.tone === "today" ? "font-semibold" : "text-secondary"}`}>
                        {r.tone === "late" ? <TaskDueBadge tone="late" text={r.due} /> : r.due}
                      </span>
                    </ListRow>
                  );
                })}
              </List>
            </section>
          ))}
        </div>
        <div className="border-t border-base-300 px-(--card-edge) py-3 max-lg:pb-24">
          <Foot page={shown.page} total={shown.total} />
        </div>
        </>
      ) : waiting ? null : (
        <EmptyState size="sm" title={words.noMatch} actions={<Button variant="ghost" onClick={() => search?.set("")}>{words.clearSearch}</Button>} />
      )}
    </nav>
  );
}

/** TASK-02, TASK-03: the note on how it went, and Mark done. `after`: where to go once it is done. */
export function DoneFoot({ task, words, after }: {
  task: Doable;
  words: { label: string; optional: string; hint: string; markDone: string; marking: string };
  after?: () => void;
}) {
  const { finish, busy } = useTaskDone();
  const [note, setNote] = useState("");
  const [refused, setRefused] = useState<string | null>(null);
  const sending = busy === task.id;
  async function done() {
    const why = await finish(task, note.trim());
    setRefused(why);
    if (!why) after?.();
  }
  return (
    <div className="flex flex-col gap-3">
      <Field>
        <FieldLabel className="font-semibold">
          {words.label} <span className="font-normal text-secondary">{words.optional}</span>
        </FieldLabel>
        <FieldControl render={<Textarea rows={2} maxLength={TASK_MAX.doneNote} placeholder={words.hint} />} value={note} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNote(e.target.value)} />
      </Field>
      {refused && (
        <PageNote color="error" role="alert" className="py-2">
          <AlertDescription>{refused}</AlertDescription>
        </PageNote>
      )}
      <Button color="primary" size="lg" disabled={sending} className="w-full" onClick={() => void done()}>
        <Check aria-hidden />
        {sending ? words.marking : words.markDone}
      </Button>
    </div>
  );
}

const PICK = "pick";

/**
 * TASK-01 (D-98): a new due day for a task someone gave you: one tap for the near days, the calendar for the
 * rest. `save` is the app's action; `tells` says who hears of it. It opens below the task's buttons.
 */
export function ChangeDay({ dueOn, today, lang, save, words, tells }: {
  dueOn: string;
  today: string;
  lang: Lang;
  save: (day: string) => Promise<string | null>;
  words: { changeDay: string; newDay: string; pickDay: string; day: Record<"today" | "tomorrow" | "monday" | "pick", string> };
  tells?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const near = quickDays(today);
  const value = dueOn < today ? "" : dueOn;
  const [calendar, setCalendar] = useState(value !== "" && !near.some((x) => x.day === value));
  async function move(day: string) {
    if (!day || day === dueOn) return setOpen(false);
    setBusy(true);
    const why = await save(day);
    setBusy(false);
    setRefused(why);
    if (!why) setOpen(false);
  }
  return (
    <>
      <Button aria-expanded={open} onClick={() => setOpen(!open)} disabled={busy}>
        <CalendarDays aria-hidden />
        {words.changeDay}
      </Button>
      {open && (
        <div className="order-last flex basis-full flex-col gap-3 rounded-field bg-base-200 p-4" aria-busy={busy}>
          <p className="font-semibold">{words.newDay}</p>
          <Filter
            aria-label={words.newDay}
            color="primary"
            value={calendar ? PICK : value}
            showReset={false}
            onValueChange={(v) => {
              if (!v) return;
              setCalendar(v === PICK);
              if (v !== PICK) void move(v);
            }}
            className="flex-wrap"
          >
            {[...near.map((x) => ({ value: x.day, text: words.day[x.key] })), { value: PICK, text: words.day.pick }].map((c) => (
              <FilterItem key={c.value} value={c.value}>{c.text}</FilterItem>
            ))}
          </Filter>
          {calendar && <DateField mode="pick" lang={lang} aria-label={words.pickDay} min={today} placeholder={words.pickDay} value={value} onValueChange={(day) => void move(day)} />}
          {tells && <p className="text-sm text-secondary">{tells}</p>}
          {refused && (
            <PageNote color="error" role="alert" className="py-2">
              <AlertDescription>{refused}</AlertDescription>
            </PageNote>
          )}
        </div>
      )}
    </>
  );
}
