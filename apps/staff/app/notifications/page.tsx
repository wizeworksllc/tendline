import type { Metadata } from "next";
import { Badge, Button, Card, CardBody, EmptyState, Heading, List, ListColGrow, ListRow } from "@wizeworks/silicaui-react";
import { NOTIFICATION_PAGE_SIZE, noticeDays, type NotificationKind } from "@tendline/contracts";
import { AlertTriangle, Archive, Bell, CalendarCheck, CalendarDays, CalendarX, Clock, FileClock, GraduationCap, IdCard, Inbox, ListTodo, MapPin, Megaphone, MessageCircleQuestion, MessagesSquare, Printer, QrCode, ShieldAlert, Timer, type LucideIcon, Undo2 } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { readerToday } from "@/lib/zone";
import { getWords } from "@/lib/lang";
import { readAllNotices } from "./actions";
import { getNotifications } from "./data";
import { NoticeLink } from "./notice-link";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.notices.title };
}

/** The picture beside each kind of notice. A notice past its time is red; the others are amber. */
const LOOK: Record<NotificationKind, { icon: LucideIcon; tone: "text-warning" | "text-error" | "text-primary" }> = {
  authorization_ending: { icon: CalendarDays, tone: "text-warning" },
  authorization_units_low: { icon: Timer, tone: "text-warning" },
  credential_expiring: { icon: IdCard, tone: "text-warning" },
  referral_due_soon: { icon: Inbox, tone: "text-warning" },
  referral_overdue: { icon: AlertTriangle, tone: "text-error" },
  referral_next_step: { icon: Clock, tone: "text-primary" },
  visit_sent_back: { icon: Undo2, tone: "text-warning" },
  card_inactive_scan: { icon: QrCode, tone: "text-error" },
  card_far_scans: { icon: MapPin, tone: "text-error" },
  card_reprint_needed: { icon: Printer, tone: "text-warning" },
  records_due: { icon: Archive, tone: "text-warning" },
  content_reminder: { icon: Megaphone, tone: "text-primary" },
  content_published: { icon: Megaphone, tone: "text-primary" },
  task_assigned: { icon: ListTodo, tone: "text-primary" },
  task_overdue: { icon: ListTodo, tone: "text-error" },
  task_moved: { icon: ListTodo, tone: "text-primary" },
  report_due: { icon: FileClock, tone: "text-warning" },
  report_late: { icon: FileClock, tone: "text-error" },
  question_asked: { icon: MessageCircleQuestion, tone: "text-primary" },
  question_answered: { icon: MessageCircleQuestion, tone: "text-primary" },
  time_sent_back: { icon: Undo2, tone: "text-warning" },
  incident_reported: { icon: ShieldAlert, tone: "text-warning" },
  incident_reviewed: { icon: ShieldAlert, tone: "text-primary" },
  time_off_approved: { icon: CalendarCheck, tone: "text-primary" },
  time_off_declined: { icon: CalendarX, tone: "text-warning" },
  message_received: { icon: MessagesSquare, tone: "text-primary" },
  course_given: { icon: GraduationCap, tone: "text-primary" },
};

/**
 * PLAT-04: the signed-in person's notices, newest first, under a heading for
 * each day on the reader's clock. Each row says what happened, then what it is
 * about ("Referral · Vang, Itzel · Crisis"), and the time.
 * CLIENT-01: the API names a client in full or by initials, by who is reading.
 * Opening one marks it read; the email about new notices names nobody.
 */
export default async function NotificationsPage() {
  const [list, today, { t: words, terms, f }] = await Promise.all([getNotifications(), readerToday(), getWords()]);
  const t = words.visits.notices;
  const description = list.unread === 0 ? t.nothingUnread : t.unread(list.unread);

  return (
    <div className="flex max-w-4xl flex-col gap-page">
      <PageHeader
        title={t.title}
        description={description}
        actions={
          list.unread > 0 ? (
            <form action={readAllNotices}>
              <Button type="submit">{t.markAll}</Button>
            </form>
          ) : undefined
        }
      />

      {list.items.length ? (
        noticeDays(list.items, today).map((d) => (
          <section key={d.day} aria-labelledby={`day-${d.day}`} className="flex flex-col gap-2">
            <Heading level={2} size={5} id={`day-${d.day}`}>
              {d.when === "today" ? t.today : d.when === "yesterday" ? t.yesterday : f.label(f.longDay(d.day))}
            </Heading>
            <Card>
              <CardBody className="gap-1 py-1">
                <List>
                  {d.items.map((n) => {
                    const { icon: Icon, tone } = LOOK[n.kind];
                    const about = n.subject ? [terms.notificationAbout[n.kind], n.subject, n.service && terms.service[n.service]].filter(Boolean).join(" · ") : t.gone;
                    return (
                      // The whole row opens the notice (the link stretches over it), and is at least 44 px tall.
                      <ListRow key={n.id} className="relative min-h-11 flex-wrap items-start gap-x-3 gap-y-1 px-0 py-3">
                        <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${n.read ? "text-secondary" : tone}`} />
                        <ListColGrow className="flex min-w-0 basis-0 flex-col gap-0.5">
                          <NoticeLink
                            id={n.id}
                            href={n.href}
                            read={n.read}
                            className={`link link-hover after:absolute after:inset-0 ${n.read ? "text-secondary" : "font-semibold"}`}
                          >
                            {terms.notification[n.kind](n.days)}
                          </NoticeLink>
                          <span className="text-sm text-secondary">{about}</span>
                        </ListColGrow>
                        {/* Beside the words from 640 px; under them, lined up with the words, on a phone. */}
                        <span className="ml-8 flex basis-full items-center gap-2 text-sm text-secondary sm:ml-0 sm:basis-auto">
                          {!n.read && (
                            <Badge size="sm" variant="soft" color="primary">
                              {t.new}
                            </Badge>
                          )}
                          <time dateTime={`${n.at.day}T${n.at.time}`}>{f.clock(n.at.time)}</time>
                        </span>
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
            <EmptyState icon={<Bell aria-hidden />} title={t.none} description={t.noneText} />
          </CardBody>
        </Card>
      )}
      {list.items.length === NOTIFICATION_PAGE_SIZE && <p className="text-sm text-secondary">{t.newest(NOTIFICATION_PAGE_SIZE)}</p>}
    </div>
  );
}
