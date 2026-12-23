import { Badge, Card, Heading, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import { CircleAlert, CircleCheck } from "../../icons.ts";

// Tasks (TASK-01 to TASK-04), one look for the office and consultant apps
// (canvas page "All apps: Tasks", D-137). From 1024 px the page fills the
// window: the tasks at the left, grouped by when they are due, and the open task
// at the right with Mark done at its foot. Below that, the list, then the task on
// its own screen with Back. These parts hold no app's links or actions: each app
// passes its own.

/**
 * The page under its header. Two cards side by side from 1024 px, a page gap apart:
 * the list, and the open task (D-142), sharing the width 2 to 3 (D-144), the list never under 20rem and the task never under 22rem. Below that,
 * one card: the list, or the task.
 * `chosen` says which one shows below 1024 px. `task` is null when no task is open.
 */
export function TasksFrame({ chosen, list, task }: { chosen: boolean; list: React.ReactNode; task: React.ReactNode | null }) {
  return (
    <div className="flex min-h-0 flex-1 gap-page">
      <Card className={`relative min-h-0 w-full min-w-0 flex-1 overflow-clip lg:min-w-[20rem] lg:grow-2 lg:basis-0 ${chosen ? "max-lg:hidden" : ""}`}>{list}</Card>
      {task !== null && (
        <Card className={`min-h-0 min-w-0 overflow-clip lg:min-w-[22rem] lg:grow-3 lg:basis-0 ${chosen ? "w-full" : "max-lg:hidden"}`}>{task}</Card>
      )}
    </div>
  );
}

/** Nothing to show: no task in this choice, or the one asked for is gone. */
export function TasksEmpty({ icon, title, text, action }: { icon: React.ReactNode; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
      <span aria-hidden className="text-primary [&>svg]:size-8">{icon}</span>
      <Heading level={2} size={5}>{title}</Heading>
      <p className="max-w-[40ch] text-secondary">{text}</p>
      {action}
    </div>
  );
}

/**
 * The open task: its header and facts scroll from 1024 px; `foot` (the note and Mark done)
 * stays at the bottom, above the phone dock.
 */
export function TaskPane({ header, foot, children }: { header: React.ReactNode; foot?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby="task-title" className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-5 p-5 lg:overflow-y-auto lg:p-6">
        {header}
        {children}
      </div>
      {foot && <div className="sticky bottom-[var(--dock-h,4rem)] z-10 border-t border-base-300 bg-base-100 p-4 lg:static lg:px-6 lg:py-5">{foot}</div>}
    </section>
  );
}

/** Late, due today or done, as a badge (D-62); nothing for a task that is not due yet. */
export function TaskDueBadge({ tone, text }: { tone: "late" | "today" | "done" | "plain"; text: string }) {
  if (tone === "plain") return null;
  const color = tone === "late" ? "error" : tone === "today" ? "warning" : "success";
  return (
    <Badge color={color} variant="soft" className="shrink-0 gap-1">
      {tone === "done" ? <CircleCheck aria-hidden className="size-3.5" /> : tone === "late" && <CircleAlert aria-hidden className="size-3.5" />}
      {text}
    </Badge>
  );
}

/** The task's title, where it stands, and the few things to do with it. `back`: the app's link to the list, shown below 1024 px. */
export function TaskHeader({ title, badge, line, back, actions }: { title: string; badge?: React.ReactNode; line: string; back?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="flex flex-col gap-3">
      {back && <div className="lg:hidden">{back}</div>}
      <div className="flex flex-col gap-2">
        <Heading id="task-title" level={2} size={4} className="text-balance">{title}</Heading>
        <div className="flex flex-wrap items-center gap-2">
          {badge}
          <span className="text-secondary">{line}</span>
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

/** The task's notes, or how it went once done, set apart from the facts. */
export function TaskNote({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-field bg-base-200 px-4 py-3">
      {label && <p className="text-sm font-semibold">{label}</p>}
      <p className="whitespace-pre-line">{children}</p>
    </div>
  );
}

export interface TaskFact {
  label: string;
  value: React.ReactNode;
  /** A quieter line under the value: when it was given, that it is not done yet. */
  sub?: string;
}

/** Who it is from and for, the individual, what it came from, and how it repeats. */
export function TaskFacts({ facts }: { facts: TaskFact[] }) {
  return (
    <MetadataList className="gap-x-0 border-t border-base-300 [&>dd]:border-b [&>dd]:border-base-300 [&>dd]:py-3 [&>dd]:text-start [&>dt]:border-b [&>dt]:border-base-300 [&>dt]:py-3">
      {facts.map((fact) => (
        <MetadataItem key={fact.label} label={fact.label} labelClassName="pe-4 text-secondary">
          <span className="flex flex-col items-start">
            <span>{fact.value}</span>
            {fact.sub && <span className="text-sm text-secondary">{fact.sub}</span>}
          </span>
        </MetadataItem>
      ))}
    </MetadataList>
  );
}
