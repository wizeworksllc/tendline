import Link from "next/link";
import { Avatar, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { authWords, calendarSyncWords, hoursWords } from "@tendline/i18n";
import { initials } from "@tendline/ui";
import { ChangeLockCode } from "@tendline/ui/auth";
import { Bell, CalendarCheck, CalendarOff, ChevronRight, ClipboardCheck, Clock, GraduationCap, ListTodo, Lock, Newspaper, ShieldAlert, ShieldCheck, Timer } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { OutboxNotice } from "@/components/outbox-sync";
import { signedIn } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { getMyContent } from "../library/data";
import { getNotifications } from "../notifications/data";
import { getMyTasks, getMyTaskCounts } from "../tasks/data";
import { getMyTraining } from "../training/data";
import { getMyCalendar } from "./calendar/data";
import { getMyHours } from "./hours/data";
import { getMySupervision } from "./supervision/data";
import { getMyTime } from "../time/data";
import { getMyTimeOff } from "../time-off/data";
import { getTitleForm } from "./actions";
import { LanguageSetting, TitleFormSetting } from "./language-setting";
import { SignOutButton } from "./sign-out-button";

export async function generateMetadata() {
  return { title: (await getWords()).t.me.title };
}

/** One place on Me: the whole row opens it (D-64). The count is said once, in words. */
function PlaceRow({ href, icon, title, line }: { href: string; icon: React.ReactNode; title: string; line: string }) {
  return (
    <ListRow className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
      {icon}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link href={href} className="row-link font-semibold text-base-content no-underline">{title}</Link>
        <span className="text-sm text-secondary">{line}</span>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
    </ListRow>
  );
}

/** A group on Me, under its own heading. */
function Group({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <Heading level={2} size={5} id={id}>{title}</Heading>
      {children}
    </section>
  );
}

/**
 * PLAT-01 VISIT-11 LMS-02: who is signed in on this phone, their lists, their
 * settings, and the way out (always last). One column at every width, as on
 * Notices, so nothing runs past the others on a wide screen.
 */
export default async function MePage() {
  const [me, training, notices, news, { lang, t, terms, f }, titleForm, tasks, taskCounts, hours, time, off, calendar] = await Promise.all([signedIn(), getMyTraining(), getNotifications(), getMyContent(), getWords(), getTitleForm(), getMyTasks(), getMyTaskCounts(), getMyHours(), getMyTime(), getMyTimeOff(), getMyCalendar()]);
  // SUP-03 (D-85): only people with the Consultant role have a supervision target (D-71).
  const supervision = me.roles.includes("consultant") ? await getMySupervision() : null;
  const thisMonth = supervision?.months[0];
  const hw = hoursWords(lang).staff;
  const tw = hoursWords(lang).time;
  const auth = authWords(lang);
  const toFinish = training.items.filter((c) => !c.completedOn).length;
  const newsWaiting = news ? news.cards.length + news.more : 0;
  const icon = "size-5 shrink-0 text-primary";

  return (
    <>
      <AppBar title={t.me.title} sync />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        <OutboxNotice />
        <Card>
          <CardBody className="flex-row items-center gap-3">
            <Avatar color="primary" size="lg" aria-hidden>{initials(null, me.name)}</Avatar>
            <div className="flex min-w-0 flex-col">
              <Heading level={2} size={5} className="truncate" title={me.name}>{me.name}</Heading>
              <span className="truncate text-sm text-secondary">{me.title || me.roles.map((r) => terms.staffRole[r]).join(", ")}</span>
              <span className="truncate text-sm text-secondary" title={me.email}>{me.email}</span>
            </div>
          </CardBody>
        </Card>

        <Group id="me-lists" title={t.me.yourLists}>
          <Card className="overflow-hidden">
            <CardBody className="p-0">
              <List aria-labelledby="me-lists">
                {/* TASK-04: what the office or the BCBA asked this person to do. */}
                <PlaceRow href="/tasks" icon={<ListTodo aria-hidden className={icon} />} title={t.tasks.title} line={t.tasks.meLine(taskCounts.overdue, taskCounts.dueToday, tasks.counts.not_done)} />
                {/* QA-01: report what happened at a visit, and see the review. */}
                <PlaceRow href="/incidents" icon={<ShieldAlert aria-hidden className={icon} />} title={t.incidents.title} line={t.incidents.placeRow} />
                {/* PLAT-04: visits sent back and credentials to renew. */}
                <PlaceRow href="/notifications" icon={<Bell aria-hidden className={icon} />} title={t.notices.title} line={notices.unread ? t.notices.unread(notices.unread) : t.notices.noneUnread} />
                {/* CONTENT-02: announcements and library articles from the office. */}
                <PlaceRow href="/library" icon={<Newspaper aria-hidden className={icon} />} title={t.library.title} line={newsWaiting ? t.library.waiting(newsWaiting) : t.library.meText} />
                {/* LMS-02: the courses the office gave this person; always here, so the page is never hard to find. */}
                <PlaceRow
                  href="/training"
                  icon={<GraduationCap aria-hidden className={icon} />}
                  title={t.me.myTraining}
                  line={training.items.length === 0 ? t.training.noCourses : toFinish ? t.me.coursesToFinish(toFinish) : t.me.allFinished}
                />
                {/* SCHED-03: the hours the office books visits inside. */}
                <PlaceRow href="/me/hours" icon={<Clock aria-hidden className={icon} />} title={hw.mine} line={hw.meLine(hours.windows.length)} />
                {/* TIME-01: work outside visits, so it is paid. */}
                <PlaceRow href="/time" icon={<Timer aria-hidden className={icon} />} title={tw.mine} line={time.weekMinutes ? tw.meLine(f.duration(time.weekMinutes)) : tw.meNone} />
                {/* SUP-03 (D-85): this month's supervision against the agency's target. */}
                {supervision && thisMonth && (
                  <PlaceRow
                    href="/me/supervision"
                    icon={<ClipboardCheck aria-hidden className={icon} />}
                    title={t.supervision.title}
                    line={thisMonth.state === "no_hours" ? t.supervision.meNoHours : t.supervision.meLine(thisMonth.minutes, thisMonth.targetMinutes, thisMonth.meetings, supervision.target.meetings)}
                  />
                )}
                {/* PTO-01: ask for time off and see what was decided. */}
                <PlaceRow href="/time-off" icon={<CalendarOff aria-hidden className={icon} />} title={hoursWords(lang).off.mine} line={hoursWords(lang).off.meLine(off.items.filter((r) => r.status === "requested").length)} />
                {/* CAL-02 (D-86): the person's own work in their own calendar, while the agency offers it. */}
                {calendar && (
                  <PlaceRow
                    href="/me/calendar"
                    icon={<CalendarCheck aria-hidden className={icon} />}
                    title={calendarSyncWords(lang).mine.title}
                    line={calendar.connection ? terms.calendarState[calendar.connection.state] : calendarSyncWords(lang).mine.notConnected}
                  />
                )}
              </List>
            </CardBody>
          </Card>
        </Group>

        <Group id="me-settings" title={t.me.settings}>
          <LanguageSetting />
          <TitleFormSetting saved={titleForm} />
          {/* PLAT-01: the app lock code, kept only on this phone. */}
          <Card>
            <CardBody className="gap-3">
              <div className="flex items-start gap-3">
                <Lock aria-hidden className={`mt-0.5 ${icon}`} />
                <div className="flex flex-col gap-0.5">
                  <Heading level={3} size={6}>{t.me.lockCode}</Heading>
                  <span className="text-sm text-secondary">{t.me.lockCodeText}</span>
                </div>
              </div>
              <ChangeLockCode lang={lang} userId={me.id} />
            </CardBody>
          </Card>
        </Group>

        <Group id="me-account" title={t.me.account}>
          <Card>
            <CardBody className="flex-row items-start gap-3">
              <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold">{t.me.twoStepOn}</span>
                <span className="text-sm text-secondary">{t.me.twoStepText}</span>
              </div>
            </CardBody>
          </Card>
          <SignOutButton label={auth.signOut} />
        </Group>
      </main>
    </>
  );
}
