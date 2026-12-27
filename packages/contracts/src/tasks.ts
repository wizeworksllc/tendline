// Tasks (TASK-01 to TASK-04): one thing one person has to do by a day. The
// words for each value are in @tendline/i18n; these are the codes stored.
import type { IncidentKind } from "./incidents.ts";
import type { CrisisOutcome, LocalTime } from "./index.ts";

/** TASK-02: how a task repeats. Finishing one makes the next, from its due day. */
export const TASK_REPEATS = ["none", "daily", "weekly", "monthly"] as const;
export type TaskRepeat = (typeof TASK_REPEATS)[number];

/**
 * TASK-02: the day the next one is due, counted from this one's due day (not the day it was done),
 * so a weekly task stays on its weekday. Monthly keeps the day of the month, or the month's last day.
 */
export function nextTaskDue(dueOn: string, repeat: TaskRepeat): string | null {
  if (repeat === "none") return null;
  const [y, m, d] = dueOn.split("-").map(Number) as [number, number, number];
  const day = (date: Date) => date.toISOString().slice(0, 10);
  if (repeat === "daily") return day(new Date(Date.UTC(y, m - 1, d + 1)));
  if (repeat === "weekly") return day(new Date(Date.UTC(y, m - 1, d + 7)));
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return day(new Date(Date.UTC(y, m, Math.min(d, last))));
}

/**
 * TASK-03: where a task stands, worked out from its due day on the reader's calendar.
 * overdue: past its day. due_soon: due today or within TASK_DUE_SOON_DAYS. open: later.
 */
export const TASK_STATES = ["overdue", "due_soon", "open", "done"] as const;
export type TaskState = (typeof TASK_STATES)[number];
/** TASK-03: a task due within this many days of today is "due soon" (today counts). */
export const TASK_DUE_SOON_DAYS = 2;

/** TASK-04: "My tasks" for every person, the tasks they gave others, both of those (D-139), and "All tasks" for Owner and Operations. */
export const TASK_VIEWS = ["all", "mine", "made", "both"] as const;
export type TaskView = (typeof TASK_VIEWS)[number];
/** The list filters: not_done is every open task (overdue, due soon and later); all leaves nothing out (D-139). */
export const TASK_FILTERS = ["all", "not_done", "overdue", "due_soon", "done"] as const;
export type TaskFilter = (typeof TASK_FILTERS)[number];
/** The query GET /api/v1/tasks takes, and the pages that list tasks keep in their address. */
export const TASK_QUERY = ["view", "state", "assignee", "client", "sort", "size", "page"] as const;
/** D-159: what tasks can be sorted by. `due`: open ones first, the soonest day on top, then done ones, the newest on top. */
export const TASK_SORTS = ["due", "title", "person"] as const;
export type TaskSort = (typeof TASK_SORTS)[number];
export const TASK_SORT_START = "due";
export type TaskQuery = Partial<Record<(typeof TASK_QUERY)[number], string>>;
/** D-137: what the office's task list keeps in its address: the Show choice, the Filters, the sort and the page. Never a search word. */
export const TASK_LIST_QUERY = ["tab", "assignee", "client", "sort", "size", "page"] as const;
/** TASK-02: for this many minutes the person who marked a task done can undo it. The database holds the same limit (migration 0170). */
export const TASK_UNDO_MINUTES = 10;
export const TASK_MAX = { title: 200, notes: 2000, doneNote: 500 } as const;

/** A client on a task, as the reader may see them (CLIENT-01): null when the reader cannot see the client. */
export interface TaskClient {
  id: string;
  firstName: string;
  lastName: string;
  /** False: show initials only. */
  named: boolean;
}

/** One task. A crisis follow-up has an empty title: the screens say "Crisis call follow-up". */
export interface Task {
  id: string;
  title: string;
  notes: string;
  dueOn: string;
  state: TaskState;
  repeat: TaskRepeat;
  assignee: { id: string; name: string };
  createdBy: { id: string; name: string } | null;
  /** Null when the task is about no client, or about one the reader cannot see. */
  client: TaskClient | null;
  /** True when it names a client this reader cannot see. */
  clientHidden: boolean;
  /** CRISIS-04: a crisis call's follow-up (its title is the screens' words), whether or not the reader may open the call. */
  fromCrisisCall: boolean;
  /** CRISIS-04: the call it follows up, for a reader who may open it. */
  crisisCall: { id: string; clientId: string; at: LocalTime; outcome: CrisisOutcome } | null;
  /** QA-03: a corrective action of an incident, whether or not the reader may open it. */
  fromIncident: boolean;
  /** QA-03: the incident, for a reader who may open it. */
  incident: { id: string; kind: IncidentKind; at: LocalTime } | null;
  done: { at: LocalTime; by: string | null; note: string } | null;
  createdAt: LocalTime;
  /** What the reader may do: change or remove it (its maker, its assignee, Owner and Operations), mark it done. */
  can: { edit: boolean; remove: boolean; finish: boolean };
}

export interface TaskList {
  items: Task[];
  /** Counts for the state filters, under the same view, person and client. */
  counts: Record<TaskFilter, number>;
  /** How many the state and the words match, on every page. */
  total: number;
  page: number;
  pages: number;
  /** The reader's today (D-26), so the screens word "due today" the same way. */
  today: string;
}

/** POST /api/v1/tasks, and PATCH (the fields sent change). */
export interface TaskInput {
  title: string;
  notes?: string;
  dueOn: string;
  assigneeId: string;
  clientId?: string | null;
  repeat?: TaskRepeat;
}

/** POST /api/v1/tasks/{id}/done. */
export interface TaskDoneInput {
  note?: string;
}

/** GET /api/v1/tasks/options: who a task can go to (active staff) and the clients the reader may name on one. */
export interface TaskOptions {
  people: { id: string; name: string }[];
  clients: { id: string; firstName: string; lastName: string }[];
}

/** TASK-04: the reader's own open tasks that are overdue or due today, for Today and the sidebar. */
export interface MyTaskCounts {
  overdue: number;
  dueToday: number;
}

/** GET /api/v1/tasks/mine/counts: the same, with every open task they hold and every open one they gave someone else. */
export interface MyTaskTabs extends MyTaskCounts {
  open: number;
  given: number;
}
