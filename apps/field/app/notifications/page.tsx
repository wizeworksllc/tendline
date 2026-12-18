import { Badge, Button, Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { noticeDays, type NotificationKind } from "@tendline/contracts";
import { AlertTriangle, Archive, Bell, CalendarCheck, CalendarDays, CalendarX, ChevronRight, FileClock, IdCard, Inbox, ListTodo, MapPin, Megaphone, MessageCircleQuestion, MessagesSquare, Printer, ShieldAlert, QrCode, Timer, Undo2, type LucideIcon } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { readAllNotices } from "./actions";
import { getNotifications } from "./data";
import { fieldHref } from "./href";
import { NoticeLink } from "./notice-link";

export async function generateMetadata() {
  return { title: (await getWords()).t.notices.title };
}

const ICON: Record<NotificationKind, LucideIcon> = {
  authorization_ending: CalendarDays,
  authorization_units_low: Timer,
  credential_expiring: IdCard,
  referral_due_soon: Inbox,
  referral_overdue: AlertTriangle,
  visit_sent_back: Undo2,
  card_inactive_scan: QrCode,
  card_far_scans: MapPin,
  card_reprint_needed: Printer,
  records_due: Archive,
  content_reminder: Megaphone,
  content_published: Megaphone,
  task_assigned: ListTodo,
  task_overdue: ListTodo,
  report_due: FileClock,
  report_late: FileClock,
  question_asked: MessageCircleQuestion,
  question_answered: MessageCircleQuestion,
  time_sent_back: Undo2,
  incident_reported: ShieldAlert,
  incident_reviewed: ShieldAlert,
  time_off_approved: CalendarCheck,
  time_off_declined: CalendarX,
  message_received: MessagesSquare,
};


/**
 * PLAT-04: the consultant's notices, newest first, under a heading for each day
 * on the reader's clock (Today, Yesterday, then the day), with only the time on
 * each row, as on the staff Notices page. A visit sent back opens its note;
 * other notices are the office's to act on, so they only inform.
 */
export default async function NotificationsPage() {
  const [list, today, { t, terms, f }] = await Promise.all([getNotifications(), readerToday(), getWords()]);
  return (
    <>
      <AppBar start={<BackLink href="/me" label={t.notices.backToMe} />} title={t.notices.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:max-w-3xl md:gap-5 lg:pb-12`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-prose text-sm text-secondary md:text-base">
            {list.unread ? t.notices.unread(list.unread) : t.notices.noneUnread}.
          </p>
          {list.unread > 0 && (
            <form action={readAllNotices}>
              <Button type="submit">{t.notices.markAll}</Button>
            </form>
          )}
        </div>
        {list.items.length ? (
          noticeDays(list.items, today).map((d) => (
            <section key={d.day} aria-labelledby={`day-${d.day}`} className="flex flex-col gap-2">
              <Heading level={2} size={5} id={`day-${d.day}`}>
                {d.when === "today" ? t.notices.today : d.when === "yesterday" ? t.notices.yesterday : f.label(f.longDay(d.day))}
              </Heading>
              <Card>
                <CardBody>
                  <List>
                    {d.items.map((n) => {
                      const Icon = ICON[n.kind];
                      const href = fieldHref(n);
                      const title = terms.notification[n.kind](n.days);
                      const body = (
                        <>
                          <Icon aria-hidden className={`size-5 shrink-0 ${n.read ? "text-secondary" : n.kind === "referral_overdue" ? "text-error" : "text-warning"}`} />
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className={n.read ? "text-secondary" : "font-semibold"}>{title}</span>
                            <span className="text-sm text-secondary">
                              {n.subject ? [n.subject, n.service && terms.service[n.service]].filter(Boolean).join(" · ") : t.notices.gone}
                              {!href && n.subject ? ` · ${t.notices.atOffice}` : ""}
                            </span>
                            <span className="flex items-center gap-2 text-sm text-secondary">
                              {!n.read && (
                                <Badge size="sm" variant="soft" color="primary">
                                  {t.notices.isNew}
                                </Badge>
                              )}
                              <time dateTime={`${n.at.day}T${n.at.time}`} className="tabular-nums">
                                {f.clock(n.at.time)}
                              </time>
                            </span>
                          </span>
                        </>
                      );
                      return (
                        <ListRow key={n.id} className="p-0">
                          {href ? (
                            <NoticeLink id={n.id} href={href} read={n.read} className="flex min-h-14 w-full items-start gap-3 rounded-field px-1 py-3 text-base-content no-underline hover:bg-base-200">
                              {body}
                              <ChevronRight aria-hidden className="size-4 shrink-0 self-center text-secondary" />
                            </NoticeLink>
                          ) : (
                            <div className="flex min-h-14 w-full items-start gap-3 px-1 py-3">{body}</div>
                          )}
                        </ListRow>
                      );
                    })}
                  </List>
                </CardBody>
              </Card>
            </section>
          ))
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<Bell aria-hidden />} title={t.notices.empty} description={t.notices.emptyText} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
