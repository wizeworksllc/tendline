import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { listSort, roleCan, sortRows, TIME_OFF_REVIEW_VIEWS, TIME_OFF_SORTS, timeOffSortStart, type TimeOff, type TimeOffReviewView, type TimeOffSort, type TimeOffStatus } from "@tendline/contracts";
import { hoursWords, timeOffKindName } from "@tendline/i18n";
import { PageHeader } from "@tendline/ui/page-header";
import { PageAlerts } from "@tendline/ui/alerts";
import type { BarPeriod } from "@tendline/ui/filter-bar";
import type { IndexFilter } from "@tendline/ui/index-filters";
import { IndexList } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import { CalendarDays } from "@tendline/ui/icons";
import { IndexFilters, ListFoot, ListRows, SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { zoneName } from "@tendline/ui/week-lines";
import { StateLabel, type Tone } from "@/components/state-label";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { getMyTimeOff, getTimeOffCalendar, getTimeOffReview } from "./data";
import { ApproveTimeOffButton, AskTimeOffDialog, DeclineTimeOffDialog, WithdrawTimeOffButton } from "./dialogs";
import { timeOffColumns } from "./filters";

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getWords();
  return { title: hoursWords(lang).off.title };
}

const TONE: Record<TimeOffStatus, Tone> = { requested: "waiting", approved: "ok", declined: "error", withdrawn: "muted" };
/** The page's parts: the reader's own, the requests they decide (filtered by status), and the month calendar. */
type View = "mine" | "requests" | "calendar";
const isReviewView = (v: string | undefined): v is TimeOffReviewView => (TIME_OFF_REVIEW_VIEWS as readonly string[]).includes(v ?? "");

/** A month on from "2026-12": "2027-01". */
const shiftMonth = (ym: string, n: number) => {
  const d = new Date(`${ym}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};

/**
 * PTO-01 to PTO-04 (D-74): the person's own time off and history; for those
 * who decide it (Owner, Operations, a BCBA for their team) the requests
 * waiting, approved and declined, and a month calendar of who is off. D-25:
 * full-width tables; changes open in dialogs.
 * D-131, D-159: the parts (Mine, Requests, Calendar) are a menu in the search bar; Waiting, Approved and Declined
 * filter the one list of requests, so they are its Status filter, which starts on Waiting.
 */
export default async function TimeOffPage({ searchParams }: { searchParams: Promise<{ view?: string; status?: string; staff?: string; month?: string; sort?: string; size?: string; page?: string }> }) {
  const raw = await searchParams;
  const [user, { lang, terms, f }] = await Promise.all([currentUser(), getWords()]);
  const w = hoursWords(lang).off;
  const decides = roleCan(user?.roles ?? [], "staff_time", "approve");
  // An address from before D-131 (?view=approved) opens the same requests under the Status filter.
  if (decides && isReviewView(raw.view)) redirect(raw.view === "waiting" ? "/time-off?view=requests" : `/time-off?view=requests&status=${raw.view}`);
  const view: View = decides && (raw.view === "calendar" || raw.view === "requests") ? raw.view : "mine";
  const status: TimeOffReviewView = TIME_OFF_REVIEW_VIEWS.find((v) => v === raw.status) ?? "waiting";
  const [mine, waiting, review, calendar] = await Promise.all([
    getMyTimeOff(),
    // The alert: what waits for the reader's answer, whatever the page shows.
    decides ? getTimeOffReview({ view: "waiting", size: "100" }) : Promise.resolve(null),
    view === "requests" ? getTimeOffReview({ view: status, staff: raw.staff, sort: raw.sort, size: raw.size, page: raw.page }) : Promise.resolve(null),
    view === "calendar" ? getTimeOffCalendar(raw.month) : Promise.resolve(null),
  ]);
  const start = timeOffSortStart(view === "requests" ? status : "mine");
  const { person: personColumn, ...ownColumns } = timeOffColumns(lang);
  const columns = { person: personColumn, ...ownColumns };
  const head = (key: TimeOffSort) => <SortHead column={columns[key]} start={start} />;
  // The reader's own come whole, for a year back.
  const own = sortRows(mine.items, listSort(raw.sort, TIME_OFF_SORTS, start), {
    person: () => null,
    days: (r) => r.firstDay,
    kind: (r) => timeOffKindName(r.kind, lang),
    hours: (r) => r.hours,
    status: (r) => terms.timeOffStatus[r.status],
  });
  const parts: IndexFilter[] = waiting
    ? [
        {
          key: "view",
          label: w.tabs,
          icon: "show",
          menu: true,
          start: "mine",
          resets: ["status", "staff", "month", "sort", "size"],
          options: [
            { value: "mine", label: w.mine },
            // The count is what waits for a decision, whichever status the list is on.
            { value: "requests", label: w.tabRequests, count: waiting.counts.waiting },
            { value: "calendar", label: w.tabCalendar },
          ],
        },
      ]
    : [];
  const month = (): BarPeriod | undefined => {
    if (!calendar) return undefined;
    const now = calendar.today.slice(0, 7);
    const to = (m: string) => ({ month: m === now ? "" : m });
    return {
      label: w.monthNav,
      value: f.label(f.month(calendar.month)),
      before: to(shiftMonth(calendar.month, -1)),
      after: to(shiftMonth(calendar.month, 1)),
      choices: [
        { label: w.thisMonth, changes: to(now), on: calendar.month === now },
        { label: w.nextMonth, changes: to(shiftMonth(now, 1)), on: calendar.month === shiftMonth(now, 1) },
        { label: w.lastMonth, changes: to(shiftMonth(now, -1)), on: calendar.month === shiftMonth(now, -1) },
      ],
      ...(calendar.month === now ? {} : { reset: to(now) }),
    };
  };
  const period = month();
  const when = (r: TimeOff) =>
    r.part ? `${f.shortDay(r.firstDay)}, ${f.clockRange(r.part.start, r.part.end)}` : r.firstDay === r.lastDay ? f.shortDay(r.firstDay) : w.dayRange(f.shortDay(r.firstDay), f.shortDay(r.lastDay));
  const hours = (r: TimeOff) => (r.kind.paid ? w.hoursValue(String(r.hours)) : w.unpaid);
  const decided = (r: TimeOff) => (r.decided ? w.decidedBy(terms.timeOffStatus[r.status], r.decided.by?.name ?? null, f.dateShort(r.decided.on)) : null);
  const kindCell = (r: TimeOff) => (
    <span className="flex flex-col">
      <span>{timeOffKindName(r.kind, lang)}</span>
      {r.note && <span className="text-sm text-secondary">{r.note}</span>}
    </span>
  );
  const statusCell = (r: TimeOff) => (
    <span className="flex flex-col items-start gap-1">
      <StateLabel text={terms.timeOffStatus[r.status]} tone={TONE[r.status]} />
      {r.status === "declined" && r.decided?.note && <span className="text-sm">{r.decided.note}</span>}
      {decided(r) && <span className="text-sm text-secondary">{decided(r)}</span>}
    </span>
  );
  // PTO-03: the visits still booked in it, each opening on its own; never a client.
  const toMove = (r: TimeOff) =>
    r.toMove.length > 0 && (
      <span className="flex flex-col gap-0.5 text-sm">
        <span className="font-semibold">{w.toMove(r.toMove.length)}</span>
        {r.toMove.slice(0, 3).map((v) => (
          <Link key={v.id} href={`/visits/${v.id}`} className="link">{w.visitAt(f.shortDay(v.day), f.clock(v.start))}</Link>
        ))}
      </span>
    );

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={w.title}
        description={w.lede}
        actions={
          <>
            <SetUp page="timeOff" />
            {mine.kinds.length > 0 && <AskTimeOffDialog kinds={mine.kinds} today={mine.today} zone={zoneName(mine.zone, lang)} />}
          </>
        }
      />
      {waiting && !(view === "requests" && status === "waiting") && (
        <PageAlerts
          name="time-off"
          groups={[
            {
              key: "waiting",
              tone: "warning",
              title: w.waitTitle(waiting.counts.waiting),
              ids: waiting.items.map((r) => r.id),
              items: waiting.items.map((r) => ({
                id: r.id,
                title: r.staff.name,
                text: timeOffKindName(r.kind, lang),
                facts: [{ label: w.days, value: when(r) }, ...(r.toMove.length ? [{ label: w.status, value: w.toMove(r.toMove.length), warn: true }] : [])],
                act: { label: w.answer, href: "/time-off?view=requests" },
              })),
              list: { href: "/time-off?view=requests", label: w.waitList },
            },
          ]}
        />
      )}

      {view === "mine" ? (
        <IndexList toolbar={parts.length || own.length ? <IndexFilters filters={parts} sorts={{ columns: Object.values(ownColumns), start }} /> : undefined}>
        {own.length ? (
          <ListRows rows={own.map((r) => ({ id: r.id, text: "" }))} empty={null}>
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  {head("days")}
                  {head("kind")}
                  {head("hours")}
                  {head("status")}
                  <th scope="col" className="w-px"><span className="sr-only">{w.actions}</span></th>
                </tr>
              </thead>
              <tbody>
                {own.map((r) => (
                  <RowShown key={r.id} id={r.id}>
                  <tr>
                    <th scope="row" className="font-semibold">{when(r)}</th>
                    <td data-label={w.kind}>{kindCell(r)}</td>
                    <td data-label={w.hours} className="whitespace-nowrap tabular-nums">{hours(r)}</td>
                    <td data-label={w.status}>{statusCell(r)}</td>
                    <td className="w-px whitespace-nowrap text-end">
                      {(r.status === "requested" || (r.status === "approved" && !r.paid)) && <WithdrawTimeOffButton request={r} what={`${timeOffKindName(r.kind, lang)}, ${when(r)}`} />}
                    </td>
                  </tr>
                  </RowShown>
                ))}
              </tbody>
            </Table>
          </Card>
          </ListRows>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<CalendarDays aria-hidden />} title={w.noneMine} description={w.noneMineText} />
            </CardBody>
          </Card>
        )}
        </IndexList>
      ) : view === "calendar" && calendar ? (
        <section aria-label={w.calendarTitle(f.month(calendar.month))}>
          <IndexList toolbar={<IndexFilters filters={parts} {...(period ? { period } : {})} />}>
          {calendar.days.length ? (
            <Card>
              <Table size="sm" stack="xl">
                <thead>
                  <tr>
                    <th scope="col" className="w-40">{w.day}</th>
                    <th scope="col">{w.off}</th>
                  </tr>
                </thead>
                <tbody>
                  {calendar.days.map((d) => (
                    <tr key={d.day} aria-current={d.day === calendar.today ? "date" : undefined}>
                      <th scope="row" className="whitespace-nowrap font-semibold">{f.shortDay(d.day)}</th>
                      <td data-label={w.off}>
                        <ul className="flex flex-wrap gap-x-4 gap-y-1">
                          {d.off.map((o) => (
                            <li key={o.staff.id} className="flex items-center gap-2">
                              <PersonAvatar name={o.staff.name} photoId={null} size="xs" label={false} className="flex-none" />
                              <span>
                              <span className="font-medium">{o.staff.name}</span>
                              <span className="text-secondary"> · {timeOffKindName(o.kind, lang)}{o.part ? `, ${f.clockRange(o.part.start, o.part.end)}` : ""}</span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : (
            <Card>
              <CardBody>
                <EmptyState icon={<CalendarDays aria-hidden />} title={w.noOne} />
              </CardBody>
            </Card>
          )}
          </IndexList>
        </section>
      ) : review ? (
        <section aria-label={w.tabRequests}>
          <IndexList
            toolbar={
              <IndexFilters
                filters={[
                  ...parts,
                  { key: "status", label: w.status, icon: "status", start: "waiting", resets: ["sort"], options: TIME_OFF_REVIEW_VIEWS.map((v) => ({ value: v, label: terms.timeOffReviewView[v], count: review.counts[v] })) },
                  { key: "staff", label: w.person, icon: "staff", options: [{ value: "", label: w.everyone }, ...review.people.map((p) => ({ value: p.id, label: p.name }))] },
                ]}
                sorts={{ columns: Object.values(columns), start }}
              />
            }
          >
          {review.items.length ? (
            <Card>
              <Table size="sm" stack="xl">
                <thead>
                  <tr>
                    {head("person")}
                    {head("days")}
                    {head("kind")}
                    {head("hours")}
                    {head("status")}
                    <th scope="col" className="w-px"><span className="sr-only">{w.actions}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {review.items.map((r) => (
                    <tr key={r.id}>
                      <th scope="row" className="font-semibold">
                        <span className="flex items-center gap-3 @4xl:whitespace-nowrap">
                          <PersonAvatar name={r.staff.name} photoId={null} size="sm" label={false} className="flex-none" />
                          {r.staff.name}
                        </span>
                      </th>
                      <td data-label={w.days}>
                        <span className="flex flex-col gap-1">
                          <span className="@4xl:whitespace-nowrap">{when(r)}</span>
                          {toMove(r)}
                        </span>
                      </td>
                      <td data-label={w.kind}>{kindCell(r)}</td>
                      <td data-label={w.hours} className="whitespace-nowrap tabular-nums">{hours(r)}</td>
                      <td data-label={w.status}>{statusCell(r)}</td>
                      <td className="w-px whitespace-nowrap text-end">
                        {r.status === "requested" && (
                          <span className="inline-flex flex-wrap justify-end gap-1 @4xl:flex-nowrap">
                            <ApproveTimeOffButton id={r.id} />
                            <DeclineTimeOffDialog request={r} />
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : (
            <Card>
              <CardBody>
                <EmptyState
                  icon={<CalendarDays aria-hidden />}
                  title={status === "waiting" ? w.nothingWaiting : w.emptyView(terms.timeOffReviewView[status])}
                  description={status === "waiting" ? w.nothingWaitingText : undefined}
                />
              </CardBody>
            </Card>
          )}
          <ListFoot page={review.page} total={review.total} />
          </IndexList>
        </section>
      ) : null}
    </div>
  );
}
