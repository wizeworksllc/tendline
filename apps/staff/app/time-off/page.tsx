import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardBody, EmptyState, Heading, Table } from "@wizeworks/silicaui-react";
import { ALL_VIEW_PAGE, roleCan, TIME_OFF_REVIEW_VIEWS, type TimeOff, type TimeOffReviewView, type TimeOffStatus } from "@tendline/contracts";
import { hoursWords, timeOffKindName } from "@tendline/i18n";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexList } from "@/components/index-parts";
import { Pager } from "@/components/pager";
import { pageOf } from "@/lib/page-of";
import { CalendarDays, ChevronLeft, ChevronRight } from "@tendline/ui/icons";
import { zoneName } from "@tendline/ui/week-lines";
import { StateLabel, type Tone } from "@/components/state-label";
import { SettingsLinks } from "@/components/settings/settings-links";
import { StatusTabs } from "@/components/status-tabs";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { getMyTimeOff, getTimeOffCalendar, getTimeOffReview } from "./data";
import { ApproveTimeOffButton, AskTimeOffDialog, DeclineTimeOffDialog, WithdrawTimeOffButton } from "./dialogs";
import { TimeOffFilters } from "./filters";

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
 * D-131: the tabs split the page into its parts (Mine, Requests, Calendar); Waiting, Approved and Declined
 * filter the one list of requests, so they are its Status filter, which starts on Waiting.
 */
export default async function TimeOffPage({ searchParams }: { searchParams: Promise<{ view?: string; status?: string; month?: string; page?: string }> }) {
  const raw = await searchParams;
  const [user, { lang, terms, f }] = await Promise.all([currentUser(), getWords()]);
  const w = hoursWords(lang).off;
  const decides = roleCan(user?.roles ?? [], "staff_time", "approve");
  // An address from before D-131 (?view=approved) opens the same requests under the Status filter.
  if (decides && isReviewView(raw.view)) redirect(raw.view === "waiting" ? "/time-off?view=requests" : `/time-off?view=requests&status=${raw.view}`);
  const view: View = decides && (raw.view === "calendar" || raw.view === "requests") ? raw.view : "mine";
  const status: TimeOffReviewView = TIME_OFF_REVIEW_VIEWS.find((v) => v === raw.status) ?? "waiting";
  const [mine, review, calendar] = await Promise.all([
    getMyTimeOff(),
    decides ? getTimeOffReview(view === "requests" ? status : "waiting", pageOf(raw.page)) : Promise.resolve(null),
    view === "calendar" ? getTimeOffCalendar(raw.month) : Promise.resolve(null),
  ]);
  const href = (v: View) => (v === "mine" ? "/time-off" : `/time-off?view=${v}`);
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
        actions={
          <>
            {/* D-104: the settings behind the page, for the office. */}
            <SettingsLinks slugs={["holidays", "time-off-kinds"]} />
            {mine.kinds.length > 0 && <AskTimeOffDialog kinds={mine.kinds} today={mine.today} zone={zoneName(mine.zone, lang)} />}
          </>
        }
      />
      <p className="max-w-prose text-secondary">{w.lede}</p>

      {review && (
        <StatusTabs phone="select"
          label={w.tabs}
          tabs={[
            { label: w.tabMine, href: href("mine"), current: view === "mine" },
            // The count is what waits for a decision, whichever status the list is on.
            { label: w.tabRequests, href: href("requests"), count: review.counts.waiting, current: view === "requests" },
            { label: w.tabCalendar, href: href("calendar"), current: view === "calendar" },
          ]}
        />
      )}

      {view === "mine" ? (
        mine.items.length ? (
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.days}</th>
                  <th scope="col">{w.kind}</th>
                  <th scope="col">{w.hours}</th>
                  <th scope="col">{w.status}</th>
                  <th scope="col" className="w-px"><span className="sr-only">{w.actions}</span></th>
                </tr>
              </thead>
              <tbody>
                {mine.items.map((r) => (
                  <tr key={r.id}>
                    <th scope="row" className="font-semibold">{when(r)}</th>
                    <td data-label={w.kind}>{kindCell(r)}</td>
                    <td data-label={w.hours} className="whitespace-nowrap tabular-nums">{hours(r)}</td>
                    <td data-label={w.status}>{statusCell(r)}</td>
                    <td className="w-px whitespace-nowrap text-end">
                      {(r.status === "requested" || (r.status === "approved" && !r.paid)) && <WithdrawTimeOffButton request={r} what={`${timeOffKindName(r.kind, lang)}, ${when(r)}`} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<CalendarDays aria-hidden />} title={w.noneMine} description={w.noneMineText} />
            </CardBody>
          </Card>
        )
      ) : view === "calendar" && calendar ? (
        <section aria-labelledby="off-month" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Heading level={2} size={5} id="off-month" className="me-auto">{w.calendarTitle(f.month(calendar.month))}</Heading>
            <nav aria-label={w.tabCalendar} className="flex items-center gap-1">
              <Link href={`/time-off?view=calendar&month=${shiftMonth(calendar.month, -1)}`} className="btn btn-ghost btn-square btn-sm max-sm:min-h-11 max-sm:min-w-11" aria-label={w.prevMonth}>
                <ChevronLeft aria-hidden />
              </Link>
              {calendar.month !== calendar.today.slice(0, 7) && <Link href="/time-off?view=calendar" className="btn btn-sm max-sm:min-h-11">{w.thisMonth}</Link>}
              <Link href={`/time-off?view=calendar&month=${shiftMonth(calendar.month, 1)}`} className="btn btn-ghost btn-square btn-sm max-sm:min-h-11 max-sm:min-w-11" aria-label={w.nextMonth}>
                <ChevronRight aria-hidden />
              </Link>
            </nav>
          </div>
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
                            <li key={o.staff.id}>
                              <span className="font-medium">{o.staff.name}</span>
                              <span className="text-secondary"> · {timeOffKindName(o.kind, lang)}{o.part ? `, ${f.clockRange(o.part.start, o.part.end)}` : ""}</span>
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
        </section>
      ) : review ? (
        <section aria-label={w.tabRequests}>
          {/* D-143: the toolbar is the top of the list's card. */}
          <IndexList toolbar={<TimeOffFilters statuses={TIME_OFF_REVIEW_VIEWS.map((v) => ({ value: v, label: terms.timeOffReviewView[v], count: review.counts[v] }))} />}>
          {review.items.length ? (
            <Card>
              <Table size="sm" stack="xl">
                <thead>
                  <tr>
                    <th scope="col">{w.person}</th>
                    <th scope="col">{w.days}</th>
                    <th scope="col">{w.kind}</th>
                    <th scope="col">{w.hours}</th>
                    <th scope="col">{w.status}</th>
                    <th scope="col" className="w-px"><span className="sr-only">{w.actions}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {review.items.map((r) => (
                    <tr key={r.id}>
                      <th scope="row" className="font-semibold">{r.staff.name}</th>
                      <td data-label={w.days}>
                        <span className="flex flex-col gap-1">
                          <span>{when(r)}</span>
                          {toMove(r)}
                        </span>
                      </td>
                      <td data-label={w.kind}>{kindCell(r)}</td>
                      <td data-label={w.hours} className="whitespace-nowrap tabular-nums">{hours(r)}</td>
                      <td data-label={w.status}>{statusCell(r)}</td>
                      <td className="w-px whitespace-nowrap text-end">
                        {r.status === "requested" && (
                          <span className="inline-flex flex-wrap justify-end gap-1">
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
          {status === "all" && <Pager page={review.page} pageSize={ALL_VIEW_PAGE} total={review.counts.all} />}
          </IndexList>
        </section>
      ) : null}
    </div>
  );
}
