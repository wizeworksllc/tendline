import Link from "next/link";
import { Button } from "@wizeworks/silicaui-react";
import type { ContentToday, MyDay, MyTraining, TaskList } from "@tendline/contracts";
import { localize } from "@tendline/i18n";
import { CalendarRange, ListTodo, Megaphone, PhoneCall } from "@tendline/ui/icons";
import { cardMark, MarkBadge } from "@/app/library/marks";
import type { Days } from "@/components/visits/calendar-data";
import { HomePanel, HomeRow, HomeRows, HomeTodo, PANEL_ROWS, TODO_ICON, TodoLink, type TodoItem } from "@/components/home-parts";
import { daysFrom } from "@/lib/days";
import { clientName } from "@/lib/format";
import { taskClient } from "@/lib/task-client";
import { dueLater, nextDays, todayJobs, type NextDay, type TodayJob } from "@/lib/today";
import type { Words } from "./top-card";

const TONE: Record<TodayJob["kind"], TodoItem["tone"]> = { sent_back: "error", overdue: "error", to_submit: "warning", due_today: "warning" };

/** One job as a To do row: what, why in one line, and the button that opens where it is done. */
function todoRow(job: TodayJob, day: MyDay, { t, f }: Words): TodoItem {
  const w = t.home;
  const tone = TONE[job.kind];
  if ("visit" in job) {
    const name = clientName(job.visit.client);
    const back = job.reviewer;
    const when = f.label(f.dayTime(job.visit.scheduledStart, day.today));
    return {
      id: job.visit.id,
      what: job.kind === "sent_back" ? w.fixLog(name) : w.submitLog(name),
      why: back ? (back.by ? w.reviewer(back.by.split(" ")[0]!, back.words) : back.words) : when,
      tone,
      icon: TODO_ICON[tone],
      action: <TodoLink href={`/visits/${job.visit.id}`}>{job.kind === "sent_back" ? w.fix : w.finish}</TodoLink>,
    };
  }
  const { task } = job;
  const about = taskClient(task, t.tasks.hiddenClient);
  const due = job.kind === "overdue" ? w.wasDue(f.shortDay(task.dueOn)) : w.dueToday;
  return {
    id: task.id,
    what: task.fromCrisisCall ? t.tasks.crisisFollowUp : task.title,
    why: about ? `${due}. ${task.client ? w.about(about) : about}` : due,
    tone,
    icon: <ListTodo />,
    action: <TodoLink href={`/tasks/${task.id}`}>{w.openTask}</TodoLink>,
  };
}

/**
 * D-132, VISIT-09, APPR-03, TASK-04: To do, first on Today. Service logs sent
 * back or still to submit and tasks overdue or due today, five at most; "See
 * all N" opens Today with every one.
 */
export async function TodayTodo({ day, tasks, expanded, words }: { day: MyDay; tasks: Promise<TaskList>; expanded: boolean; words: Words }) {
  const jobs = todayJobs(day, (await tasks).items);
  return <HomeTodo items={jobs.map((j) => todoRow(j, day, words))} total={jobs.length} allHref="/?todo=all" expanded={expanded} words={words.t.homeParts} />;
}

/** TASK-04, LMS-02: tasks due in the coming week, then a course still to finish. Nothing due, no panel. */
export async function DueSoonPanel({ tasks, training, today, words: { t, f, lang } }: { tasks: Promise<TaskList>; training: Promise<MyTraining>; today: string; words: Words }) {
  const w = t.home;
  const [list, courses] = await Promise.all([tasks, training]);
  const later = dueLater(list.items, today);
  const course = courses.items.find((c) => !c.completedOn);
  if (!later.length && !course) return null;
  return (
    <HomePanel title={w.dueSoon} icon={<ListTodo />} count={later.length} all={{ href: "/tasks", label: w.seeTasks }}>
      <HomeRows>
        {later.slice(0, course ? PANEL_ROWS - 1 : PANEL_ROWS).map((task) => {
          const about = taskClient(task, t.tasks.hiddenClient);
          const due = w.due(f.shortDay(task.dueOn));
          return (
            <HomeRow
              key={task.id}
              href={`/tasks/${task.id}`}
              title={task.fromCrisisCall ? t.tasks.crisisFollowUp : task.title}
              line={about ? `${due}. ${task.client ? w.about(about) : about}` : due}
            />
          );
        })}
        {course && <HomeRow href={`/training/${course.enrollmentId}`} title={localize(course.title, lang)} line={w.lessons(course.done, course.lessons.length)} />}
      </HomeRows>
    </HomePanel>
  );
}

/** CRISIS-01: the shift the person is on, with the way to log a call; or their next one this week. */
export function OnCallPanel({ shift, today, words: { t, f } }: { shift: NonNullable<MyDay["onCall"]>; today: string; words: Words }) {
  const w = t.home;
  return (
    <HomePanel title={w.onCall} icon={<PhoneCall />}>
      <HomeRows>
        <HomeRow
          title={shift.now ? w.onCallUntil(f.when(shift.end, today)) : w.onCallNext(f.dayTime(shift.start, today))}
          line={shift.now ? w.callsRing : w.untilWhen(shift.end.day === shift.start.day ? f.clock(shift.end.time) : f.dayTime(shift.end, today))}
          action={
            shift.now && (
              <Button render={<Link href="/crisis" />} size="sm" className="max-sm:min-h-11">
                <PhoneCall aria-hidden />
                {w.logCall}
              </Button>
            )
          }
        />
      </HomeRows>
    </HomePanel>
  );
}

/** SCHED-05: the next days with work, a holiday or a day off; each opens its week. None in the next two weeks, no panel. */
export async function NextDaysPanel({ ahead, from, to, words: { t, f } }: { ahead: Promise<Days>; from: string; to: string; words: Words }) {
  const w = t.home;
  const days = nextDays(daysFrom(from, to), await ahead, PANEL_ROWS);
  if (!days.length) return null;
  const holds = (d: NextDay) => {
    const work = [d.visits && w.visits(d.visits), d.sessions && w.sessions(d.sessions)].filter(Boolean).join(", ");
    if (work) return w.hoursOf(work, f.clock(d.from!), f.clock(d.to!));
    return d.holiday ? w.closed : w.dayOff;
  };
  return (
    <HomePanel title={w.nextDays} icon={<CalendarRange />} all={{ href: "/visits/week", label: w.seeSchedule }}>
      <HomeRows>
        {days.map((d) => (
          <HomeRow key={d.day} href={`/visits/week?on=${d.day}`} title={f.label(f.longDay(d.day))} line={holds(d)} />
        ))}
      </HomeRows>
    </HomePanel>
  );
}

/** CONTENT-03: what the office sent that is new, changed or waits for a confirmation. Nothing new, no panel. */
export async function NewsPanel({ news, agency, words: { t } }: { news: Promise<ContentToday | null>; agency: string; words: Words }) {
  const today = await news;
  if (!today?.cards.length) return null;
  return (
    <HomePanel title={t.library.fromAgency(agency)} icon={<Megaphone />} count={today.cards.length} all={{ href: "/library", label: t.home.seeNews }}>
      <HomeRows>
        {today.cards.slice(0, PANEL_ROWS).map((c) => (
          <HomeRow key={c.id} href={`/library/${c.id}`} title={c.title} line={c.summary ?? undefined} end={<MarkBadge mark={cardMark(c, t.library)} />} />
        ))}
      </HomeRows>
    </HomePanel>
  );
}
