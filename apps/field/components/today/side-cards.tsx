import Link from "next/link";
import type { ReactNode } from "react";
import { Badge, Button, Card, CardBody, Heading, List, ListRow, Progress } from "@wizeworks/silicaui-react";
import type { ContentToday, MyDay, PortalCourse, Task, VisitSummary } from "@tendline/contracts";
import { localize } from "@tendline/i18n";
import { ChevronRight, PhoneCall } from "@tendline/ui/icons";
import { cardMark, MarkBadge } from "@/app/library/marks";
import { taskClient } from "@/app/tasks/tone";
import { StateLabel } from "@/components/state-label";
import { clientName } from "@/lib/format";
import type { NextDay } from "@/lib/today";
import type { Words } from "./top-card";

/** A panel on Today shows at most this many rows; its link opens the rest. */
export const ROWS_SHOWN = 3;

/** A card's title, with a count or the way to the whole list at its right. */
export function CardHead({ title, href, link, count }: { title: string; href?: string; link?: string; count?: number }) {
  return (
    <div className="flex min-h-7 items-center justify-between gap-3">
      <Heading level={2} size={6}>{title}</Heading>
      {count !== undefined && <Badge color="warning" variant="soft">{count}</Badge>}
      {href && (
        <Link href={href} className="link link-hover -my-2 inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-primary">
          {link}
        </Link>
      )}
    </div>
  );
}

/** One row that opens as a whole: the name, its badge, and the lines under it. */
function Row({ href, title, badge, children }: { href: string; title: string; badge?: ReactNode; children?: ReactNode }) {
  return (
    <ListRow className="row-link-host min-h-14 items-center gap-3 px-2 py-2">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm text-secondary">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link href={href} className="row-link text-base font-semibold text-base-content no-underline">{title}</Link>
          {badge}
        </span>
        {children}
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
    </ListRow>
  );
}

const LIST = "-mx-2";

/** VISIT-07, APPR-03: the notes owed, sent-back ones first with what the reviewer wrote. */
export function NotesCard({ owed, day, words: { t, f } }: { owed: VisitSummary[]; day: MyDay; words: Words }) {
  return (
    <Card>
      <CardBody className="gap-1">
        <CardHead title={t.home.notesToFinish} count={owed.length} />
        <List className={LIST}>
          {owed.slice(0, ROWS_SHOWN).map((v) => {
            const back = day.sentBack.find((x) => x.visitId === v.id);
            return (
              <Row key={v.id} href={`/visits/${v.id}/note`} title={clientName(v.client)} badge={v.status === "sent_back" && <StateLabel text={t.home.sentBack} tone="error" />}>
                <span>{f.label(f.dayTime(v.scheduledStart, day.today))}</span>
                {back && <span className="line-clamp-2 text-base-content">{back.by ? t.home.reviewer(back.by.split(" ")[0]!, back.words) : back.words}</span>}
              </Row>
            );
          })}
        </List>
        {owed.length > ROWS_SHOWN && (
          <Link href="/notes" className="link link-hover inline-flex min-h-11 items-center self-start text-sm font-semibold text-primary">{t.home.seeNotes}</Link>
        )}
      </CardBody>
    </Card>
  );
}

/** TASK-04, LMS-02: the tasks due first, then a course still to finish. */
export function DueCard({ tasks, course, today, words: { t, f, lang } }: { tasks: Task[]; course: PortalCourse | undefined; today: string; words: Words }) {
  const w = t.home;
  return (
    <Card>
      <CardBody className="gap-1">
        <CardHead title={w.dueSoon} href="/tasks" link={w.seeTasks} />
        <List className={LIST}>
          {tasks.slice(0, course ? ROWS_SHOWN - 1 : ROWS_SHOWN).map((task) => {
            const late = task.dueOn < today;
            const about = taskClient(task, t.tasks.hiddenClient);
            const when = late ? w.wasDue(f.shortDay(task.dueOn)) : task.dueOn === today ? null : w.due(f.shortDay(task.dueOn));
            return (
              <Row
                key={task.id}
                href={`/tasks/${task.id}`}
                title={task.fromCrisisCall ? t.tasks.crisisFollowUp : task.title}
                badge={late ? <StateLabel text={w.overdue} tone="error" /> : task.dueOn === today && <StateLabel text={w.dueToday} tone="warning" />}
              >
                {when && <span>{when}</span>}
                {about && <span>{task.client ? w.about(about) : about}</span>}
              </Row>
            );
          })}
          {course && (
            <Row href={`/training/${course.enrollmentId}`} title={localize(course.title, lang)}>
              <span>{w.lessons(course.done, course.lessons.length)}</span>
            </Row>
          )}
        </List>
      </CardBody>
    </Card>
  );
}

/** CRISIS-01: the shift the person is on, with the way to log a call; or their next one this week. */
export function OnCallCard({ shift, today, words: { t, f } }: { shift: NonNullable<MyDay["onCall"]>; today: string; words: Words }) {
  return (
    <Card className="@container">
      <CardBody className="gap-3 @xs:flex-row @xs:flex-wrap @xs:items-center @xs:justify-between">
        <div className="flex flex-col gap-0.5">
          <Heading level={2} size={6}>{shift.now ? t.home.onCallUntil(f.when(shift.end, today)) : t.home.onCallNext(f.dayTime(shift.start, today))}</Heading>
          <p className="text-sm text-secondary">{shift.now ? t.home.callsRing : t.home.untilWhen(shift.end.day === shift.start.day ? f.clock(shift.end.time) : f.dayTime(shift.end, today))}</p>
        </div>
        {shift.now && (
          <Button render={<Link href="/crisis" />} className="self-start @xs:self-auto">
            <PhoneCall aria-hidden />
            {t.home.logCall}
          </Button>
        )}
      </CardBody>
    </Card>
  );
}

/** SCHED-05: the next days with work, a holiday or a day off; each opens its week. */
export function NextDaysCard({ days, words: { t, f } }: { days: NextDay[]; words: Words }) {
  const w = t.home;
  const holds = (d: NextDay) => {
    const work = [d.visits && w.visits(d.visits), d.sessions && w.sessions(d.sessions)].filter(Boolean).join(", ");
    if (work) return w.hoursOf(work, f.clock(d.from!), f.clock(d.to!));
    return d.holiday ? w.closed : w.dayOff;
  };
  return (
    <Card className="@container">
      <CardBody className="gap-1">
        <CardHead title={w.nextDays} href="/schedule" link={w.seeSchedule} />
        <List className={LIST}>
          {days.map((d) => (
            <ListRow key={d.day} className="row-link-host min-h-13 items-center gap-3 px-2 py-2">
              <span className="flex min-w-0 flex-1 flex-col @md:flex-row @md:items-baseline @md:gap-4">
                <Link href={`/schedule?on=${d.day}`} className="row-link font-semibold text-base-content no-underline @md:w-52 @md:shrink-0">{f.label(f.longDay(d.day))}</Link>
                <span className="text-sm text-secondary">{holds(d)}</span>
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
            </ListRow>
          ))}
        </List>
      </CardBody>
    </Card>
  );
}

/** What this week's checked-in time comes to, against what is booked, and the miles recorded at check-out. */
export function WeekCard({ week, words: { t, f } }: { week: MyDay["week"]; words: Words }) {
  const w = t.home;
  const hours = (minutes: number) => f.number(minutes / 60, 1);
  return (
    <Card>
      <CardBody className="gap-3">
        <CardHead title={w.thisWeek} href="/time" link={w.seeTime} />
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-xl font-semibold tabular-nums">{w.hours(hours(week.minutes))}</span>
          {week.booked > 0 && <span className="text-sm text-secondary tabular-nums">{w.ofHours(hours(week.booked))}</span>}
        </p>
        {week.booked > 0 && (
          <Progress color="primary" size="sm" value={Math.min(week.minutes, week.booked)} max={week.booked} aria-label={`${w.hours(hours(week.minutes))} ${w.ofHours(hours(week.booked))}`} />
        )}
        {week.miles > 0 && <p className="text-sm text-secondary">{w.miles(f.number(week.miles, 0))}</p>}
      </CardBody>
    </Card>
  );
}

/** CONTENT-03: what the office sent that is new, changed or waits for a confirmation. */
export function NewsCard({ news, agency, words: { t } }: { news: ContentToday; agency: string; words: Words }) {
  return (
    <Card>
      <CardBody className="gap-1">
        <CardHead title={t.library.fromAgency(agency)} href="/library" link={t.home.seeNews} />
        <List className={LIST}>
          {news.cards.slice(0, ROWS_SHOWN).map((c) => (
            <Row key={c.id} href={`/library/${c.id}`} title={c.title} badge={<MarkBadge mark={cardMark(c, t.library)} />}>
              {c.summary && <span className="line-clamp-2">{c.summary}</span>}
            </Row>
          ))}
        </List>
      </CardBody>
    </Card>
  );
}
