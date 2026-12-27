// Tasks (TASK-01 to TASK-04, D-137): what the list and the open task show,
// worked out once on the server so the office and consultant apps say the same
// thing. Pure. A task names an individual only in the app, never in a notice.
import type { Task, TaskClient, TaskList, TaskRepeat } from "@tendline/contracts";
import type { FieldFormat, FieldWords } from "@tendline/i18n";

export type TaskWords = FieldWords["tasks"];
export type TaskGroup = "overdue" | "today" | "week" | "later" | "thisWeek" | "earlier";

const DAY = 86_400_000;
const dayNumber = (isoDay: string) => Math.round(Date.parse(`${isoDay}T00:00:00Z`) / DAY);
const isoOf = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);

export const addDays = (isoDay: string, days: number) => isoOf(dayNumber(isoDay) + days);
/** The Monday of the week the day is in. */
export const mondayOf = (isoDay: string) => {
  const n = dayNumber(isoDay);
  // 1970-01-01 was a Thursday: day 0 is weekday 3 counted from Monday.
  return isoOf(n - ((n + 3) % 7));
};
/** How many days a due day is past; 0 when it is today or later. */
export const daysLate = (dueOn: string, today: string) => Math.max(0, dayNumber(today) - dayNumber(dueOn));

type Grouped = Pick<Task, "dueOn" | "done">;

export function taskGroupOf(task: Grouped, today: string): TaskGroup {
  if (task.done) return task.done.at.day >= mondayOf(today) ? "thisWeek" : "earlier";
  if (task.dueOn < today) return "overdue";
  if (task.dueOn === today) return "today";
  return task.dueOn <= addDays(today, 7) ? "week" : "later";
}

/** The rows under their headings, in the order the API gave them; a heading with no rows is left out. */
export function groupTasks<T extends Grouped>(tasks: T[], today: string): { group: TaskGroup; tasks: T[] }[] {
  const out: { group: TaskGroup; tasks: T[] }[] = [];
  for (const task of tasks) {
    const group = taskGroupOf(task, today);
    const last = out.at(-1);
    if (last?.group === group) last.tasks.push(task);
    else out.push({ group, tasks: [task] });
  }
  return out;
}

/** The due days offered as one tap: today, tomorrow and the next Monday, unless that is tomorrow. */
export function quickDays(today: string): { key: "today" | "tomorrow" | "monday"; day: string }[] {
  const tomorrow = addDays(today, 1);
  const monday = addDays(mondayOf(today), 7);
  return [{ key: "today", day: today }, { key: "tomorrow", day: tomorrow }, ...(monday === tomorrow ? [] : [{ key: "monday" as const, day: monday }])];
}

/** A task's name: a crisis follow-up has no title of its own. */
export const taskTitle = (task: Pick<Task, "title" | "fromCrisisCall">, w: TaskWords) => (task.fromCrisisCall ? w.crisisFollowUp : task.title);

/** The individual as the office names them: the whole name, initials only, or that there is one the reader doesn't see. */
export function taskClientName(task: { client: TaskClient | null; clientHidden: boolean }, w: TaskWords): string | null {
  const c = task.client;
  if (c) return c.named ? `${c.firstName} ${c.lastName}` : `${c.firstName.charAt(0)}.${c.lastName.charAt(0)}.`;
  return task.clientHidden ? w.hiddenClient : null;
}

/** Who is at the other end of the task for this reader: the one who gave it, or the one who has it. Null for their own. */
export function otherPerson(task: Pick<Task, "assignee" | "createdBy">, me: string): { id: string; name: string } | null {
  if (task.assignee.id !== me) return task.assignee;
  return task.createdBy && task.createdBy.id !== me ? task.createdBy : null;
}

/** What the tick in a row needs. */
export type Doable = Pick<Task, "id" | "title" | "fromCrisisCall" | "dueOn" | "repeat">;

/** One row of the task list. */
export interface TaskRow {
  id: string;
  title: string;
  /** "From Harpreet Mann · Hector Ruiz", "For Alyssa Kimura". */
  meta: string;
  /** "Every week", or null when it does not repeat. */
  repeat: string | null;
  /** "2 days late", "Today", "Thu", "Jan 8", "Done Mon". */
  due: string;
  tone: "late" | "today" | "plain";
  /** What the row's link says to a screen reader. */
  label: string;
  /** Set when the reader can tick it off here. */
  doable: Doable | null;
  done: boolean;
}

/** A page of the list, ready to draw: what the server works out, and what the search finds. */
export interface TaskRowsPage {
  groups: TaskRowGroup[];
  /** "Mark done: Renew CPR card", one for each row that can be ticked. */
  markOne: Record<string, string>;
  page: number;
  total: number;
}

export interface TaskRowGroup {
  group: TaskGroup;
  /** Null: the list is not in the order of its due days, so it has no headings. */
  heading: string | null;
  rows: TaskRow[];
}

/** The due label: late days, Today, the weekday within the week, else the short date. */
export function dueText(task: Grouped, today: string, f: FieldFormat, w: TaskWords): { text: string; tone: TaskRow["tone"] } {
  if (task.done) return { text: w.doneDay(f.weekday(task.done.at.day)), tone: "plain" };
  const late = daysLate(task.dueOn, today);
  if (late) return { text: w.daysLate(late), tone: "late" };
  if (task.dueOn === today) return { text: w.today, tone: "today" };
  if (task.dueOn === addDays(today, 1)) return { text: w.tomorrow, tone: "plain" };
  return { text: task.dueOn < addDays(today, 7) ? f.weekday(task.dueOn) : f.monthDay(task.dueOn), tone: "plain" };
}

/**
 * TASK-04: the list as rows under their headings. `repeats`: the words for each repeat. `clientName`: how this
 * app names the individual (the consultant app says "Ana R."); the office's whole name when left out. `mixed`: the
 * list holds open and done tasks together (D-139), so the headings of the done ones say so. `grouped`: false when the
 * list is sorted by something else than the due day (D-159).
 */
export function taskRows(
  tasks: Task[],
  { me, today, f, w, repeats, mixed = false, grouped = true, clientName = (task) => taskClientName(task, w) }: { me: string; today: string; f: FieldFormat; w: TaskWords; repeats: Record<TaskRepeat, string>; mixed?: boolean; grouped?: boolean; clientName?: (task: Task) => string | null },
): TaskRowGroup[] {
  const groups = grouped || !tasks.length ? groupTasks(tasks, today) : [{ group: "later" as const, tasks }];
  return groups.map(({ group, tasks: some }) => ({
    group,
    heading: !grouped ? null : mixed && (group === "thisWeek" || group === "earlier") ? w.doneGroup[group] : w.group[group],
    rows: some.map((task) => {
      const title = taskTitle(task, w);
      const who =
        task.assignee.id !== me ? w.forWho(task.assignee.name) : task.fromCrisisCall && !task.createdBy ? w.fromCrisis : task.createdBy && task.createdBy.id !== me ? w.fromWho(task.createdBy.name) : w.fromYou;
      const client = clientName(task);
      const due = dueText(task, today, f, w);
      return {
        id: task.id,
        title,
        meta: client ? `${who} · ${client}` : who,
        repeat: task.repeat === "none" ? null : repeats[task.repeat],
        due: due.text,
        tone: due.tone,
        label: w.rowLabel(title, due.text),
        doable: !task.done && task.assignee.id === me && task.can.finish ? { id: task.id, title: task.title, fromCrisisCall: task.fromCrisisCall, dueOn: task.dueOn, repeat: task.repeat } : null,
        done: !!task.done,
      };
    }),
  }));
}

/** One page of the list from the API, as rows with the words of their ticks. */
export function taskPage(list: Pick<TaskList, "items" | "page" | "total">, options: Parameters<typeof taskRows>[1]): TaskRowsPage {
  const groups = taskRows(list.items, options);
  return { groups, markOne: Object.fromEntries(groups.flatMap((g) => g.rows.filter((x) => x.doable).map((x) => [x.id, options.w.markOne(x.title)]))), page: list.page, total: list.total };
}
