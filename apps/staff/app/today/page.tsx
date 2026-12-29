import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CardBody, Heading } from "@wizeworks/silicaui-react";
import { boardRange, roleCan, seesWholeAgency } from "@tendline/contracts";
import { PenLine, PhoneCall, Smartphone } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { StatStrip } from "@tendline/ui/stat-strip";
import { BoardCardLoading, BoardPanels, BoardRangeSwitch } from "@tendline/ui/today-board";
import { HomeNumber, HomeTodo, PANEL_ROWS, TODO_ICON, TodoLink, todoAll, type TodoItem } from "@/components/home-parts";
import { listName, clientLabel, seesAllNames } from "@/lib/clients";
import { shiftDay } from "@/lib/visits";
import { sortTasks, stripTiles, taskGroup, todaySummary, type TaskTone } from "@/lib/today";
import { soon } from "@/lib/crisis";
import { getWords } from "@/lib/lang";
import { listApprovals } from "@/app/visits/log-data";
import { getTodayContent } from "@/app/library/data";
import { listCalls, onCallWeek } from "@/app/crisis/data";
import { getBilling } from "@/app/billing/data";
import { listReferrals } from "@/app/referrals/data";
import { getReport, myReportsDue, overdueNotes } from "@/app/reports/data";
import { AuthEnding, FromOffice, MyReportsDuePanel, NotesOverdue, ReferralsOnClock, TeamHours, TeamSupervision, TodayVisits, WaitingReview } from "./panels";
import { listClients } from "@/app/individuals/data";
import { listPlans, planTemplates, plansToReview, plansToSign } from "@/app/plans/data";
import { listStaffPage } from "@/app/staff/data";
import { getGeneral } from "@/app/settings/general/data";
import { listRegionalCenters } from "@/app/regional-centers/data";
import { getPrivatePay } from "@/app/billing/private-pay/data";
import { getNoteTemplates } from "@/app/settings/note-templates/data";
import { listVisits, withoutCancelled } from "@/app/visits/data";
import { myTaskCounts } from "@/app/tasks/data";
import { listQuestions } from "@/app/library/questions/data";
import { incidentCounts } from "@/app/incidents/data";
import { AddVisitLink } from "@/app/visits/add-visit-link";
import { getBranding } from "@/lib/api";
import { getBoard, TodayNumbers } from "./board";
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

/** Today's visits the card shows: a late one first, then one under way, then the next to start (D-62). */
const visitRank = (v: { late: boolean; status: string }) => (v.late ? 0 : v.status === "in_progress" ? 1 : v.status === "scheduled" ? 2 : 3);

/** A "Needs you" tone as a To do tone: a signature and a line to read wait on the reader, not on a deadline. */
const TONE: Record<TaskTone, TodoItem["tone"]> = { error: "error", warning: "warning", info: "waiting", sign: "waiting" };

/** A panel's own data, started before the page waits on To do's. Marked handled here; the panel that awaits it still gets the error. */
function started<T>(p: Promise<T>): Promise<T> {
  p.catch(() => undefined);
  return p;
}

/** One thing someone has to act on, and where to act on it. */
interface Task {
  key: string;
  /** error: blocks billing or work now. warning: act soon. info: read it today. sign: a signature only this person can give. */
  tone: TaskTone;
  title: string;
  detail: string;
  href: string;
  action: string;
  /** The link's whole name for a screen reader, when the button alone does not say it. */
  label?: string;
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
 * D-173: for the roles that read dashboards the page is its numbers: the large
 * chart, the visits right now, To do, the month and a card for each part of the
 * work (`TodayNumbers`). The panels under them hold what no card shows: news to
 * confirm, the team, notes and reports due. Any other role gets the home page
 * standard (D-132): To do, the day's numbers, then the panels.
 *
 * A gap in the on-call roster is a To do line. A panel whose data is its own
 * loads on its own Suspense.
 */
export default async function TodayPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const user = await currentUser();
  const { lang, t: words, f } = await getWords();
  const t = words.visits.today;
  const roles = user?.roles ?? [];
  const supervises = roles.includes("bcba");
  const may = {
    // D-173: the page of numbers.
    board: roleCan(roles, "dashboards", "read"),
    centers: seesWholeAgency(roles),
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
  const range = boardRange(raw.range);
  const numbers = started(may.board ? getBoard(range) : Promise.resolve(null));
  // The panels' own data starts first and is awaited inside each panel's Suspense.
  const panelData = {
    news: started(getTodayContent()),
    team: started(may.team ? getReport("hours", { team: "me" }) : Promise.resolve(null)),
    supervision: started(may.supervision ? getReport("supervision", { team: "me" }) : Promise.resolve(null)),
    notes: started(may.notes ? overdueNotes(!roles.includes("owner")) : Promise.resolve(null)),
    reportsDue: started(may.reportsDue ? myReportsDue() : Promise.resolve(null)),
    referrals: started(may.referrals && !may.board ? listReferrals({ view: "open", size: "100" }) : Promise.resolve(null)),
  };
  const [day, review, clients, staff, onCall, billing, calls, toSign, toReview, noPlan, myPlans, myTasks, questions, incidents] = await Promise.all([
    may.schedule ? listVisits({}).then(withoutCancelled) : null,
    may.review ? listApprovals({ view: "review" }) : null,
    may.authorizations ? listClients({ status: "active", attention: "ending", sort: "ending", size: "100" }) : null,
    may.credentials ? listStaffPage({ status: "active" }) : null,
    may.onCall ? onCallWeek() : null,
    may.monthEnd ? getBilling() : null,
    may.myCalls ? listCalls({ view: "all", bcba: user!.id!, recent: true }) : null,
    may.toSign ? plansToSign() : null,
    may.toReview ? plansToReview() : null,
    may.noPlan ? listClients({ status: "active", attention: "intake", bcba: "me", size: "100" }) : null,
    may.noPlan ? listPlans({ view: "action", bcba: "me" }) : null,
    may.tasks ? myTaskCounts() : null,
    may.questions ? listQuestions({ view: "open" }) : null,
    may.incidents ? incidentCounts() : null,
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

  const lateVisits = day?.items.filter((v) => v.late) ?? [];
  const late = lateVisits.length;
  const board = await numbers;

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
      href: "/tasks",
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
  // One late visit: its line names the person to call. More: the line opens the list.
  const only = late === 1 ? lateVisits[0]! : null;
  if (only?.staff.phone) {
    tasks.push({
      key: "late",
      tone: "warning",
      title: words.shared.board.office.notIn(only.staff.name),
      detail: words.shared.board.office.dueAt(f.clock(only.scheduledStart.time), clientLabel(only.client, seesAllNames(roles))),
      href: `tel:${only.staff.phone.replace(/[^\d+]/g, "")}`,
      action: words.shared.board.office.call,
      label: words.visits.table.callName(only.staff.name),
    });
  } else if (late) {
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
      href: "/visits/list?view=sent_back&month=all",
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
      href: "/billing",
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

  // D-63: a fixed order: what is urgent today, then the rest of the week.
  const ordered = sortTasks(tasks);
  const todo: TodoItem[] = ordered.map((x) => ({
    id: x.key,
    what: x.title,
    why: x.detail || undefined,
    tone: TONE[x.tone],
    icon: x.tone === "sign" ? <PenLine /> : x.key === "crisis-calls" ? <PhoneCall /> : TODO_ICON[TONE[x.tone]],
    action: x.href.startsWith("tel:") ? (
      <a href={x.href} aria-label={x.label} className="btn btn-sm whitespace-nowrap max-sm:min-h-11">
        {x.action}
      </a>
    ) : (
      <TodoLink href={x.href}>{x.action}</TodoLink>
    ),
  }));
  // VISIT-11: a consultant's invitation opens this app; their visits are checked in on the consultant app.
  if (roles.includes("consultant") && user?.visitApp) {
    todo.unshift({
      id: "visit-app",
      what: t.visitApp.title,
      why: `${t.visitApp.text} ${user.visitApp.replace(/^https?:\/\//, "").replace(/\/$/, "")}`,
      tone: "waiting",
      icon: <Smartphone />,
      action: (
        <a href={user.visitApp} className="btn btn-sm whitespace-nowrap max-sm:min-h-11">
          {t.visitApp.open}
        </a>
      ),
    });
  }

  const ending = clients?.items.slice(0, PANEL_ROWS) ?? [];
  const today = day?.today ?? onCall?.today.day ?? board?.today ?? null;
  const branding = await getBranding();
  const nextVisits = day
    ? [...day.items].sort((a, b) => visitRank(a) - visitRank(b)).slice(0, PANEL_ROWS).sort((a, b) => a.scheduledStart.time.localeCompare(b.scheduledStart.time))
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
  const tomorrow = dayDone && today ? await listVisits({ day: shiftDay(today, 1) }).then(withoutCancelled).catch(() => null) : null;
  const tomorrowLine = tomorrow
    ? t.tomorrow(tomorrow.counts.all, tomorrow.items.length ? f.clock([...tomorrow.items].sort((a, b) => a.scheduledStart.time.localeCompare(b.scheduledStart.time))[0]!.scheduledStart.time) : "")
    : null;

  const b = words.shared.board;
  const says = late ? b.office.late(late) : todaySummary(ordered, lang);
  const onCallNow = onCall && crisisLine ? (onCall.now ? b.office.onCall(onCall.now.staff.name, soon(onCall.now.end, onCall.today.day, lang)) : b.office.nobody) : null;
  const loading = <BoardCardLoading label={t.loading} />;
  const reportsAll = user?.id ? `/reports/deadlines?writer=${encodeURIComponent(user.id)}` : "/reports/deadlines";

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={t.title}
        description={today ? `${f.label(f.longDay(today))}. ${says}` : says}
        actions={
          (board || day?.items.length || may.book) ? (
            <>
              {board && <BoardRangeSwitch range={range} words={b} path="/today" link={Link} />}
              {day && day.items.length > 0 && <PrintScheduleButton label={b.office.print} says={t.printSchedule} />}
              {may.book && <AddVisitLink start={{ from: "today" }} />}
            </>
          ) : undefined
        }
      />

      {board ? (
        <TodayNumbers
          board={board}
          todo={todo}
          urgent={ordered.filter((x) => taskGroup(x) === "urgent").length}
          expanded={raw.todo === "all"}
          fullNames={seesAllNames(roles)}
          visits={may.schedule}
          centers={may.centers}
          onCall={onCallNow}
          tomorrow={tomorrowLine}
        />
      ) : (
        <HomeTodo items={todo} total={todo.length} allHref={todoAll("/today")} expanded={raw.todo === "all"} words={words.shared.home} />
      )}

      {!board && tiles.length > 0 && (
        <StatStrip label={t.strip.label}>
          {tiles.map((x) => (
            <HomeNumber key={x.key} href={x.href} title={x.label} value={x.value} desc={x.note} wrap={x.key === "on_call"} />
          ))}
        </StatStrip>
      )}

      {/* D-132: the panels in the order the work runs. What a card above shows has no panel, and a panel with nothing in it does not show. */}
      <BoardPanels close={!!board}>
        {day && !board && <TodayVisits visits={nextVisits} total={day.items.length} tomorrow={tomorrowLine} />}
        <Suspense fallback={loading}>
          <FromOffice data={panelData.news} />
        </Suspense>
        {may.team && (
          <Suspense fallback={loading}>
            <TeamHours data={panelData.team} />
          </Suspense>
        )}
        {may.supervision && (
          <Suspense fallback={loading}>
            <TeamSupervision data={panelData.supervision} />
          </Suspense>
        )}
        {may.notes && (
          <Suspense fallback={loading}>
            <NotesOverdue data={panelData.notes} />
          </Suspense>
        )}
        {may.reportsDue && (
          <Suspense fallback={loading}>
            <MyReportsDuePanel data={panelData.reportsDue} href={reportsAll} today={today0} />
          </Suspense>
        )}
        {may.referrals && !board && (
          <Suspense fallback={loading}>
            <ReferralsOnClock data={panelData.referrals} />
          </Suspense>
        )}
        {!board && review?.counts.review ? <WaitingReview items={review.items} count={review.counts.review} /> : null}
        {!board && clients?.attention.ending && ending.length ? <AuthEnding items={ending} count={clients.attention.ending} today={today0} /> : null}
      </BoardPanels>

      {/* "Print schedule" prints only this: every visit of the day, under the agency's logo (WEB-08) and a line naming the agency and the day. */}
      {day && day.items.length > 0 && (
        <div data-print className="hidden w-full print:block">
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
      )}
    </div>
  );
}
