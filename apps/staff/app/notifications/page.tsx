import type { Metadata } from "next";
import { Badge, Button, Card, CardBody, EmptyState, List, ListColGrow, ListRow } from "@wizeworks/silicaui-react";
import { NOTIFICATION_PAGE_SIZE, type NotificationKind } from "@tendline/contracts";
import { AlertTriangle, Archive, Bell, CalendarDays, IdCard, Inbox, MapPin, Megaphone, Printer, QrCode, Timer, Undo2, type LucideIcon } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { received } from "@/lib/crisis";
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
  visit_sent_back: { icon: Undo2, tone: "text-warning" },
  card_inactive_scan: { icon: QrCode, tone: "text-error" },
  card_far_scans: { icon: MapPin, tone: "text-error" },
  card_reprint_needed: { icon: Printer, tone: "text-warning" },
  records_due: { icon: Archive, tone: "text-warning" },
  content_reminder: { icon: Megaphone, tone: "text-primary" },
  content_published: { icon: Megaphone, tone: "text-primary" },
};

/**
 * PLAT-04: the signed-in person's notices, newest first. A notice names a
 * client by initials only. Opening one marks it read; the email that tells
 * the person about new notices links here and names nobody.
 */
export default async function NotificationsPage() {
  const [list, today, { lang, t: words, terms }] = await Promise.all([getNotifications(), readerToday(), getWords()]);
  const t = words.visits.notices;
  const description = list.unread === 0 ? t.nothingUnread : t.unread(list.unread);

  return (
    <div className="flex max-w-4xl flex-col gap-6">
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

      <Card>
        <CardBody className="gap-1 py-2">
          {list.items.length ? (
            <List>
              {list.items.map((n) => {
                const { icon: Icon, tone } = LOOK[n.kind];
                return (
                  <ListRow key={n.id} className="relative flex-wrap items-start gap-x-3 gap-y-0.5 px-0 py-3">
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
                      <span className="text-sm text-secondary">
                        {n.subject ? [n.subject, n.service && terms.service[n.service]].filter(Boolean).join(" · ") : t.gone}
                      </span>
                    </ListColGrow>
                    {/* Beside the words from 640 px; under them, lined up with the words, on a phone. */}
                    <span className="ml-8 flex basis-full items-center gap-2 text-sm text-secondary sm:ml-0 sm:basis-auto">
                      {!n.read && (
                        <Badge size="sm" variant="soft" color="primary">
                          {t.new}
                        </Badge>
                      )}
                      {received(n.at, today, lang)}
                    </span>
                  </ListRow>
                );
              })}
            </List>
          ) : (
            <EmptyState
              icon={<Bell aria-hidden />}
              title={t.none}
              description={t.noneText}
            />
          )}
          {list.items.length === NOTIFICATION_PAGE_SIZE && (
            <p className="pb-2 text-sm text-secondary">{t.newest(NOTIFICATION_PAGE_SIZE)}</p>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
