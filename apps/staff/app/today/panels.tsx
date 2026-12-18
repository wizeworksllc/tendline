// Today's panels (DASH-01 to DASH-03). Each shows only when the person's roles
// give it data and it has something in it; the page decides that.
// D-62: a panel shows its first SHORT_LIST rows and its count in the heading.
// D-63 (layout A): every panel is built the same way, with "See all N" at the
// bottom, so a row of them ends together.
import Link from "next/link";
import { Card, CardBody, Heading, List, ListColGrow, ListRow } from "@wizeworks/silicaui-react";
import type { ClientListItem, ContentToday, MyReportsDue, HoursReport, OverdueNote, ReferralSummary, ApprovalItem, SupervisionReport } from "@tendline/contracts";
import { AlertTriangle, BookOpen, Megaphone, Pin } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { MeterList } from "@/app/reports/meter-list";
import { ReferralClock } from "@/app/referrals/referrals-table";
import { clientLabel, listName, seesAllNames } from "@/lib/clients";
import { dueHref, dueTone } from "@/lib/report-deadlines";
import { currentUser } from "@/lib/session";
import { daysUntil } from "@/lib/format";
import { clockLinks } from "@/lib/referrals";
import { hours, tenths } from "@/lib/reports";
import { visitState } from "@/lib/visits";
import { getWords } from "@/lib/lang";
import { TODAY_CLASS } from "@/lib/today";

/** How many rows a panel on Today shows before "See all" (D-62). */
export const SHORT_LIST = 3;
/** A panel row: the words grow on the left, a badge or bar keeps its place on the right, whatever the lengths. */
export const PANEL_ROW = "relative flex-nowrap items-start gap-3 px-0 py-2.5";
export const PANEL_ROW_TEXT = "flex min-w-0 flex-1 flex-col gap-0.5";
export const SEE_ALL = "link link-primary inline-flex min-h-11 shrink-0 items-center text-sm font-semibold sm:min-h-0";

/** A card's heading with its count when it has one, and a link beside it. Today's visits uses it; the panels use Panel. */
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

/** D-63: one panel. Its heading with the count, its rows, and the link to every one at the bottom. */
export async function Panel({ title, count, children, footer }: { title: string; count: number; children: React.ReactNode; footer?: React.ReactNode }) {
  const t = (await getWords()).t.visits.today;
  return (
    <Card className={TODAY_CLASS.panel}>
      <CardBody className="gap-1">
        <Heading level={2} size={5}>
          {t.counted(title, count)}
        </Heading>
        <div className="flex-1">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">{footer}</div>}
      </CardBody>
    </Card>
  );
}

/** DASH-02, REF-04: new referrals, the one with least time left first. "Referrals late" when every one is past its answer time. */
export async function ReferralsOnClock({ items, late }: { items: ReferralSummary[]; late: number }) {
  const t = (await getWords()).t.visits.today;
  const links = clockLinks(items.length, late);
  return (
    <Panel
      title={late && late === items.length ? t.referralsLate : t.referrals}
      count={items.length}
      footer={
        <>
          {links.all && (
            <Link href={links.all} className={SEE_ALL}>
              {t.seeAll(items.length)}
            </Link>
          )}
          {links.late && (
            <Link href={links.late} className={`${SEE_ALL} gap-1.5 text-error`}>
              <AlertTriangle aria-hidden className="size-4" />
              {t.seeLate(late)}
            </Link>
          )}
        </>
      }
    >
      <List>
        {items.slice(0, SHORT_LIST).map((r) => (
          <ListRow key={r.id} className={PANEL_ROW}>
            <ListColGrow className={PANEL_ROW_TEXT}>
              <Link href={`/referrals?referral=${r.id}`} className="link link-hover font-semibold row-link">
                {listName(r)}
              </Link>
              <span className="text-sm text-secondary">
                <ReferralClock r={r} />
              </span>
            </ListColGrow>
          </ListRow>
        ))}
      </List>
    </Panel>
  );
}

/** DASH-03: the supervisor's people this month, each against their target so far. */
export async function TeamHours({ report }: { report: HoursReport }) {
  const t = (await getWords()).t.visits.today;
  return (
    <Panel
      title={t.team}
      count={report.rows.length}
      footer={
        <Link href="/reports/hours" className={SEE_ALL}>
          {report.rows.length > SHORT_LIST ? t.seeAll(report.rows.length) : t.openReport}
        </Link>
      }
    >
      <MeterList
        compact
        label={t.team}
        meters={report.rows.slice(0, SHORT_LIST).map((row) => ({
          key: row.key,
          label: row.label,
          href: `/reports/hours?staff=${row.key}`,
          value: row.hours,
          max: row.targetToDate,
          figure: row.targetToDate === null ? hours(row.hours) : `${tenths(row.hours)} / ${hours(row.targetToDate)}`,
          missing: t.noTargetSet,
        }))}
      />
      <p className="pt-2 text-sm text-secondary">{t.bar}</p>
    </Panel>
  );
}

/** SUP-03 (D-71): the BCBA's team this month, short of the supervision target first. */
export async function TeamSupervision({ report }: { report: SupervisionReport }) {
  const { t: words } = await getWords();
  const t = words.visits.today;
  const w = words.clinical.supervision;
  const rows = report.rows.filter((x) => x.state !== "no_hours");
  return (
    <Panel
      title={w.team}
      count={rows.length}
      footer={
        <Link href="/reports/supervision" className={SEE_ALL}>
          {rows.length > SHORT_LIST ? t.seeAll(rows.length) : t.openReport}
        </Link>
      }
    >
      <MeterList
        compact
        label={w.team}
        meters={rows.slice(0, SHORT_LIST).map((row) => ({
          key: row.person.id,
          label: row.person.name,
          href: "/reports/supervision",
          value: row.minutes,
          max: row.targetMinutes,
          figure: `${w.minutesOf(row.minutes, row.targetMinutes)} · ${w.meetingsOf(row.meetings, report.target.meetings)}`,
        }))}
      />
      <p className="pt-2 text-sm text-secondary">{w.teamBar}</p>
    </Panel>
  );
}

/** DASH-03: notes not signed a day after check-out, oldest first. CLIENT-01: the client as the API names them for this reader. */
export async function NotesOverdue({ items }: { items: OverdueNote[] }) {
  const { t: words, f } = await getWords();
  const t = words.visits.today;
  return (
    <Panel
      title={t.notesOverdue}
      count={items.length}
      footer={
        <Link href="/visits/notes" className={SEE_ALL}>
          {t.seeAll(items.length)}
        </Link>
      }
    >
      <List>
        {items.slice(0, SHORT_LIST).map((n) => (
          <ListRow key={n.visitId} className={PANEL_ROW}>
            <ListColGrow className={PANEL_ROW_TEXT}>
              <Link href={`/visits/${n.visitId}`} className="link link-hover font-semibold row-link">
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
    </Panel>
  );
}

/** RPT-04 (D-69): the reader's own reports due next, nearest first, each with its state (D-62). */
export async function MyReportsDuePanel({ mine, href, today }: { mine: MyReportsDue; href: string; today: string }) {
  const [{ t: words, terms, f }, me] = await Promise.all([getWords(), currentUser()]);
  const w = words.clinical.today;
  const full = seesAllNames(me?.roles ?? []);
  return (
    <Panel
      title={w.reportsDue}
      count={mine.total}
      footer={
        <Link href={href} className={SEE_ALL}>
          {w.seeAll(mine.total)}
        </Link>
      }
    >
      <List>
        {mine.items.slice(0, SHORT_LIST).map((d) => (
          <ListRow key={d.id} className={PANEL_ROW}>
            <ListColGrow className={PANEL_ROW_TEXT}>
              <Link href={dueHref(d)} className="link link-hover font-semibold row-link">
                {d.kind.name}
              </Link>
              <span className="text-sm text-secondary">
                {clientLabel(d.client, full)} · {w.dueOn(f.dateShort(d.dueOn))}
              </span>
            </ListColGrow>
            <StateLabel tone={dueTone(d, today)} text={terms.reportDueState[d.state]} />
          </ListRow>
        ))}
      </List>
    </Panel>
  );
}

/** APPR-01: the visits waiting longest for review, each with its one flag as a short badge (D-62). */
export async function WaitingReview({ items, count }: { items: ApprovalItem[]; count: number }) {
  const { lang, t: words, f } = await getWords();
  const t = words.visits.today;
  return (
    <Panel
      title={t.waitingLongest}
      count={count}
      footer={
        <Link href="/approvals" className={SEE_ALL}>
          {t.seeAll(count)}
        </Link>
      }
    >
      <List>
        {items.slice(0, SHORT_LIST).map((v) => (
          <ListRow key={v.id} className={TODAY_CLASS.badgeRow}>
            <ListColGrow className={TODAY_CLASS.badgeText}>
              <Link href={`/approvals?visit=${v.id}`} className="link link-hover font-semibold row-link">
                {listName(v.client)}
              </Link>
              <span className="text-sm text-secondary">
                {f.label(f.shortDay(v.scheduledStart.day))} · {v.staff.name}
              </span>
            </ListColGrow>
            <span className={TODAY_CLASS.badgeSlot}>
              <StateLabel {...visitState(v, lang)} />
            </span>
          </ListRow>
        ))}
      </List>
    </Panel>
  );
}

/** AUTH-03: the authorizations that end next, each with its units used. */
export async function AuthEnding({ items, count, today }: { items: ClientListItem[]; count: number; today: string }) {
  const { t: words, f } = await getWords();
  const t = words.visits.today;
  return (
    <Panel
      title={t.authEnding}
      count={count}
      footer={
        <Link href="/individuals?attention=ending&sort=ending" className={SEE_ALL}>
          {t.seeAll(count)}
        </Link>
      }
    >
      <List>
        {items.slice(0, SHORT_LIST).map((c) => {
          const a = c.nextAuthorization!;
          const left = daysUntil(a.endDate, today);
          return (
            <ListRow key={c.id} className="relative flex-col items-stretch gap-1.5 px-0 py-2.5">
              <span className="flex flex-col gap-0.5">
                <Link href={`/individuals/${c.id}`} className="link link-hover font-semibold row-link">
                  {listName(c)}
                </Link>
                <span className="text-sm text-secondary">
                  {a.serviceName} · {t.ends(f.dateShort(a.endDate))}
                  {left >= 0 && t.left(left)}
                </span>
              </span>
              <UnitsBar used={a.unitsUsed} authorized={a.unitsAuthorized} unit={a.unit} sayUsed />
            </ListRow>
          );
        })}
      </List>
    </Panel>
  );
}

/** CONTENT-03, CONTENT-04: the newest cards from the office; one to confirm stays until it is confirmed. */
export async function FromOffice({ content }: { content: ContentToday }) {
  const t = (await getWords()).t.visits.today;
  const total = content.cards.length + content.more;
  return (
    <Panel
      title={t.office}
      count={total}
      footer={
        <Link href="/library" className={SEE_ALL}>
          {total > SHORT_LIST ? t.seeAll(total) : t.library}
        </Link>
      }
    >
      <List>
        {content.cards.slice(0, SHORT_LIST).map((c) => {
          const Icon = c.kind === "announcement" ? Megaphone : BookOpen;
          return (
            <ListRow key={c.id} className="items-start gap-3 px-0 py-2.5">
              <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
              <ListColGrow className="flex min-w-0 flex-col gap-1">
                <span className="flex items-center gap-1.5">
                  {c.pinned && <Pin aria-label={t.pinned} className="size-4 shrink-0 text-primary" />}
                  <Link href={`/library/${c.id}`} className="link link-hover font-semibold">
                    {c.title}
                  </Link>
                </span>
                <span className="line-clamp-2 text-sm text-secondary">{c.summary}</span>
                {c.requireConfirm ? <StateLabel text={t.confirmRead} tone="warning" /> : c.updated ? <StateLabel text={t.updated} tone="waiting" /> : null}
              </ListColGrow>
            </ListRow>
          );
        })}
      </List>
    </Panel>
  );
}
