import { Badge, Button, Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { MY_NOTICE_FILTERS, noticeDays, type NotificationKind } from "@tendline/contracts";
import { AlertTriangle, Archive, Bell, CalendarCheck, CalendarDays, CalendarX, ChevronRight, Clock, FileClock, GraduationCap, IdCard, Inbox, ListTodo, MapPin, Megaphone, MessageCircleQuestion, MessagesSquare, Printer, QrCode, ShieldAlert, Timer, type LucideIcon, Undo2 } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { IndexFilters } from "@/components/index-filters";
import { IndexList } from "@/components/index-parts";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { readAllNotices } from "./actions";
import { getNotifications } from "./data";
import { fieldHref, isOwn } from "./href";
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
  referral_next_step: Clock,
  visit_sent_back: Undo2,
  card_inactive_scan: QrCode,
  card_far_scans: MapPin,
  card_reprint_needed: Printer,
  records_due: Archive,
  content_reminder: Megaphone,
  content_published: Megaphone,
  task_assigned: ListTodo,
  task_overdue: ListTodo,
  task_moved: ListTodo,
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
  course_given: GraduationCap,
};

/**
 * PLAT-04: the consultant's notices, newest first, under a heading for each day
 * on the reader's clock (Today, Yesterday, then the day), with only the time on
 * each row, as on the staff Notices page. A visit sent back opens its note;
 * other notices are the office's to act on, so they only inform. Unread first; All holds the read ones too.
 * D-131, the index page standard: one filter, Which notices (Unread or All, kept as `?tab=all`), with Mark
 * all read at the end of its row, then the days.
 */
export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const all = (await searchParams).tab === "all";
  const [list, today, { t, terms, f }] = await Promise.all([getNotifications(), readerToday(), getWords()]);
  const shown = all ? list.items : list.items.filter((n) => !n.read);
  return (
    <>
      <AppBar title={t.notices.title} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        {/* D-143: the toolbar sits in a card of its own above the days. */}
        <IndexList
          cards
          toolbar={
            <IndexFilters
              path="/notifications"
              title={t.notices.title}
              filters={[
                {
                  key: "tab",
                  label: t.notices.tabs,
                  place: "row",
                  start: "unread",
                  options: MY_NOTICE_FILTERS.map((x) => ({ value: x, label: x === "all" ? t.notices.allTab : t.notices.unreadTab, count: x === "all" ? list.items.length : list.unread })),
                },
              ]}
            >
              {list.unread > 0 && (
                <form action={readAllNotices}>
                  <Button type="submit">{t.notices.markAll}</Button>
                </form>
              )}
            </IndexFilters>
          }
        >
          {null}
        </IndexList>
        {shown.length ? (
          noticeDays(shown, today).map((d) => (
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
                              {n.subject ? [n.subject, n.service && terms.service[n.service]].filter(Boolean).join(" · ") : isOwn(n) ? "" : t.notices.gone}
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
              <EmptyState icon={<Bell aria-hidden />} title={list.items.length ? t.notices.allRead : t.notices.empty} description={list.items.length ? t.notices.allReadText : t.notices.emptyText} />
            </CardBody>
          </Card>
        )}
      </main>
    </>
  );
}
