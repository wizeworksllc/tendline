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
import { getWords } from "@/lib/lang";

/** How many rows a side list shows before "See all". */
export const SHORT_LIST = 5;
const SEE_ALL = "link link-primary inline-flex min-h-11 shrink-0 items-center text-sm font-semibold sm:min-h-0";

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
export async function ReferralsOnClock({ items, total }: { items: ReferralSummary[]; total: number }) {
  const t = (await getWords()).t.visits.today;
  const shown = items.slice(0, SHORT_LIST);
  return (
    <Card>
      <CardBody className="gap-1">
        <PanelHead title={t.referrals} all={total > SHORT_LIST ? { href: "/referrals", label: t.seeAll(total) } : null} />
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
          <EmptyState icon={<CircleCheck aria-hidden />} title={t.noReferral} description={t.noReferralText} />
        )}
      </CardBody>
    </Card>
  );
}

/** DASH-03: the supervisor's people this month, each against their target so far. */
export async function TeamHours({ report }: { report: HoursReport }) {
  const t = (await getWords()).t.visits.today;
  return (
    <Card>
      <CardBody className="gap-3">
        <PanelHead title={t.team} all={{ href: "/reports/hours", label: t.openReport }} />
        {report.rows.length ? (
          <>
            <MeterList
              compact
              label={t.team}
              meters={report.rows.map((row) => ({
                key: row.key,
                label: row.label,
                href: `/reports/hours?staff=${row.key}`,
                value: row.hours,
                max: row.targetToDate,
                figure: row.targetToDate === null ? hours(row.hours) : `${tenths(row.hours)} / ${hours(row.targetToDate)}`,
                missing: t.noTargetSet,
              }))}
            />
            <p className="text-sm text-secondary">{t.bar}</p>
          </>
        ) : (
          <EmptyState
            icon={<CircleCheck aria-hidden />}
            title={t.nobodyReports}
            description={t.nobodyReportsText}
          />
        )}
      </CardBody>
    </Card>
  );
}

/** DASH-03: notes not signed a day after check-out, oldest first. Clients as initials. */
export async function NotesOverdue({ items, hours }: { items: OverdueNote[]; hours: number }) {
  const { t: words, f } = await getWords();
  const t = words.visits.today;
  const shown = items.slice(0, SHORT_LIST);
  return (
    <Card id="notes-overdue" className="scroll-mt-6">
      <CardBody className="gap-1">
        <PanelHead title={t.notesOverdue} />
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
                      {t.checkedOut(n.client, f.shortDay(n.checkedOut.day), f.clock(n.checkedOut.time))}
                      {n.sentBack && t.sentBackMark}
                    </span>
                  </ListColGrow>
                </ListRow>
              ))}
            </List>
            {items.length > SHORT_LIST && <p className="pt-2 text-sm text-secondary">{t.andMore(items.length - SHORT_LIST)}</p>}
          </>
        ) : (
          <EmptyState icon={<CircleCheck aria-hidden />} title={t.noneOverdue} description={t.noneOverdueText(hours)} />
        )}
      </CardBody>
    </Card>
  );
}
