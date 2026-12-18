import type { Metadata } from "next";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { roleCan, TIME_REVIEW_VIEWS, type TimeEntry, type TimeEntryStatus, type TimeReviewView } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { PageHeader } from "@tendline/ui/page-header";
import { Clock } from "@tendline/ui/icons";
import { StateLabel, type Tone } from "@/components/state-label";
import { StatusTabs } from "@/components/status-tabs";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { getMyTime, getTimeReview } from "./data";
import { ApproveTimeButton, EditTimeDialog, LogTimeDialog, RemoveTimeDialog, SendBackTimeDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getWords();
  return { title: hoursWords(lang).time.title };
}

const TONE: Record<TimeEntryStatus, Tone> = { submitted: "waiting", approved: "ok", sent_back: "warning" };
type View = "mine" | TimeReviewView;

/**
 * TIME-01 to TIME-03 (D-70): the person's own time outside visits, and for
 * those who approve it (Owner, Operations, a BCBA for their team) the time
 * waiting, sent back and approved. D-25: a full-width table; changes open in dialogs.
 */
export default async function TimePage({ searchParams }: { searchParams: Promise<{ view?: string; staff?: string }> }) {
  const raw = await searchParams;
  const [user, { lang, terms, f }] = await Promise.all([currentUser(), getWords()]);
  const w = hoursWords(lang).time;
  const approves = roleCan(user?.roles ?? [], "staff_time", "approve");
  const view: View = approves && (TIME_REVIEW_VIEWS as readonly string[]).includes(raw.view ?? "") ? (raw.view as TimeReviewView) : "mine";
  const [mine, review] = await Promise.all([getMyTime(), approves ? getTimeReview(view === "mine" ? "waiting" : view, raw.staff) : Promise.resolve(null)]);
  const href = (v: View) => (v === "mine" ? "/time" : `/time?view=${v}`);
  const range = (e: TimeEntry) => w.whenHow(f.clockRange(e.start, e.end), f.duration(e.minutes));
  const decided = (e: TimeEntry) =>
    e.decided ? (e.status === "sent_back" ? w.sentBackBy(e.decided.by?.name ?? null, f.dateShort(e.decided.on)) : w.approvedBy(e.decided.by?.name ?? null, f.dateShort(e.decided.on))) : null;
  const status = (e: TimeEntry) => <StateLabel text={e.paid ? w.paid : terms.timeEntryStatus[e.status]} tone={e.paid ? "muted" : TONE[e.status]} />;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={w.title}
        description={view === "mine" ? w.weekTotal(f.duration(mine.weekMinutes)) : undefined}
        actions={mine.kinds.length ? <LogTimeDialog kinds={mine.kinds} clients={mine.clients} today={mine.today} /> : undefined}
      />
      <p className="max-w-prose text-secondary">{w.lede}</p>

      {review && (
        <StatusTabs phone="select"
          label={w.tabs}
          tabs={[
            { label: w.tabMine, href: href("mine"), current: view === "mine" },
            ...TIME_REVIEW_VIEWS.map((v) => ({ label: terms.timeReviewView[v], href: href(v), count: review.counts[v], current: v === view })),
          ]}
        />
      )}

      {view === "mine" ? (
        mine.items.length ? (
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  <th scope="col">{w.day}</th>
                  <th scope="col">{w.kind}</th>
                  <th scope="col">{w.time}</th>
                  <th scope="col">{w.status}</th>
                  <th scope="col" className="w-px"><span className="sr-only">{w.actions}</span></th>
                </tr>
              </thead>
              <tbody>
                {mine.items.map((e) => (
                  <tr key={e.id}>
                    <th scope="row" className="whitespace-nowrap font-semibold">{f.shortDay(e.day)}</th>
                    <td data-label={w.kind}>
                      <span className="flex flex-col">
                        <span>{timeKindName(e.kind, lang)}</span>
                        {e.client && <span className="text-sm">{e.client.name}</span>}
                        {e.note && <span className="text-sm text-secondary">{e.note}</span>}
                      </span>
                    </td>
                    <td data-label={w.time} className="whitespace-nowrap">{range(e)}</td>
                    <td data-label={w.status}>
                      <span className="flex flex-col items-start gap-1">
                        {status(e)}
                        {e.status === "sent_back" && e.decided?.note && <span className="text-sm">{e.decided.note}</span>}
                        {decided(e) && <span className="text-sm text-secondary">{decided(e)}</span>}
                      </span>
                    </td>
                    <td className="w-px whitespace-nowrap text-end">
                      {e.status !== "approved" && (
                        <span className="inline-flex gap-1">
                          <EditTimeDialog entry={e} kinds={mine.kinds} clients={mine.clients} today={mine.today} />
                          <RemoveTimeDialog entry={e} what={`${timeKindName(e.kind, lang)}, ${f.shortDay(e.day)}`} />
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
              <EmptyState icon={<Clock aria-hidden />} title={w.noneMine} description={w.noneMineText} />
            </CardBody>
          </Card>
        )
      ) : review && review.items.length ? (
        <Card>
          <Table size="sm" stack="xl">
            <thead>
              <tr>
                <th scope="col">{w.person}</th>
                <th scope="col">{w.day}</th>
                <th scope="col">{w.kind}</th>
                <th scope="col">{w.time}</th>
                <th scope="col">{w.status}</th>
                <th scope="col" className="w-px"><span className="sr-only">{w.actions}</span></th>
              </tr>
            </thead>
            <tbody>
              {review.items.map((e) => (
                <tr key={e.id}>
                  <th scope="row" className="font-semibold">{e.staff.name}</th>
                  <td data-label={w.day} className="whitespace-nowrap">{f.shortDay(e.day)}</td>
                  <td data-label={w.kind}>
                    <span className="flex flex-col">
                      <span>{timeKindName(e.kind, lang)}</span>
                      {e.client && <span className="text-sm">{e.client.name}</span>}
                      {e.note && <span className="text-sm text-secondary">{e.note}</span>}
                    </span>
                  </td>
                  <td data-label={w.time} className="whitespace-nowrap">{range(e)}</td>
                  <td data-label={w.status}>
                    <span className="flex flex-col items-start gap-1">
                      {status(e)}
                      {e.status === "sent_back" && e.decided?.note && <span className="text-sm">{e.decided.note}</span>}
                      {decided(e) && <span className="text-sm text-secondary">{decided(e)}</span>}
                    </span>
                  </td>
                  <td className="w-px whitespace-nowrap text-end">
                    {!e.paid && e.status !== "sent_back" && (
                      <span className="inline-flex flex-wrap justify-end gap-1">
                        {e.status === "submitted" && <ApproveTimeButton id={e.id} />}
                        <SendBackTimeDialog entry={e} />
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
              icon={<Clock aria-hidden />}
              title={view === "waiting" ? w.nothingWaiting : w.emptyView(terms.timeReviewView[view])}
              description={view === "waiting" ? w.nothingWaitingText : undefined}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
