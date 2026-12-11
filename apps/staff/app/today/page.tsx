import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListColGrow, ListRow } from "@wizeworks/silicaui-react";
import { roleCan, type OnCallWeek } from "@tendline/contracts";
import { AlertTriangle, CalendarDays, CircleCheck, CircleX, PhoneCall } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { StateLabel } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { listName } from "@/lib/clients";
import { daysUntil, formatShortDay } from "@/lib/format";
import { longDay, shortWeekday, visitState } from "@/lib/visits";
import { soon } from "@/lib/crisis";
import { listApprovals } from "@/app/approvals/data";
import { onCallWeek } from "@/app/crisis/data";
import { listClients } from "@/app/clients/data";
import { listStaffPage } from "@/app/staff/data";
import { listVisits, visitOptions } from "@/app/visits/data";
import { ScheduleVisitDialog } from "@/app/visits/dialogs";
import { VisitsTable } from "@/app/visits/visits-table";
import { currentUser } from "@/lib/session";
import { readerToday } from "@/lib/zone";

export const metadata: Metadata = { title: "Today" };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** How many rows a side list shows before "See all". */
const SHORT_LIST = 5;

/** One thing someone has to act on, and where to act on it. */
interface Task {
  key: string;
  /** error: blocks billing or work now. warning: act soon. */
  tone: "error" | "warning";
  title: string;
  detail: string;
  href: string;
  action: string;
}

/**
 * DASH-01 to DASH-03: the day's work first. What needs this person now, today's
 * visits, who is on call, the visits waiting longest for review and the
 * authorizations that end next. Each number comes from the same query as the
 * page it links to, and each part shows only for the roles that may see it (PLAT-01).
 */
export default async function TodayPage() {
  const roles = (await currentUser())?.roles ?? [];
  const may = {
    schedule: roleCan(roles, "schedule", "read"),
    book: roleCan(roles, "schedule", "write"),
    review: roleCan(roles, "approve_visits", "approve"),
    authorizations: roleCan(roles, "authorizations", "read"),
    renewals: roleCan(roles, "authorizations", "write"),
    credentials: roleCan(roles, "staff_records", "write"),
    onCall: roleCan(roles, "crisis_log", "read"),
  };
  const [day, review, clients, staff, options, onCall] = await Promise.all([
    may.schedule ? listVisits({}) : null,
    may.review ? listApprovals({ view: "review" }) : null,
    may.authorizations ? listClients({ status: "active", attention: "ending", sort: "ending" }) : null,
    may.credentials ? listStaffPage({ status: "active" }) : null,
    may.book ? visitOptions() : null,
    may.onCall ? onCallWeek() : null,
  ]);

  const late = day?.items.filter((v) => v.late).length ?? 0;
  const flagged = review?.items.filter((v) => v.verification === "flagged").length ?? 0;
  const oldest = review?.items[0];

  const tasks: Task[] = [];
  if (late) {
    tasks.push({
      key: "late",
      tone: "warning",
      title: `${plural(late, "visit has", "visits have")} not been checked into`,
      detail: late === 1
        ? "It was booked to start more than 15 minutes ago. Call the consultant, or move the visit."
        : "Each was booked to start more than 15 minutes ago. Call the consultant, or move the visit.",
      href: "/visits?view=attention",
      action: "See visits",
    });
  }
  if (review?.counts.review) {
    tasks.push({
      key: "review",
      tone: "warning",
      title: `${plural(review.counts.review, "visit waits", "visits wait")} for review`,
      detail: [
        oldest ? `The oldest is from ${shortWeekday(oldest.scheduledStart.day)}.` : "",
        flagged ? `${plural(flagged, "is", "are")} flagged.` : "None are flagged.",
      ]
        .filter(Boolean)
        .join(" "),
      href: "/approvals",
      action: "Review",
    });
  }
  if (review?.counts.sent_back) {
    tasks.push({
      key: "sent-back",
      tone: "warning",
      title: `${plural(review.counts.sent_back, "visit is", "visits are")} sent back`,
      detail: review.counts.sent_back === 1 ? "It waits for its consultant to fix it or explain it." : "Each waits for its consultant to fix it or explain it.",
      href: "/approvals?view=sent_back",
      action: "See visits",
    });
  }
  if (may.renewals && clients?.attention.unauthorized) {
    tasks.push({
      key: "unauthorized",
      tone: "error",
      title: `${plural(clients.attention.unauthorized, "active client has", "active clients have")} no open authorization`,
      detail: "Their visits can't be billed until the Regional Center sends a new one.",
      href: "/clients?attention=unauthorized",
      action: "See clients",
    });
  }
  if (may.renewals && clients?.attention.ending) {
    tasks.push({
      key: "ending",
      tone: "warning",
      title: `${plural(clients.attention.ending, "authorization ends", "authorizations end")} within 30 days`,
      detail: clients.attention.ending === 1 ? "Ask the Regional Center for the renewal before the last day." : "Ask the Regional Center for each renewal before the last day.",
      href: "/clients?attention=ending&sort=ending",
      action: "See clients",
    });
  }
  if (staff?.attention.lapsed) {
    tasks.push({
      key: "lapsed",
      tone: "error",
      title: `${plural(staff.attention.lapsed, "staff member has", "staff have")} a lapsed or missing credential`,
      detail: "Ask for the renewed or missing card, and add it to their record.",
      href: "/staff?attention=lapsed",
      action: "See staff",
    });
  }
  if (staff?.attention.expiring) {
    tasks.push({
      key: "expiring",
      tone: "warning",
      title: `${plural(staff.attention.expiring, "staff member has", "staff have")} a credential that expires within 30 days`,
      detail: "Ask for the renewed card now.",
      href: "/staff?attention=expiring",
      action: "See staff",
    });
  }
  // A late check-in is happening now, so it leads; then what blocks billing or work; then the rest.
  const rank = (t: Task) => (t.key === "late" ? 0 : t.tone === "error" ? 1 : 2);
  tasks.sort((a, b) => rank(a) - rank(b));

  const counts = day?.counts;
  const summary = [
    !counts ? "" : counts.all
      ? `${plural(counts.all, "visit", "visits")} today${counts.done ? `, ${counts.done} done` : ""}${late ? `, ${late} not checked into` : ""}.`
      : "No visits booked today.",
    tasks.length ? `${plural(tasks.length, "thing needs", "things need")} you.` : "Nothing needs you.",
  ].filter(Boolean).join(" ");

  const ending = clients?.items.slice(0, SHORT_LIST) ?? [];
  const waiting = review?.items.slice(0, SHORT_LIST) ?? [];
  const today = day?.today ?? onCall?.today.day ?? null;
  const readerDay = today ?? (await readerToday());
  const seeAll = "link link-primary shrink-0 text-sm font-semibold";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={today ? longDay(today) : "Today"} description={summary} actions={options && today ? <ScheduleVisitDialog options={options} day={today} /> : undefined} />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-6 @container">
          <Card>
            <CardBody className="gap-1">
              <Heading level={2} size={5}>
                Needs you
              </Heading>
              {tasks.length ? (
                <List>
                  {tasks.map((t) => {
                    const Icon = t.tone === "error" ? CircleX : AlertTriangle;
                    return (
                      <ListRow key={t.key} className="flex-wrap items-start gap-x-3 gap-y-1 px-0 py-3">
                        <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${t.tone === "error" ? "text-error" : "text-warning"}`} />
                        <ListColGrow className="flex min-w-0 basis-0 flex-col gap-0.5">
                          <span className="font-semibold">{t.title}</span>
                          <span className="text-secondary">{t.detail}</span>
                        </ListColGrow>
                        {/* Beside the words from 640 px; under them, lined up with the words, on a phone. */}
                        <Link href={t.href} className="link link-primary ml-8 basis-full font-semibold sm:ml-0 sm:basis-auto sm:self-center">
                          {t.action}
                        </Link>
                      </ListRow>
                    );
                  })}
                </List>
              ) : (
                <EmptyState
                  icon={<CircleCheck aria-hidden />}
                  title="Nothing needs you now"
                  description="Late check-ins, visits to review, and authorizations and credentials to renew show here when your role looks after them."
                />
              )}
            </CardBody>
          </Card>

          {!day ? null : day.items.length ? (
            <VisitsTable
              visits={day.items}
              header={
                <CardBody className="flex-row flex-wrap items-baseline justify-between gap-2 pb-2">
                  <Heading level={2} size={5}>
                    Today&apos;s visits
                  </Heading>
                  <Link href="/visits" className={seeAll}>
                    Open Visits
                  </Link>
                </CardBody>
              }
            />
          ) : (
            <Card>
              <CardBody className="gap-1">
                <Heading level={2} size={5}>
                  Today&apos;s visits
                </Heading>
                <EmptyState
                  icon={<CalendarDays aria-hidden />}
                  title="No visits booked today"
                  description="Visits booked for today show here in time order, with what each check found."
                />
              </CardBody>
            </Card>
          )}
        </div>

        <div className="grid min-w-0 gap-6 lg:grid-cols-2 xl:grid-cols-1">
          {onCall && <OnCallNow week={onCall} />}

          {review && (
          <Card>
            <CardBody className="gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Heading level={2} size={5}>
                  Waiting longest for review
                </Heading>
                {review.counts.review > SHORT_LIST && (
                  <Link href="/approvals" className={seeAll}>
                    See all {review.counts.review}
                  </Link>
                )}
              </div>
              {waiting.length ? (
                <List>
                  {waiting.map((v) => (
                    <ListRow key={v.id} className="relative flex-wrap items-start gap-x-3 gap-y-1 px-0 py-2.5">
                      <ListColGrow className="flex min-w-0 basis-40 flex-col gap-0.5">
                        <Link href={`/approvals?visit=${v.id}`} className="link link-hover font-semibold after:absolute after:inset-0">
                          {listName(v.client)}
                        </Link>
                        <span className="text-sm text-secondary">
                          {shortWeekday(v.scheduledStart.day)} · {v.staff.name}
                        </span>
                      </ListColGrow>
                      <StateLabel {...visitState(v)} />
                    </ListRow>
                  ))}
                </List>
              ) : (
                <EmptyState icon={<CircleCheck aria-hidden />} title="No visits wait for review" description="Submitted visits show here, oldest first." />
              )}
            </CardBody>
          </Card>
          )}

          {clients && (
          <Card>
            <CardBody className="gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Heading level={2} size={5}>
                  Authorizations ending
                </Heading>
                {clients.attention.ending > SHORT_LIST && (
                  <Link href="/clients?attention=ending&sort=ending" className={seeAll}>
                    See all {clients.attention.ending}
                  </Link>
                )}
              </div>
              {ending.length ? (
                <List>
                  {ending.map((c) => {
                    const a = c.nextAuthorization!;
                    const left = daysUntil(a.endDate, readerDay);
                    return (
                      <ListRow key={c.id} className="relative flex-wrap items-start gap-x-3 gap-y-2 px-0 py-2.5">
                        <ListColGrow className="flex min-w-0 basis-40 flex-col gap-0.5">
                          <Link href={`/clients/${c.id}`} className="link link-hover font-semibold after:absolute after:inset-0">
                            {listName(c)}
                          </Link>
                          <span className="text-sm text-secondary">
                            {a.serviceName} · Ends {formatShortDay(a.endDate)}
                            {left >= 0 && ` (${left === 0 ? "today" : plural(left, "day", "days")})`}
                          </span>
                        </ListColGrow>
                        <UnitsBar used={a.unitsUsed} authorized={a.unitsAuthorized} unit={a.unit} />
                      </ListRow>
                    );
                  })}
                </List>
              ) : (
                <EmptyState
                  icon={<CircleCheck aria-hidden />}
                  title="No authorizations end within 30 days"
                  description="Authorizations that end soon show here, soonest first."
                />
              )}
            </CardBody>
          </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/** CRISIS-01: who answers the crisis line now, who is next, and the next time nobody does. */
function OnCallNow({ week }: { week: OnCallWeek }) {
  const today = week.today.day;
  const nowKey = `${week.today.day}T${week.today.time}`;
  const key = (t: { day: string; time: string }) => `${t.day}T${t.time}`;
  const next = week.shifts.find((s) => key(s.start) > nowKey);
  const gap = week.gaps.find((g) => key(g.end) > nowKey);
  const gapNow = gap && key(gap.start) <= nowKey;
  return (
    <Card>
      <CardBody className="gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Heading level={2} size={5}>
            On call now
          </Heading>
          <Link href="/crisis" className="link link-primary shrink-0 text-sm font-semibold">
            Roster
          </Link>
        </div>
        {week.now ? (
          <p className="flex items-start gap-2">
            <PhoneCall aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
            <span>
              <span className="font-semibold">{week.now.staff.name}</span> until {soon(week.now.end, today)}
            </span>
          </p>
        ) : (
          <p className="flex items-start gap-2">
            <CircleX aria-hidden className="mt-0.5 size-4 shrink-0 text-error" />
            <span className="font-semibold">Nobody is on call now</span>
          </p>
        )}
        {(next || (gap && !gapNow)) && (
          <ul className="flex flex-col gap-1 text-sm text-secondary">
            {next && (
              <li>
                Next: {next.staff.name}, {soon(next.start, today)} to {soon(next.end, today)}
              </li>
            )}
            {gap && !gapNow && (
              <li className="flex items-start gap-1.5">
                <AlertTriangle aria-hidden className="mt-0.5 size-3.5 shrink-0 text-warning" />
                Nobody from {soon(gap.start, today)} to {soon(gap.end, today)}
              </li>
            )}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
