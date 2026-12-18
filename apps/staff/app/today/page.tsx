import type { Metadata } from "next";
import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody, Collapse, CollapseContent, CollapseTitle, EmptyState, Heading, List, ListColGrow, ListRow, Stat, StatDesc, StatTitle, StatValue, Stats } from "@wizeworks/silicaui-react";
import { roleCan } from "@tendline/contracts";
import { AlertTriangle, CalendarDays, ChevronRight, CircleCheck, CircleX, PenLine, PhoneCall, Smartphone } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { listName } from "@/lib/clients";
import { shiftDay } from "@/lib/visits";
import { clockLinks } from "@/lib/referrals";
import { panelRows, sortTasks, stripTiles, taskGroup, todaySummary, TODAY_CLASS, type TaskTone } from "@/lib/today";
import { soon } from "@/lib/crisis";
import { getWords } from "@/lib/lang";
import { listApprovals } from "@/app/approvals/data";
import { getTodayContent } from "@/app/library/data";
import { listCalls, onCallWeek } from "@/app/crisis/data";
import { getBilling } from "@/app/billing/data";
import { listReferrals } from "@/app/referrals/data";
import { getReport, myReportsDue, overdueNotes } from "@/app/reports/data";
import { AuthEnding, FromOffice, MyReportsDuePanel, NotesOverdue, PanelHead, ReferralsOnClock, SHORT_LIST, TeamHours, TeamSupervision, WaitingReview } from "./panels";
import { listClients } from "@/app/individuals/data";
import { listPlans, planTemplates, plansToReview, plansToSign } from "@/app/plans/data";
import { listStaffPage } from "@/app/staff/data";
import { getGeneral } from "@/app/settings/general/data";
import { listRegionalCenters } from "@/app/regional-centers/data";
import { getPrivatePay } from "@/app/billing/private-pay/data";
import { getNoteTemplates } from "@/app/settings/note-templates/data";
import { listVisits, visitOptions } from "@/app/visits/data";
import { myTaskCounts } from "@/app/tasks/data";
import { listQuestions } from "@/app/library/questions/data";
import { incidentCounts } from "@/app/incidents/data";
import { ScheduleVisitDialog } from "@/app/visits/dialogs";
import { getBranding } from "@/lib/api";
import { PrintScheduleButton } from "./print-button";
import { VisitsTable } from "@/app/visits/visits-table";
import { AgencyLockup } from "@tendline/ui/agency-mark";
import { currentUser } from "@/lib/session";
import { readerToday } from "@/lib/zone";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.today.title };
}

/** Plans waiting for a signature shown one by one; past this, one line counts the rest. */
const SIGN_SHOWN = 3;

/** "Needs you" lines shown before "Show N more" (D-62). */
const TASKS_SHOWN = 5;

/** Today's visits the card shows: a late one first, then one under way, then the next to start (D-62). */
const visitRank = (v: { late: boolean; status: string }) => (v.late ? 0 : v.status === "in_progress" ? 1 : v.status === "scheduled" ? 2 : 3);

/** One thing someone has to act on, and where to act on it. */
interface Task {
  key: string;
  /** error: blocks billing or work now. warning: act soon. info: read it today. sign: a signature only this person can give. */
  tone: TaskTone;
  title: string;
  detail: string;
  href: string;
  action: string;
}

/**
 * DASH-01 to DASH-03: the day's work first. What needs this person now, today's
 * visits, who is on call, the visits waiting longest for review and the
 * authorizations that end next. Operations adds the referral clock and last
 * month's worksheets (DASH-02); a BCBA adds their team's hours, overdue notes
 * and the crisis calls for their clients since yesterday (DASH-03, CRISIS-05).
 * Each number comes from the same query as the page it links to, and each part
 * shows only for the roles that may see it (PLAT-01).
 *
 * D-62: "Needs you" holds only what no panel on the page shows. Overdue notes,
 * referrals on the clock, visits waiting for review and authorizations ending
 * have their own panels, each with its count, its first three and "See all".
 *
 * D-63, layout A: a strip of the day's facts under the title (visits to start,
 * under way and done, who is on call), "Needs you" beside "Today's visits", then
 * the panels in even rows. A gap in the on-call roster is a line in "Needs you".
 */
export default async function TodayPage() {
  const user = await currentUser();
  const { lang, t: words, f } = await getWords();
  const t = words.visits.today;
  const roles = user?.roles ?? [];
  const supervises = roles.includes("bcba");
  const may = {
    schedule: roleCan(roles, "schedule", "read"),
    book: roleCan(roles, "schedule", "write"),
    review: roleCan(roles, "approve_visits", "approve"),
    authorizations: roleCan(roles, "authorizations", "read"),
    renewals: roleCan(roles, "authorizations", "write"),
    credentials: roleCan(roles, "staff_records", "write"),
    onCall: roleCan(roles, "crisis_log", "read"),
    referrals: roleCan(roles, "referrals", "write"),
    monthEnd: roleCan(roles, "billing_worksheets", "read"),
    team: supervises && roleCan(roles, "dashboards", "read"),
    // An Owner sees every overdue note; a BCBA, their own people's.
    notes: (supervises || roles.includes("owner")) && roleCan(roles, "dashboards", "read"),
    myCalls: supervises && roleCan(roles, "crisis_log", "read") && !!user?.id,
    // CLIENT-02: a plan waits for a signature only someone who records signatures gives.
    // Anyone named as a staff signer signs their own line, with or without the right to record others'.
    toSign: roleCan(roles, "plans", "read") && !!user?.id,
    // CLIENT-02: a draft waits for a review only from someone who writes plans.
    toReview: roleCan(roles, "plans", "write") && !!user?.id,
    // CLIENT-02: a BCBA's own clients with no plan in use yet: the plan is theirs to write.
    noPlan: roles.includes("bcba") && roleCan(roles, "plans", "write") && !!user?.id,
    // PLAT-07: who sets the agency up sees what is left to set up.
    setup: roleCan(roles, "settings", "write"),
    // TASK-04: the reader's own tasks overdue or due today.
    tasks: roleCan(roles, "tasks", "read") && !!user?.id,
    // RPT-04: the reports the reader writes, due next.
    reportsDue: roleCan(roles, "report_deadlines", "read") && !!user?.id,
    // SUP-03: a BCBA's team against the supervision target.
    supervision: supervises && roleCan(roles, "supervision", "read") && !!user?.id,
    // CONTENT-10: Owner and Operations answer the questions staff ask.
    questions: roles.includes("owner") || roles.includes("operations"),
    // QA-02, QA-03: incidents to review (the office, a supervisor), and late corrective actions (the office).
    incidents: roleCan(roles, "incidents", "approve") && !!user?.id,
  };
  const [day, review, clients, staff, options, onCall, referrals, billing, team, notes, calls, news, toSign, toReview, noPlan, myPlans, myTasks, reportsDue, questions, incidents, supervision] = await Promise.all([
    may.schedule ? listVisits({}) : null,
    may.review ? listApprovals({ view: "review" }) : null,
    may.authorizations ? listClients({ status: "active", attention: "ending", sort: "ending" }) : null,
    may.credentials ? listStaffPage({ status: "active" }) : null,
    may.book ? visitOptions() : null,
    may.onCall ? onCallWeek() : null,
    may.referrals ? listReferrals("open") : null,
    may.monthEnd ? getBilling() : null,
    may.team ? getReport("hours", { team: "me" }) : null,
    may.notes ? overdueNotes(!roles.includes("owner")) : null,
    may.myCalls ? listCalls({ view: "all", bcba: user!.id!, recent: true }) : null,
    getTodayContent(),
    may.toSign ? plansToSign() : null,
    may.toReview ? plansToReview() : null,
    may.noPlan ? listClients({ status: "active", attention: "intake", bcba: "me" }) : null,
    may.noPlan ? listPlans({ view: "action", bcba: "me" }) : null,
    may.tasks ? myTaskCounts() : null,
    may.reportsDue ? myReportsDue() : null,
    may.questions ? listQuestions("open") : null,
    may.incidents ? incidentCounts() : null,
    may.supervision ? getReport("supervision", { team: "me" }) : null,
  ]);
  const [general, centers, privatePay, noteTemplates, templates] = await Promise.all([
    may.setup ? getGeneral() : null,
    may.setup ? listRegionalCenters() : null,
    may.setup && may.monthEnd ? getPrivatePay() : null,
    may.setup ? getNoteTemplates() : null,
    may.setup ? planTemplates() : null,
  ]);
  const kinds = new Set(centers?.flatMap((c) => c.serviceKinds) ?? []);
  const templated = new Set(noteTemplates?.templates.map((x) => x.service) ?? []);

  // PLAT-07: a new agency lands here with nothing set up. Until the basics are
  // in, the first task says what is left and opens the page for the next one.
  const setupSteps = general && centers
    ? [
        { done: !!(general.profile.legalName && general.profile.mainPhone && general.profile.mailingAddress), text: t.setup.details, href: "/settings/general" },
        { done: centers.some((c) => c.serviceCount > 0) || !!privatePay?.customers.length, text: t.setup.billing, href: "/regional-centers" },
        // Only once a center has services: an agency that bills only private pay has no service kinds to template.
        ...(kinds.size ? [{ done: [...kinds].every((k) => templated.has(k)), text: t.setup.notes, href: "/settings/note-templates" }] : []),
        // VISIT-08: once there is a plan template, one of them holds the target behaviors consultants count.
        ...(templates?.length ? [{ done: templates.some((x) => x.sections.some((s) => s.kind === "rows" && s.targets)), text: t.setup.targets, href: "/settings/plan-templates" }] : []),
        { done: (staff?.total ?? 0) > 1, text: t.setup.people, href: "/settings/users" },
      ]
    : [];
  const nextStep = setupSteps.find((s) => !s.done);

  const late = day?.items.filter((v) => v.late).length ?? 0;

  const tasks: Task[] = [];
  if (nextStep) {
    tasks.push({
      key: "setup",
      tone: "warning",
      title: t.setup.title((await getBranding())?.displayName ?? "", setupSteps.filter((s) => s.done).length, setupSteps.length),
      detail: t.setup.next(nextStep.text),
      href: nextStep.href,
      action: t.setup.action,
    });
  }
  if (myTasks && (myTasks.overdue || myTasks.dueToday)) {
    tasks.push({
      key: "tasks",
      tone: myTasks.overdue ? "warning" : "info",
      title: words.work.tasks.today.title(myTasks.overdue, myTasks.dueToday),
      detail: words.work.tasks.today.text,
      href: myTasks.overdue ? "/tasks?state=overdue" : "/tasks?state=due_soon",
      action: words.work.tasks.today.action,
    });
  }
  if (incidents?.waiting) {
    tasks.push({
      key: "incidents",
      tone: "warning",
      title: words.quality.incidents.today.waiting(incidents.waiting),
      detail: words.quality.incidents.today.waitingText,
      href: "/incidents",
      action: words.quality.incidents.today.waitingAction,
    });
  }
  if (incidents?.overdueActions) {
    tasks.push({
      key: "corrective-actions",
      tone: "warning",
      title: words.quality.incidents.today.overdue(incidents.overdueActions),
      detail: words.quality.incidents.today.overdueText,
      href: "/reports/incidents",
      action: words.quality.incidents.today.overdueAction,
    });
  }
  if (questions?.counts.open) {
    tasks.push({
      key: "questions",
      tone: "info",
      title: words.work.questions.today.title(questions.counts.open),
      detail: words.work.questions.today.text,
      href: "/library/questions",
      action: words.work.questions.today.action,
    });
  }
  if (late) {
    tasks.push({
      key: "late",
      tone: "warning",
      title: t.late.title(late),
      detail: t.late.text(late),
      href: "/visits?view=attention",
      action: t.seeVisits,
    });
  }
  if (review?.counts.sent_back) {
    tasks.push({
      key: "sent-back",
      tone: "warning",
      title: t.sentBack.title(review.counts.sent_back),
      detail: t.sentBack.text(review.counts.sent_back),
      href: "/approvals?view=sent_back",
      action: t.seeVisits,
    });
  }
  if (may.renewals && clients?.attention.unauthorized) {
    tasks.push({
      key: "unauthorized",
      tone: "error",
      title: t.unauthorized.title(clients.attention.unauthorized),
      detail: t.unauthorized.text,
      href: "/individuals?attention=unauthorized",
      action: t.seeClients,
    });
  }
  if (staff?.attention.lapsed) {
    tasks.push({
      key: "lapsed",
      tone: "error",
      title: t.lapsed.title(staff.attention.lapsed),
      detail: t.lapsed.text,
      href: "/staff?attention=lapsed",
      action: t.seeStaff,
    });
  }
  if (staff?.attention.expiring) {
    tasks.push({
      key: "expiring",
      tone: "warning",
      title: t.expiring.title(staff.attention.expiring),
      detail: t.expiring.text,
      href: "/staff?attention=expiring",
      action: t.seeStaff,
    });
  }
  // DASH-02: new referrals on the 24-hour clock (REF-04). Their panel lists them; the late ones get their own link.
  const onClock = (referrals?.items ?? []).filter((r) => r.status === "new" && r.minutesLeft !== null).sort((a, b) => a.minutesLeft! - b.minutesLeft!);
  const pastDue = onClock.filter((r) => r.minutesLeft! < 0).length;
  // DASH-02: month-end readiness. Last month's worksheets that are not yet in the eBilling portal.
  const lastMonth = billing?.previous;
  const notEntered = lastMonth?.centers.filter((c) => c.lines > 0 && (c.state === "draft" || c.state === "ready")) ?? [];
  if (lastMonth && notEntered.length) {
    const held = notEntered.reduce((n, c) => n + c.held, 0);
    tasks.push({
      key: "month-end",
      tone: "warning",
      title: t.monthEnd.title(notEntered.length, f.month(lastMonth.month)),
      detail: [t.monthEnd.text, held ? t.monthEnd.held(held) : ""].filter(Boolean).join(" "),
      href: `/billing?month=${lastMonth.month}`,
      action: t.openBilling,
    });
  }
  // CRISIS-05: a BCBA reads the calls for their clients the next morning.
  const today0 = day?.today ?? onCall?.today.day ?? (await readerToday());
  const fresh = (calls?.items ?? []).filter((c) => c.receivedAt.day >= shiftDay(today0, -1));
  if (fresh.length) {
    const last = fresh[0]!;
    tasks.push({
      key: "crisis-calls",
      tone: "info",
      title: t.crisis.title(fresh.length),
      detail: t.crisis.text(listName(last.client), last.receivedAt.day === today0, f.clock(last.receivedAt.time), last.takenBy.name),
      href: `/crisis/calls?view=all&bcba=${user!.id}`,
      action: t.readLog,
    });
  }

  // CLIENT-02, PORTAL-03: a signer of the BCBA's own plan asked for a change in the portal instead of signing.
  const open = myPlans?.items ?? [];
  for (const p of open.filter((x) => x.changeRequest).slice(0, SIGN_SHOWN)) {
    tasks.push({
      key: `change-${p.id}`,
      tone: "warning",
      title: t.changeAsked.title(listName(p.client), p.changeRequest!.from),
      detail: t.changeAsked.text,
      href: `/plans/${p.id}`,
      action: t.changeAsked.action,
    });
  }

  // CLIENT-02: the BCBA's own drafts. One sent back by a reviewer comes first; one out for review waits on the reviewer.
  const drafts = open.filter((x) => x.status === "draft");
  for (const p of drafts.filter((d) => !d.reviewWaiting).slice(0, SIGN_SHOWN)) {
    tasks.push({
      key: `draft-${p.id}`,
      tone: p.sentBack ? "warning" : "info",
      title: p.sentBack ? t.myDraft.sentBack(listName(p.client), p.title, p.sentBack.reviewer) : t.myDraft.title(listName(p.client), p.title),
      detail: p.sentBack ? t.myDraft.sentBackText : t.myDraft.text,
      href: `/plans/${p.id}`,
      action: t.myDraft.action,
    });
  }

  // CLIENT-02: the BCBA's own clients with no plan in use and none being written or signed. One opens that client's plans; more open the list.
  const drafted = new Set(open.map((d) => d.client.id));
  const planless = (noPlan?.items ?? []).filter((c) => !drafted.has(c.id));
  if (planless.length) {
    const one = planless.length === 1 ? planless[0]! : null;
    tasks.push({
      key: "no-plan",
      tone: "info",
      title: one ? t.noPlan.one(listName(one)) : t.noPlan.many(planless.length),
      detail: t.noPlan.text,
      href: one ? `/individuals/${one.id}/plans` : "/individuals?attention=intake&bcba=me",
      action: one ? t.noPlan.start : words.clients.list.title,
    });
  }

  // CLIENT-02: drafts waiting for this person's review, oldest asked first.
  for (const p of toReview?.items.slice(0, SIGN_SHOWN) ?? []) {
    tasks.push({
      key: `review-${p.id}`,
      tone: "sign",
      title: t.toReview.title(listName(p.client), p.title),
      detail: t.toReview.text,
      href: `/plans/${p.id}`,
      action: t.toReview.action,
    });
  }

  // CLIENT-02: plans waiting for this person's signature, oldest sent first; past three, one line counts the rest.
  const unsigned = toSign?.items ?? [];
  for (const p of unsigned.slice(0, SIGN_SHOWN)) {
    tasks.push({
      key: `sign-${p.id}`,
      tone: "sign",
      title: t.toSign.title(listName(p.client), p.title),
      detail: p.sentOn ? t.toSign.text(f.shortDay(p.sentOn)) : "",
      href: `/plans/${p.id}`,
      action: t.toSign.action,
    });
  }
  if (unsigned.length > SIGN_SHOWN) {
    tasks.push({
      key: "sign-more",
      tone: "sign",
      title: t.toSign.more(unsigned.length - SIGN_SHOWN),
      detail: t.toSign.moreText,
      href: "/plans",
      action: words.clients.plans.title,
    });
  }

  // CRISIS-01: the strip names who is on call now. A gap in the roster is work: nobody now blocks the crisis line; one coming is for this week.
  const crisisLine = onCall ? !!(await getBranding())?.crisisLineNumber : false;
  const nowKey = onCall ? `${onCall.today.day}T${onCall.today.time}` : "";
  const at = (x: { day: string; time: string }) => `${x.day}T${x.time}`;
  const gap = onCall?.gaps.find((g) => at(g.end) > nowKey);
  if (onCall && crisisLine && gap) {
    const gapNow = at(gap.start) <= nowKey;
    tasks.push({
      key: "on-call-gap",
      tone: gapNow ? "error" : "warning",
      title: gapNow ? t.nobodyOnCall : t.onCallGap.soon(soon(gap.start, onCall.today.day, lang), soon(gap.end, onCall.today.day, lang)),
      detail: t.onCallGap.text,
      href: "/crisis",
      action: t.roster,
    });
  }

  // D-63: a fixed order, "Urgent today" first, then "This week".
  const ordered = sortTasks(tasks);

  const ending = clients?.items.slice(0, SHORT_LIST) ?? [];
  const today = day?.today ?? onCall?.today.day ?? null;
  const branding = await getBranding();
  const nextVisits = day
    ? [...day.items].sort((a, b) => visitRank(a) - visitRank(b)).slice(0, SHORT_LIST).sort((a, b) => a.scheduledStart.time.localeCompare(b.scheduledStart.time))
    : [];

  // D-63: the strip. Facts about the day only; the day's total heads "Today's visits".
  const tiles = stripTiles(
    {
      counts: day?.counts ?? null,
      inProgress: day?.items.filter((v) => v.status === "in_progress").length ?? 0,
      onCall: onCall && crisisLine ? { name: onCall.now?.staff.name ?? null, until: onCall.now ? soon(onCall.now.end, onCall.today.day, lang) : null } : null,
    },
    lang,
  );

  // When nothing is left to start today, one quiet line says what tomorrow holds.
  const dayDone = !!day && day.counts.upcoming === 0 && late === 0 && !day.items.some((v) => v.status === "in_progress");
  const tomorrow = dayDone && today ? await listVisits({ day: shiftDay(today, 1) }).catch(() => null) : null;
  const tomorrowLine = tomorrow
    ? t.tomorrow(tomorrow.counts.all, tomorrow.items.length ? f.clock([...tomorrow.items].sort((a, b) => a.scheduledStart.time.localeCompare(b.scheduledStart.time))[0]!.scheduledStart.time) : "")
    : null;

  // D-63: the panels in the order the work runs: news to confirm, the team, notes, referrals, review, renewals.
  // A panel with nothing in it does not show.
  const panels: { key: string; title: string; count: number; href: string; node: React.ReactNode }[] = [];
  const shownNews = news.cards.length + news.more;
  if (news.cards.length) panels.push({ key: "office", title: t.office, count: shownNews, href: "/library", node: <FromOffice content={news} /> });
  if (team?.rows.length) panels.push({ key: "team", title: t.team, count: team.rows.length, href: "/reports/hours", node: <TeamHours report={team} /> });
  if (supervision?.rows.some((x) => x.state !== "no_hours")) {
    panels.push({ key: "supervision", title: words.clinical.supervision.team, count: supervision.rows.filter((x) => x.state !== "no_hours").length, href: "/reports/supervision", node: <TeamSupervision report={supervision} /> });
  }
  if (notes?.items.length) panels.push({ key: "notes", title: t.notesOverdue, count: notes.items.length, href: "/visits/notes", node: <NotesOverdue items={notes.items} /> });
  if (reportsDue?.items.length) {
    const all = `/reports/deadlines?writer=${encodeURIComponent(user!.id!)}`;
    panels.push({ key: "reports-due", title: words.clinical.today.reportsDue, count: reportsDue.total, href: all, node: <MyReportsDuePanel mine={reportsDue} href={all} today={today0} /> });
  }
  if (referrals && onClock.length) {
    panels.push({
      key: "referrals",
      title: pastDue === onClock.length ? t.referralsLate : t.referrals,
      count: onClock.length,
      href: clockLinks(onClock.length, pastDue).all!,
      node: <ReferralsOnClock items={onClock} late={pastDue} />,
    });
  }
  if (review?.counts.review) panels.push({ key: "review", title: t.waitingLongest, count: review.counts.review, href: "/approvals", node: <WaitingReview items={review.items} count={review.counts.review} /> });
  if (clients?.attention.ending && ending.length) {
    panels.push({
      key: "ending",
      title: t.authEnding,
      count: clients.attention.ending,
      href: "/individuals?attention=ending&sort=ending",
      node: <AuthEnding items={ending} count={clients.attention.ending} today={today0} />,
    });
  }
  let start = 0;
  const rows = panelRows(panels.length).map((size) => {
    const row = panels.slice(start, start + size);
    start += size;
    return row;
  });

  const visitsCard = !day ? null : day.items.length ? (
    // "Print schedule" prints only this: every visit of the day, under the agency's logo (WEB-08) and a line naming the agency and the day.
    // On screen the card shows three (D-62): late, under way, then next.
    <div data-print className="h-full print:w-full">
      <div className="h-full print:hidden">
        <VisitsTable
          fullNames
          className="h-full"
          visits={nextVisits}
          header={
            <CardBody className={TODAY_CLASS.cardHead}>
              <PanelHead title={t.visits} count={day.items.length} all={{ href: "/visits", label: t.seeAll(day.items.length) }} />
            </CardBody>
          }
          footer={tomorrowLine ? <p className="mt-auto px-6 py-4 text-sm text-secondary">{tomorrowLine}</p> : undefined}
        />
      </div>
      <div className="hidden print:block">
        <VisitsTable
          fullNames
          visits={day.items}
          header={
            <CardBody className="pb-2">
              {branding && (
                <span className="w-full pb-2">
                  <AgencyLockup branding={branding} size="sm" />
                </span>
              )}
              <Heading level={2} size={5}>
                {t.printedSchedule(f.longDay(day.today), branding?.displayName ?? "")}
              </Heading>
            </CardBody>
          }
        />
      </div>
    </div>
  ) : (
    <Card className="h-full">
      <CardBody className="gap-1">
        <Heading level={2} size={5}>
          {t.visits}
        </Heading>
        <EmptyState icon={<CalendarDays aria-hidden />} title={t.noVisitsTitle} description={t.noVisitsText} />
        {tomorrowLine && <p className="mt-auto text-sm text-secondary">{tomorrowLine}</p>}
      </CardBody>
    </Card>
  );

  const shown = ordered.slice(0, TASKS_SHOWN);
  const folded = ordered.slice(TASKS_SHOWN);
  const headed = new Set(shown.map(taskGroup));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={today ? f.label(f.longDay(today)) : t.title}
        description={todaySummary(ordered, lang)}
        actions={
          (day?.items.length || (options && today)) ? (
            <>
              {day && day.items.length > 0 && <PrintScheduleButton label={t.printSchedule} />}
              {options && today && <ScheduleVisitDialog options={options} day={today} />}
            </>
          ) : undefined
        }
      />

      {/* VISIT-11: a consultant's invitation opens this app; their visits are checked in on the consultant app. */}
      {roles.includes("consultant") && user?.visitApp && (
        <Alert color="info" variant="soft">
          <Smartphone aria-hidden />
          <AlertContent>
            <AlertTitle>{t.visitApp.title}</AlertTitle>
            <AlertDescription>
              {t.visitApp.text}{" "}
              <a href={user.visitApp} className="link link-primary font-semibold">{user.visitApp.replace(/^https?:\/\//, "").replace(/\/$/, "")}</a>
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {/*
        D-63, layout A. Under 32 rem (a phone): the strip 2 by 2, then each panel is one tappable row.
        From 32 rem: the strip in one row, the panels two across. From 56 rem (1280 px with the sidebar open):
        "Needs you" beside "Today's visits". From 64 rem (1440 px): the panels four across, in even rows.
      */}
      <div className="@container flex flex-col gap-6">
        {tiles.length > 0 && (
          <section aria-label={t.strip.label}>
            <Stats className="grid w-full grid-cols-2 bg-base-100 @lg:grid-flow-col @lg:grid-cols-none @lg:auto-cols-fr [&_.stat]:@max-lg:px-4">
              {tiles.map((x) => (
                <Stat key={x.key} className={TODAY_CLASS.tile}>
                  <StatTitle>
                    <Link href={x.href} className={TODAY_CLASS.tileLink}>
                      {x.label}
                    </Link>
                  </StatTitle>
                  <ChevronRight aria-hidden className={TODAY_CLASS.tileMark} />
                  <StatValue className={x.key === "on_call" ? TODAY_CLASS.tileValueWraps : "tabular-nums"}>{x.value}</StatValue>
                  {x.note && <StatDesc>{x.note}</StatDesc>}
                </Stat>
              ))}
            </Stats>
          </section>
        )}

        <div className="grid grid-cols-1 items-stretch gap-6 @[56rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card className="h-full">
            <CardBody className="gap-1">
              <Heading level={2} size={5}>
                {ordered.length ? t.counted(t.needsYou, ordered.length) : t.needsYou}
              </Heading>
              {ordered.length ? (
                <>
                  <TaskList tasks={shown} />
                  {folded.length > 0 && (
                    <Collapse ghost>
                      <CollapseTitle className="min-h-11 px-0 font-semibold text-primary">{t.showMore(folded.length)}</CollapseTitle>
                      <CollapseContent className="px-0">
                        <TaskList tasks={folded} headed={headed} />
                      </CollapseContent>
                    </Collapse>
                  )}
                </>
              ) : (
                <EmptyState icon={<CircleCheck aria-hidden />} title={t.nothingNow} description={t.nothingNowText} />
              )}
            </CardBody>
          </Card>
          {visitsCard}
        </div>

        {rows.map((row) => (
          <div
            key={row.map((p) => p.key).join("-")}
            className={`hidden gap-6 @lg:grid @lg:grid-cols-2 ${row.length === 4 ? "@[64rem]:grid-cols-4" : row.length === 3 ? "@[64rem]:grid-cols-3" : ""}`}
          >
            {row.map((p, i) => (
              <div key={p.key} className={row.length % 2 === 1 && i === row.length - 1 ? (row.length === 3 ? "@lg:col-span-2 @[64rem]:col-span-1" : "@lg:col-span-2") : undefined}>
                {p.node}
              </div>
            ))}
          </div>
        ))}

        {/* A phone: each panel is one row that opens its full list. */}
        {panels.length > 0 && (
          <Card className="@lg:hidden">
            <CardBody className="py-1">
              <List>
                {panels.map((p) => (
                  <ListRow key={p.key} className="relative items-center gap-3 px-0 py-3">
                    <ListColGrow>
                      <Link href={p.href} aria-label={t.counted(p.title, p.count)} className="font-semibold row-link">
                        {p.title}
                      </Link>
                    </ListColGrow>
                    <span aria-hidden className="font-semibold tabular-nums">{p.count}</span>
                    <ChevronRight aria-hidden className="size-5 text-primary" />
                  </ListRow>
                ))}
              </List>
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}

/**
 * The "Needs you" lines, under "Urgent today" and "This week" (D-63). The link
 * sits right of the words at every width and the whole row taps; on a phone it
 * is a chevron, so a line stays two lines. `headed`: the groups whose heading
 * already shows above the fold, so the folded part does not repeat it.
 */
async function TaskList({ tasks, headed }: { tasks: Task[]; headed?: Set<"urgent" | "week"> }) {
  const t = (await getWords()).t.visits.today;
  const groups = (["urgent", "week"] as const).map((g) => ({ g, items: tasks.filter((x) => taskGroup(x) === g) })).filter((x) => x.items.length);
  return (
    <div className="flex flex-col gap-1">
      {groups.map(({ g, items }) => (
        <div key={g}>
          {!headed?.has(g) && (
            <Heading level={3} size={6} className={`pt-3 text-sm font-semibold ${g === "urgent" ? "text-error" : "text-warning"}`}>
              {g === "urgent" ? t.urgent : t.thisWeek}
            </Heading>
          )}
          <List>
            {items.map((x) => {
              const Icon = x.tone === "error" ? CircleX : x.tone === "warning" ? AlertTriangle : x.tone === "sign" ? PenLine : PhoneCall;
              return (
                <ListRow key={x.key} className="relative items-start gap-3 px-0 py-3">
                  <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${x.tone === "error" ? "text-error" : x.tone === "warning" ? "text-warning" : "text-primary"}`} />
                  <ListColGrow className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-semibold">{x.title}</span>
                    <span className="text-secondary">{x.detail}</span>
                  </ListColGrow>
                  <Link
                    href={x.href}
                    className="link link-primary inline-flex min-h-11 shrink-0 items-center gap-1 self-center font-semibold row-link sm:min-h-0"
                  >
                    <span className="sr-only sm:not-sr-only">{x.action}</span>
                    <ChevronRight aria-hidden className="size-5 sm:hidden" />
                  </Link>
                </ListRow>
              );
            })}
          </List>
        </div>
      ))}
    </div>
  );
}
