// Today's side panels for Operations (DASH-02) and BCBA supervisors (DASH-03).
// Each shows only when the person's roles give it data; the page decides that.
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListColGrow, ListRow } from "@wizeworks/silicaui-react";
import type { HoursReport, OverdueNote, ReferralSummary } from "@tendline/contracts";
import { CircleCheck } from "@tendline/ui/icons";
import { MeterList } from "@/app/reports/meter-list";
import { ReferralClock } from "@/app/referrals/referrals-table";
import { listName } from "@/lib/clients";
import { hours, tenths } from "@/lib/reports";
import { clock, shortWeekday } from "@/lib/visits";

/** How many rows a side list shows before "See all". */
export const SHORT_LIST = 5;
const SEE_ALL = "link link-primary shrink-0 text-sm font-semibold";

function PanelHead({ title, all }: { title: string; all?: { href: string; label: string } | null }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <Heading level={2} size={5}>
        {title}
      </Heading>
      {all && (
        <Link href={all.href} className={SEE_ALL}>
          {all.label}
        </Link>
      )}
    </div>
  );
}

/** DASH-02, REF-04: new referrals, the one with least time left first. */
export function ReferralsOnClock({ items, total }: { items: ReferralSummary[]; total: number }) {
  const shown = items.slice(0, SHORT_LIST);
  return (
    <Card>
      <CardBody className="gap-1">
        <PanelHead title="Referrals on the clock" all={total > SHORT_LIST ? { href: "/referrals", label: `See all ${total}` } : null} />
        {shown.length ? (
          <List>
            {shown.map((r) => (
              <ListRow key={r.id} className="relative flex-wrap items-start gap-x-3 gap-y-1 px-0 py-2.5">
                <ListColGrow className="flex min-w-0 basis-40 flex-col gap-0.5">
                  <Link href={`/referrals?referral=${r.id}`} className="link link-hover font-semibold after:absolute after:inset-0">
                    {listName(r)}
                  </Link>
                  <span className="text-sm text-secondary">
                    <ReferralClock r={r} />
                  </span>
                </ListColGrow>
              </ListRow>
            ))}
          </List>
        ) : (
          <EmptyState icon={<CircleCheck aria-hidden />} title="No referral waits for an answer" description="New referrals show here with the time left on their 24-hour clock." />
        )}
      </CardBody>
    </Card>
  );
}

/** DASH-03: the supervisor's people this month, each against their target so far. */
export function TeamHours({ report }: { report: HoursReport }) {
  return (
    <Card>
      <CardBody className="gap-3">
        <PanelHead title="Team hours this month" all={{ href: "/reports/hours", label: "Open report" }} />
        {report.rows.length ? (
          <>
            <MeterList
              compact
              label="Team hours this month"
              meters={report.rows.map((row) => ({
                key: row.key,
                label: row.label,
                href: `/reports/hours?staff=${row.key}`,
                value: row.hours,
                max: row.targetToDate,
                figure: row.targetToDate === null ? hours(row.hours) : `${tenths(row.hours)} / ${hours(row.targetToDate)}`,
                missing: "No target set",
              }))}
            />
            <p className="text-sm text-secondary">Bar: hours delivered, filled to the target for the month so far.</p>
          </>
        ) : (
          <EmptyState
            icon={<CircleCheck aria-hidden />}
            title="Nobody reports to you"
            description="People whose supervisor you are show here with their hours against target."
          />
        )}
      </CardBody>
    </Card>
  );
}

/** DASH-03: notes not signed a day after check-out, oldest first. Clients as initials. */
export function NotesOverdue({ items, hours }: { items: OverdueNote[]; hours: number }) {
  const shown = items.slice(0, SHORT_LIST);
  return (
    <Card id="notes-overdue" className="scroll-mt-6">
      <CardBody className="gap-1">
        <PanelHead title="Notes overdue" />
        {shown.length ? (
          <>
            <List>
              {shown.map((n) => (
                <ListRow key={n.visitId} className="relative flex-wrap items-start gap-x-3 gap-y-1 px-0 py-2.5">
                  <ListColGrow className="flex min-w-0 basis-40 flex-col gap-0.5">
                    <Link href={`/visits/${n.visitId}`} className="link link-hover font-semibold after:absolute after:inset-0">
                      {n.staff.name}
                    </Link>
                    <span className="text-sm text-secondary">
                      {n.client} · Checked out {shortWeekday(n.checkedOut.day)}, {clock(n.checkedOut.time)}
                      {n.sentBack && " · Sent back"}
                    </span>
                  </ListColGrow>
                </ListRow>
              ))}
            </List>
            {items.length > SHORT_LIST && <p className="pt-2 text-sm text-secondary">And {items.length - SHORT_LIST} more, newer than these.</p>}
          </>
        ) : (
          <EmptyState icon={<CircleCheck aria-hidden />} title="No notes are overdue" description={`A note not signed ${hours} hours after check-out shows here.`} />
        )}
      </CardBody>
    </Card>
  );
}
