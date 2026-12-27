import { Badge, Button, Card, Table } from "@wizeworks/silicaui-react";
import { listSort, MY_NOTICE_FILTERS, sortRows, type NotificationKind } from "@tendline/contracts";
import { AlertTriangle, Archive, Bell, CalendarCheck, CalendarDays, CalendarX, Clock, FileClock, GraduationCap, IdCard, Inbox, ListTodo, MapPin, Megaphone, MessageCircleQuestion, MessagesSquare, Printer, QrCode, ShieldAlert, Timer, type LucideIcon, Undo2 } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexFilters, ListRows, SortHead } from "@/components/list-parts";
import { NoneFound } from "@/components/none-found";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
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

const SORTS = ["notice", "about", "when"] as const; // slop-ok: the columns of this one table
/** The newest first. */
const START = "-when";

/**
 * PLAT-04: the consultant's notices, newest first, each with its day and time on the reader's clock. A visit sent back
 * opens its log; other notices are the office's to act on, so they only inform. Unread first; All holds the read ones too.
 * D-131, D-159, the index page standard: the search bar with one filter, Which notices (Unread or All, kept as
 * `?tab=all`), then the table. Mark all read is the page's own button.
 */
export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ tab?: string; sort?: string }> }) {
  const raw = await searchParams;
  const all = raw.tab === "all";
  const [list, today, { t, terms, f }] = await Promise.all([getNotifications(), readerToday(), getWords()]);
  const w = t.notices;
  const columns = {
    notice: { key: "notice", label: w.notice, holds: "text" },
    about: { key: "about", label: w.about, holds: "text" },
    when: { key: "when", label: w.when, holds: "date" },
  } satisfies Record<(typeof SORTS)[number], SortColumn>;
  const shown = (all ? list.items : list.items.filter((n) => !n.read)).map((n) => ({
    n,
    href: fieldHref(n),
    title: terms.notification[n.kind](n.days),
    about: n.subject ? [n.subject, n.service && terms.service[n.service]].filter(Boolean).join(" · ") : isOwn(n) ? "" : w.gone,
  }));
  const rows = sortRows(shown, listSort(raw.sort, SORTS, START), { notice: (x) => x.title, about: (x) => x.about, when: (x) => `${x.n.at.day}T${x.n.at.time}` });
  return (
    <ListSearch>
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede
          actions={
            list.unread > 0 && (
              <form action={readAllNotices}>
                <Button type="submit">{w.markAll}</Button>
              </form>
            )
          }
        >
          {list.unread ? w.unread(list.unread) : w.allRead}
        </PageLede>
        <IndexList
          toolbar={
            <IndexFilters
              find="findNotice"
              filters={[{ key: "tab", label: w.tabs, icon: "status", start: "unread", options: MY_NOTICE_FILTERS.map((x) => ({ value: x, label: x === "all" ? w.allTab : w.unreadTab, count: x === "all" ? list.items.length : list.unread })) }]}
              sorts={{ columns: Object.values(columns), start: START }}
            />
          }
        >
          <ListRows
            rows={rows.map((x) => ({ id: x.n.id, text: `${x.title} ${x.about}` }))}
            empty={rows.length ? <NoneFound title={t.index.noMatch} text={t.index.noMatchText} /> : <NoneFound icon={<Bell aria-hidden />} title={list.items.length ? w.allRead : w.empty} text={list.items.length ? w.allReadText : w.emptyText} />}
          >
            <Card>
              <Table size="sm" stack="xl">
                <thead>
                  <tr>
                    <SortHead column={columns.notice} start={START} />
                    <SortHead column={columns.about} start={START} />
                    <SortHead column={columns.when} start={START} />
                    <RowOpenHead label={t.index.open} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ n, href, title, about }) => {
                    const Icon = ICON[n.kind];
                    const look = n.read ? "text-secondary" : "font-semibold";
                    return (
                      <RowShown key={n.id} id={n.id}>
                        <tr className={href ? `row-link-host ${ROW_ROOM}` : ""}>
                          <th scope="row" className="font-normal @max-xl:basis-full">
                            <span className="flex items-center gap-3">
                              <Icon aria-hidden className={`size-5 flex-none ${n.read ? "text-secondary" : n.kind === "referral_overdue" ? "text-error" : "text-warning"}`} />
                              {href ? <NoticeLink id={n.id} href={href} read={n.read} className={`row-link ${look}`}>{title}</NoticeLink> : <span className={look}>{title}</span>}
                              {!n.read && <Badge size="sm" variant="soft" color="primary">{w.isNew}</Badge>}
                            </span>
                          </th>
                          <td className={`text-secondary @max-xl:basis-full ${about || !href ? "" : "@max-xl:hidden"}`}>{[about, !href && n.subject ? w.atOffice : ""].filter(Boolean).join(" · ")}</td>
                          <td className="whitespace-nowrap">
                            <time dateTime={`${n.at.day}T${n.at.time}`} className="tabular-nums">{f.label(f.dayTime(n.at, today))}</time>
                          </td>
                          {href ? <RowOpen /> : <td className="@max-xl:hidden" />}
                        </tr>
                      </RowShown>
                    );
                  })}
                </tbody>
              </Table>
            </Card>
          </ListRows>
        </IndexList>
      </main>
    </ListSearch>
  );
}
