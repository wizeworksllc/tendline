// Today's side panels for Operations (DASH-02) and BCBA supervisors (DASH-03).
// Each shows only when the person's roles give it data; the page decides that.
// D-62: a panel shows its first SHORT_LIST rows, its count in the heading, and
// "See all N" to the page that lists every one.
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListColGrow, ListRow } from "@wizeworks/silicaui-react";
import type { HoursReport, OverdueNote, ReferralSummary } from "@tendline/contracts";
import { AlertTriangle, CircleCheck } from "@tendline/ui/icons";
import { MeterList } from "@/app/reports/meter-list";
import { ReferralClock } from "@/app/referrals/referrals-table";
import { listName } from "@/lib/clients";
import { clockLinks } from "@/lib/referrals";
import { hours, tenths } from "@/lib/reports";
import { getWords } from "@/lib/lang";

/** How many rows a panel on Today shows before "See all" (D-62). */
export const SHORT_LIST = 3;
/** A panel row: the words grow on the left, a badge or bar keeps its place on the right, whatever the lengths. */
export const PANEL_ROW = "relative flex-nowrap items-start gap-3 px-0 py-2.5";
export const PANEL_ROW_TEXT = "flex min-w-0 flex-1 flex-col gap-0.5";
export const SEE_ALL = "link link-primary inline-flex min-h-11 shrink-0 items-center text-sm font-semibold sm:min-h-0";

/** A panel's heading, with its count when it has one, and the link to the whole list. */
export async function PanelHead({ title, count, all }: { title: string; count?: number; all?: { href: string; label: string } | null }) {
  const t = (await getWords()).t.visits.today;
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <Heading level={2} size={5}>
        {count ? t.counted(title, count) : title}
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
export async function ReferralsOnClock({ items, late }: { items: ReferralSummary[]; late: number }) {
  const t = (await getWords()).t.visits.today;
  const shown = items.slice(0, SHORT_LIST);
  const links = clockLinks(items.length, late);
  return (
    <Card>
      <CardBody className="gap-1">
        <PanelHead title={t.referrals} count={items.length} all={links.all ? { href: links.all, label: t.seeAll(items.length) } : null} />
        {shown.length ? (
          <>
            <List>
              {shown.map((r) => (
                <ListRow key={r.id} className={PANEL_ROW}>
                  <ListColGrow className={PANEL_ROW_TEXT}>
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
            {links.late && (
              <Link href={links.late} className={`${SEE_ALL} gap-1.5 text-error`}>
                <AlertTriangle aria-hidden className="size-4" />
                {t.seeLate(late)}
              </Link>
            )}
          </>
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
  const rows = report.rows.slice(0, SHORT_LIST);
  return (
    <Card>
      <CardBody className="gap-3">
        <PanelHead
          title={t.team}
          count={report.rows.length}
          all={{ href: "/reports/hours", label: report.rows.length > SHORT_LIST ? t.seeAll(report.rows.length) : t.openReport }}
        />
        {rows.length ? (
          <>
            <MeterList
              compact
              label={t.team}
              meters={rows.map((row) => ({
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

/** DASH-03: notes not signed a day after check-out, oldest first. CLIENT-01: the client as the API names them for this reader. */
export async function NotesOverdue({ items, hours }: { items: OverdueNote[]; hours: number }) {
  const { t: words, f } = await getWords();
  const t = words.visits.today;
  const shown = items.slice(0, SHORT_LIST);
  return (
    <Card>
      <CardBody className="gap-1">
        <PanelHead title={t.notesOverdue} count={items.length} all={items.length ? { href: "/visits/notes", label: t.seeAll(items.length) } : null} />
        {shown.length ? (
          <List>
            {shown.map((n) => (
              <ListRow key={n.visitId} className={PANEL_ROW}>
                <ListColGrow className={PANEL_ROW_TEXT}>
                  <Link href={`/visits/${n.visitId}`} className="link link-hover font-semibold after:absolute after:inset-0">
                    {n.staff.name}
                  </Link>
                  <span className="text-sm text-secondary">
                    {t.checkedOut(n.client.name, f.shortDay(n.checkedOut.day), f.clock(n.checkedOut.time))}
                    {n.sentBack && t.sentBackMark}
                  </span>
                </ListColGrow>
              </ListRow>
            ))}
          </List>
        ) : (
          <EmptyState icon={<CircleCheck aria-hidden />} title={t.noneOverdue} description={t.noneOverdueText(hours)} />
        )}
      </CardBody>
    </Card>
  );
}
