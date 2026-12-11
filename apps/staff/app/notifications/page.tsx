import type { Metadata } from "next";
import { Badge, Button, Card, CardBody, EmptyState, List, ListColGrow, ListRow } from "@wizeworks/silicaui-react";
import { NOTIFICATION_PAGE_SIZE, type NotificationKind } from "@tendline/contracts";
import { AlertTriangle, Archive, Bell, CalendarDays, IdCard, Inbox, MapPin, Megaphone, QrCode, Timer, Undo2, type LucideIcon } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { received } from "@/lib/crisis";
import { words } from "@/lib/words";
import { readerToday } from "@/lib/zone";
import { getWords } from "@/lib/lang";
import { readAllNotices } from "./actions";
import { getNotifications } from "./data";
import { NoticeLink } from "./notice-link";

export const metadata: Metadata = { title: "Notices" };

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
  records_due: { icon: Archive, tone: "text-warning" },
  content_reminder: { icon: Megaphone, tone: "text-primary" },
};

/**
 * PLAT-04: the signed-in person's notices, newest first. A notice names a
 * client by initials only. Opening one marks it read; the email that tells
 * the person about new notices links here and names nobody.
 */
export default async function NotificationsPage() {
  const [list, today, { lang }] = await Promise.all([getNotifications(), readerToday(), getWords()]);
  const description =
    list.unread === 0
      ? "Nothing unread. Authorizations, credentials, referrals, visits and card scans that need you show here."
      : `${list.unread} unread. Open a notice to go to the record it is about.`;

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <PageHeader
        title="Notices"
        description={description}
        actions={
          list.unread > 0 ? (
            <form action={readAllNotices}>
              <Button type="submit">Mark all as read</Button>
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
                        {words.notification[n.kind](n.days)}
                      </NoticeLink>
                      <span className="text-sm text-secondary">
                        {n.subject ? [n.subject, n.service && words.service[n.service]].filter(Boolean).join(" · ") : "The record is no longer on file"}
                      </span>
                    </ListColGrow>
                    {/* Beside the words from 640 px; under them, lined up with the words, on a phone. */}
                    <span className="ml-8 flex basis-full items-center gap-2 text-sm text-secondary sm:ml-0 sm:basis-auto">
                      {!n.read && (
                        <Badge size="sm" variant="soft" color="primary">
                          New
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
              title="No notices yet"
              description="Authorizations ending or low on units, credentials to renew, referrals near their answer time and visits sent back to you show here. An email tells you when new ones arrive."
            />
          )}
          {list.items.length === NOTIFICATION_PAGE_SIZE && (
            <p className="pb-2 text-sm text-secondary">Showing the newest {NOTIFICATION_PAGE_SIZE}.</p>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
