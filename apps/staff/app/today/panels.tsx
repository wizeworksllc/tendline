// Today's panels (DASH-01 to DASH-03). Each shows only when the person's roles
// give it data and it has something in it; the page decides the roles, the
// panel whether it has rows.
// D-132 (home page standard): every panel is the shared HomePanel: its icon and
// title, a count badge, three rows that each open their record, and "See all N"
// at the bottom right. A panel whose data is its own takes a promise and loads
// on its own Suspense, so one slow panel never holds the page.
import { Progress } from "@wizeworks/silicaui-react";
import type { ApprovalItem, ClientListItem, ContentToday, HoursReport, MyReportsDue, NotesOverdueReport, ReferralList, SupervisionReport, VisitSummary } from "@tendline/contracts";
import { AlertTriangle, BookOpen, CalendarDays, CalendarX, ClipboardCheck, FileClock, Megaphone, NotebookPen, PhoneCall, Pin, Target, UserCheck, Users } from "@tendline/ui/icons";
import { HomePanel, HomeRow, HomeRows, PANEL_ROWS, PanelEmpty, PanelLink } from "@/components/home-parts";
import { StateLabel } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { ReferralClock } from "@/components/referral-clock";
import { clientLabel, listName, seesAllNames } from "@/lib/clients";
import { dueHref, dueTone } from "@/lib/report-deadlines";
import { currentUser } from "@/lib/session";
import { daysUntil } from "@/lib/format";
import { clockLinks } from "@/lib/referrals";
import { hours, tenths } from "@/lib/reports";
import { visitState } from "@/lib/visits";
import { getWords } from "@/lib/lang";

/** "See all N" once a panel holds more than it shows; none when every row is already on screen. */
const allOf = (n: number, href: string, label: (n: number) => string) => (n > PANEL_ROWS ? { href, label: label(n) } : null);

/** A bar under a row: hours or minutes against a target, or the words for no target. */
function Meter({ value, max, label, missing }: { value: number; max: number | null; label: string; missing?: string }) {
  return max !== null && max > 0 ? (
    <Progress value={Math.min(value, max)} max={max} color="primary" size="xl" aria-label={label} className="w-full" />
  ) : (
    <span className="text-sm text-secondary">{missing}</span>
  );
}

/**
 * VISIT-01: today's visits, three on screen: a late one first, then one under way, then the next to start (D-62), in
 * time order. A late visit's row has a Call button for its consultant. When nothing is left to start, the last line
 * says what tomorrow holds.
 */
export async function TodayVisits({ visits, total, tomorrow }: { visits: VisitSummary[]; total: number; tomorrow: string | null }) {
  const { lang, t: words, terms, f } = await getWords();
  const t = words.visits.today;
  const v = words.visits.table;
  return (
    <HomePanel title={t.visits} icon={<CalendarDays />} count={total} all={allOf(total, "/visits", words.shared.home.seeAll)}>
      {visits.length ? (
        <HomeRows>
          {visits.map((x) => (
            <HomeRow
              key={x.id}
              href={`/visits/${x.id}`}
              lead={<span className="w-16 shrink-0 text-sm font-semibold tabular-nums">{f.clock(x.scheduledStart.time)}</span>}
              title={listName(x.client)}
              line={`${x.staff.name} · ${x.service.kind ? terms.service[x.service.kind] : x.service.name}`}
              end={<StateLabel {...visitState(x, lang)} />}
              action={
                x.late && x.staff.phone ? (
                  <a href={`tel:${x.staff.phone.replace(/[^\d+]/g, "")}`} className="btn btn-sm max-sm:min-h-11" aria-label={v.callName(x.staff.name)}>
                    <PhoneCall aria-hidden />
                    {v.call}
                  </a>
                ) : undefined
              }
            />
          ))}
        </HomeRows>
      ) : (
        <PanelEmpty>
          <span className="font-semibold text-base-content">{t.noVisitsTitle}</span>
          <span>{t.noVisitsText}</span>
        </PanelEmpty>
      )}
      {tomorrow && <p className="border-t border-base-200 px-5 py-2.5 text-sm text-secondary">{tomorrow}</p>}
    </HomePanel>
  );
}

/** DASH-02, REF-04: new referrals, the one with least time left first. "Referrals late" when every one is past its answer time. */
export async function ReferralsOnClock({ data }: { data: Promise<ReferralList | null> }) {
  const [list, { t: words }] = await Promise.all([data, getWords()]);
  const t = words.visits.today;
  const items = (list?.items ?? []).filter((r) => r.status === "new" && r.minutesLeft !== null).sort((a, b) => a.minutesLeft! - b.minutesLeft!);
  if (!items.length) return null;
  const late = items.filter((r) => r.minutesLeft! < 0).length;
  const links = clockLinks(items.length, late);
  return (
    <HomePanel
      title={late === items.length ? t.referralsLate : t.referrals}
      icon={<FileClock />}
      count={items.length}
      all={links.all ? allOf(items.length, links.all, words.shared.home.seeAll) : null}
      more={
        links.late ? (
          <PanelLink href={links.late} className="gap-1.5 text-error">
            <AlertTriangle aria-hidden className="size-4" />
            {t.seeLate(late)}
          </PanelLink>
        ) : undefined
      }
    >
      <HomeRows>
        {items.slice(0, PANEL_ROWS).map((r) => (
          <HomeRow key={r.id} href={`/referrals/${r.id}`} title={listName(r)} line={<ReferralClock r={r} />} />
        ))}
      </HomeRows>
    </HomePanel>
  );
}

/** DASH-03: the supervisor's people this month, each against their target so far. */
export async function TeamHours({ data }: { data: Promise<HoursReport | null> }) {
  const [report, { t: words }] = await Promise.all([data, getWords()]);
  if (!report?.rows.length) return null;
  const t = words.visits.today;
  return (
    <HomePanel title={t.team} icon={<Users />} count={report.rows.length} all={allOf(report.rows.length, "/reports/hours", words.shared.home.seeAll)}
      more={report.rows.length <= PANEL_ROWS ? <PanelLink href="/reports/hours">{t.openReport}</PanelLink> : undefined}
    >
      <HomeRows>
        {report.rows.slice(0, PANEL_ROWS).map((row) => {
          const figure = row.targetToDate === null ? hours(row.hours) : `${tenths(row.hours)} / ${hours(row.targetToDate)}`;
          return (
            <HomeRow
              key={row.key}
              href={`/reports/hours?staff=${row.key}`}
              title={row.label}
              end={<span className="tabular-nums">{figure}</span>}
              below={<Meter value={row.hours} max={row.targetToDate} label={`${row.label}: ${figure}`} missing={t.noTargetSet} />}
            />
          );
        })}
      </HomeRows>
      <p className="border-t border-base-200 px-5 py-2.5 text-sm text-secondary">{t.bar}</p>
    </HomePanel>
  );
}

/** SUP-03 (D-71): the BCBA's team this month, short of the supervision target first. */
export async function TeamSupervision({ data }: { data: Promise<SupervisionReport | null> }) {
  const [report, { t: words }] = await Promise.all([data, getWords()]);
  const w = words.clinical.supervision;
  const rows = report?.rows.filter((x) => x.state !== "no_hours") ?? [];
  if (!report || !rows.length) return null;
  return (
    <HomePanel title={w.team} icon={<UserCheck />} count={rows.length} all={allOf(rows.length, "/reports/supervision", words.shared.home.seeAll)}
      more={rows.length <= PANEL_ROWS ? <PanelLink href="/reports/supervision">{words.visits.today.openReport}</PanelLink> : undefined}
    >
      <HomeRows>
        {rows.slice(0, PANEL_ROWS).map((row) => {
          const figure = `${w.minutesOf(row.minutes, row.targetMinutes)} · ${w.meetingsOf(row.meetings, report.target.meetings)}`;
          return (
            <HomeRow
              key={row.person.id}
              href="/reports/supervision"
              title={row.person.name}
              line={figure}
              below={<Meter value={row.minutes} max={row.targetMinutes} label={`${row.person.name}: ${figure}`} />}
            />
          );
        })}
      </HomeRows>
      <p className="border-t border-base-200 px-5 py-2.5 text-sm text-secondary">{w.teamBar}</p>
    </HomePanel>
  );
}

/** DASH-03: service logs not submitted a day after check-out, oldest first. CLIENT-01: the client as the API names them for this reader. */
export async function NotesOverdue({ data }: { data: Promise<NotesOverdueReport | null> }) {
  const [notes, { t: words, f }] = await Promise.all([data, getWords()]);
  const items = notes?.items ?? [];
  if (!items.length) return null;
  const t = words.visits.today;
  return (
    <HomePanel title={t.notesOverdue} icon={<NotebookPen />} count={items.length} all={allOf(items.length, "/visits/notes", words.shared.home.seeAll)}>
      <HomeRows>
        {items.slice(0, PANEL_ROWS).map((n) => (
          <HomeRow
            key={n.visitId}
            href={`/visits/${n.visitId}`}
            title={n.staff.name}
            line={`${t.checkedOut(n.client.name, f.shortDay(n.checkedOut.day), f.clock(n.checkedOut.time))}${n.sentBack ? t.sentBackMark : ""}`}
          />
        ))}
      </HomeRows>
    </HomePanel>
  );
}

/** RPT-04 (D-69): the reader's own reports due next, nearest first, each with its state (D-62). */
export async function MyReportsDuePanel({ data, href, today }: { data: Promise<MyReportsDue | null>; href: string; today: string }) {
  const [mine, { t: words, terms, f }, me] = await Promise.all([data, getWords(), currentUser()]);
  if (!mine?.items.length) return null;
  const w = words.clinical.today;
  const full = seesAllNames(me?.roles ?? []);
  return (
    <HomePanel title={w.reportsDue} icon={<Target />} count={mine.total} all={allOf(mine.total, href, words.shared.home.seeAll)}>
      <HomeRows>
        {mine.items.slice(0, PANEL_ROWS).map((d) => (
          <HomeRow
            key={d.id}
            href={dueHref(d)}
            title={d.kind.name}
            line={`${clientLabel(d.client, full)} · ${w.dueOn(f.dateShort(d.dueOn))}`}
            end={<StateLabel tone={dueTone(d, today)} text={terms.reportDueState[d.state]} />}
          />
        ))}
      </HomeRows>
    </HomePanel>
  );
}

/** APPR-01: the visits waiting longest for review, each with its one flag as a short badge (D-62). */
export async function WaitingReview({ items, count }: { items: ApprovalItem[]; count: number }) {
  const { lang, t: words, f } = await getWords();
  const t = words.visits.today;
  return (
    <HomePanel title={t.waitingLongest} icon={<ClipboardCheck />} count={count} all={allOf(count, "/approvals", words.shared.home.seeAll)}>
      <HomeRows>
        {items.slice(0, PANEL_ROWS).map((v) => (
          <HomeRow
            key={v.id}
            href={`/approvals?visit=${v.id}`}
            title={listName(v.client)}
            line={`${f.label(f.shortDay(v.scheduledStart.day))} · ${v.staff.name}`}
            end={<StateLabel {...visitState(v, lang)} />}
          />
        ))}
      </HomeRows>
    </HomePanel>
  );
}

/** AUTH-03: the authorizations that end next, each with its units used. */
export async function AuthEnding({ items, count, today }: { items: ClientListItem[]; count: number; today: string }) {
  const { t: words, f } = await getWords();
  const t = words.visits.today;
  return (
    <HomePanel title={t.authEnding} icon={<CalendarX />} count={count} all={allOf(count, "/individuals?attention=ending&sort=ending", words.shared.home.seeAll)}>
      <HomeRows>
        {items.slice(0, PANEL_ROWS).map((c) => {
          const a = c.nextAuthorization!;
          const left = daysUntil(a.endDate, today);
          return (
            <HomeRow
              key={c.id}
              href={`/individuals/${c.id}`}
              title={listName(c)}
              line={`${a.serviceName} · ${t.ends(f.dateShort(a.endDate))}${left >= 0 ? t.left(left) : ""}`}
              below={<UnitsBar used={a.unitsUsed} authorized={a.unitsAuthorized} unit={a.unit} sayUsed />}
            />
          );
        })}
      </HomeRows>
    </HomePanel>
  );
}

/** CONTENT-03, CONTENT-04: the newest cards from the office; one to confirm stays until it is confirmed. */
export async function FromOffice({ data }: { data: Promise<ContentToday> }) {
  const [content, { t: words }] = await Promise.all([data, getWords()]);
  if (!content.cards.length) return null;
  const t = words.visits.today;
  const total = content.cards.length + content.more;
  return (
    <HomePanel
      title={t.office}
      icon={<Megaphone />}
      count={total}
      all={allOf(total, "/library", words.shared.home.seeAll)}
      more={total <= PANEL_ROWS ? <PanelLink href="/library">{t.library}</PanelLink> : undefined}
    >
      <HomeRows>
        {content.cards.slice(0, PANEL_ROWS).map((c) => {
          const Icon = c.kind === "announcement" ? Megaphone : BookOpen;
          return (
            <HomeRow
              key={c.id}
              href={`/library/${c.id}`}
              lead={<Icon aria-hidden className="size-5 shrink-0 text-primary" />}
              title={
                <>
                  {c.pinned && <Pin aria-label={t.pinned} className="me-1.5 inline size-4 text-primary" />}
                  {c.title}
                </>
              }
              line={c.summary}
              end={c.requireConfirm ? <StateLabel text={t.confirmRead} tone="warning" /> : c.updated ? <StateLabel text={t.updated} tone="waiting" /> : undefined}
            />
          );
        })}
      </HomeRows>
    </HomePanel>
  );
}
