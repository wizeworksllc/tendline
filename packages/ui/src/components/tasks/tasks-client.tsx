"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, AlertActions, AlertContent, AlertDescription, AlertTitle, Button, EmptyState, Field, FieldControl, FieldLabel, Filter, FilterItem, List, ListRow, SearchInput, Textarea } from "@wizeworks/silicaui-react";
import { TASK_MAX } from "@tendline/contracts";
import type { Lang } from "@tendline/i18n";
import { CalendarDays, Check, Circle, CircleAlert, CircleCheck, Repeat } from "../../icons.ts";
import { DateField } from "../date-field/date-field.tsx";
import { TaskDueBadge } from "./tasks.tsx";
import { quickDays, type Doable, type TaskRowGroup } from "./view.ts";

// The parts of the Tasks page a person clicks (D-137): the tick at the start of a row
// and its Undo, the list with its find box, Mark done with a note, and Change day.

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

/**
 * TASK-02: marking done is one tap, so the way back is one tap too. The bar stays until the next one, or until
 * the person leaves Tasks. `finish` and `undo` are the app's actions (they return why it was refused, or null);
 * `told` says what the bar says once a task is done.
 */
export function TaskDoneProvider({ finish, undo, told, children }: {
  finish: (id: string, note: string) => Promise<string | null>;
  undo: (id: string) => Promise<string | null>;
  told: (task: Doable) => { title: string; text: string };
  children: ReactNode;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const value = useMemo<Done>(() => {
    const run = async (id: string, send: () => Promise<string | null>) => {
      setBusy(id);
      const refused = await send();
      setBusy(null);
      return refused;
    };
    return {
      busy,
      said,
      async finish(task, note) {
        const refused = await run(task.id, () => finish(task.id, note));
        if (!refused) setSaid({ id: task.id, ...told(task) });
        return refused;
      },
      undo() {
        const id = said?.id;
        if (id) void run(id, () => undo(id)).then((refused) => setSaid(refused ? { id: null, title: refused, text: "" } : null));
      },
    };
  }, [busy, said, finish, undo, told]);
  return <Context value={value}>{children}</Context>;
}

/** Above the dock on a phone; at the foot of the list from 1024 px. */
export function DoneBar({ undoLabel }: { undoLabel: string }) {
  const { said, undo, busy } = useTaskDone();
  const button = useRef<HTMLButtonElement>(null);
  const id = said?.id;
  // The row that was ticked is gone, so the keyboard goes to the way back.
  useEffect(() => {
    if (id) button.current?.focus({ preventScroll: true });
  }, [id]);
  if (!said) return null;
  return (
    <div className="z-20 max-lg:fixed max-lg:inset-x-3 max-lg:bottom-[calc(var(--dock-h,4rem)+0.75rem)] md:max-lg:inset-x-8 lg:absolute lg:inset-x-4 lg:bottom-4">
      <Alert role="status" color={id ? "neutral" : "error"} className="items-center">
        {id ? <CircleCheck aria-hidden /> : <CircleAlert aria-hidden />}
        <AlertContent className="min-w-0">
          <AlertTitle>{said.title}</AlertTitle>
          {said.text && <AlertDescription>{said.text}</AlertDescription>}
        </AlertContent>
        {id && (
          <AlertActions>
            <Button ref={button} onClick={undo} disabled={busy !== null}>{undoLabel}</Button>
          </AlertActions>
        )}
      </Alert>
    </div>
  );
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
  find: string;
  noMatch: string;
  clearSearch: string;
  markDone: string;
  /** "Mark done: Renew CPR card", one for each row that can be ticked. */
  markOne: Record<string, string>;
}

type LinkLike = React.ComponentType<{ href: string; className?: string; "aria-current"?: "page" | undefined; "aria-label"?: string; scroll?: boolean; children: React.ReactNode }>;

/**
 * TASK-04: the tasks under Overdue, Today, Next 7 days and Later (Done: This week, Earlier), with the Show menu
 * and Filters (`toolbar`) and a find box, which never goes in the address (a name there is PHI). Each row opens
 * its task (D-64); the circle ticks it off. `link` is the app's own Link. `footer`: the pager. `empty`: what shows when
 * the choice holds no task at all.
 */
export function TaskList({ groups, chosenId, href, words, link: Link, toolbar, footer, empty }: {
  groups: TaskRowGroup[];
  chosenId: string | null;
  href: (id: string) => string;
  words: TaskListWords;
  link: LinkLike;
  toolbar: React.ReactNode;
  footer?: React.ReactNode;
  empty: React.ReactNode;
}) {
  const [q, setQ] = useState("");
  const find = q.trim().toLocaleLowerCase();
  const shown = find ? groups.map((g) => ({ ...g, rows: g.rows.filter((r) => r.search.includes(find)) })).filter((g) => g.rows.length) : groups;
  return (
    <nav aria-label={words.tasks} className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-3 p-3 lg:p-4 [&>*:last-child]:min-w-[12rem] [&>*:last-child]:flex-1">
        {toolbar}
        <SearchInput aria-label={words.find} placeholder={words.find} value={q} onValueChange={setQ} />
      </div>
      {!groups.length ? (
        empty
      ) : shown.length ? (
        <div className="flex flex-col gap-4 px-2 pb-24 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {shown.map((g) => (
            <section key={g.group} aria-labelledby={`tasks-${g.group}`} className="flex flex-col gap-1">
              <h3 id={`tasks-${g.group}`} className={`px-3 text-sm font-semibold ${g.group === "overdue" ? "text-error" : "text-secondary"}`}>{g.heading}</h3>
              <List className="gap-0.5">
                {g.rows.map((r) => {
                  const current = r.id === chosenId;
                  return (
                    <ListRow key={r.id} className={`row-link-host flex-wrap items-start gap-2 rounded-field py-2 pe-3 ps-1 hover:bg-base-200 ${current ? "lg:bg-primary/10 lg:hover:bg-primary/10" : ""}`}>
                      {r.doable ? <DoneCircle task={r.doable} label={words.markOne[r.id] ?? words.markDone} title={words.markDone} /> : <span aria-hidden className="size-11 shrink-0" />}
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
          {footer}
        </div>
      ) : (
        <EmptyState size="sm" title={words.noMatch} actions={<Button variant="ghost" onClick={() => setQ("")}>{words.clearSearch}</Button>} />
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
        <Alert color="error" variant="soft" role="alert" className="py-2">
          <AlertDescription>{refused}</AlertDescription>
        </Alert>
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
            <Alert color="error" variant="soft" role="alert" className="py-2">
              <AlertDescription>{refused}</AlertDescription>
            </Alert>
          )}
        </div>
      )}
    </>
  );
}
