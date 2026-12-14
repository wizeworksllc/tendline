import type { Metadata } from "next";
import Link from "next/link";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState, Heading, List, ListColGrow, ListRow } from "@wizeworks/silicaui-react";
import { roleCan, type OnCallWeek } from "@tendline/contracts";
import { AlertTriangle, BookOpen, CalendarDays, CircleCheck, CircleX, Megaphone, PenLine, PhoneCall, Pin, Smartphone } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { StateLabel } from "@/components/state-label";
import { UnitsBar } from "@/components/units-bar";
import { listName } from "@/lib/clients";
import { daysUntil } from "@/lib/format";
import { shiftDay, visitState } from "@/lib/visits";
import { soon } from "@/lib/crisis";
import { getWords } from "@/lib/lang";
import { listApprovals } from "@/app/approvals/data";
import { getTodayContent } from "@/app/library/data";
import { listCalls, onCallWeek } from "@/app/crisis/data";
import { getBilling } from "@/app/billing/data";
import { listReferrals } from "@/app/referrals/data";
import { dueText } from "@/lib/referrals";
import { getReport, overdueNotes } from "@/app/reports/data";
import { NotesOverdue, ReferralsOnClock, SHORT_LIST, TeamHours } from "./panels";
import { listClients } from "@/app/clients/data";
import { listPlans, planTemplates, plansToReview, plansToSign } from "@/app/plans/data";
import { listStaffPage } from "@/app/staff/data";
import { getGeneral } from "@/app/settings/general/data";
import { listRegionalCenters } from "@/app/settings/regional-centers/data";
import { getPrivatePay } from "@/app/billing/private-pay/data";
import { getNoteTemplates } from "@/app/settings/note-templates/data";
import { listVisits, visitOptions } from "@/app/visits/data";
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

// On a phone each link is a full 44 px tap target; beside a heading it keeps its line.
const SEE_ALL_LINK = "link link-primary inline-flex min-h-11 shrink-0 items-center text-sm font-semibold sm:min-h-0";

/** Plans waiting for a signature shown one by one; past this, one line counts the rest. */
const SIGN_SHOWN = 3;

/** One thing someone has to act on, and where to act on it. */
interface Task {
  key: string;
  /** error: blocks billing or work now. warning: act soon. info: read it today. sign: a signature only this person can give. */
  tone: "error" | "warning" | "info" | "sign";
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
  };
  const [day, review, clients, staff, options, onCall, referrals, billing, team, notes, calls, news, toSign, toReview, noPlan, myPlans] = await Promise.all([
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
        { done: centers.some((c) => c.serviceCount > 0) || !!privatePay?.customers.length, text: t.setup.billing, href: "/settings/regional-centers" },
        // Only once a center has services: an agency that bills only private pay has no service kinds to template.
        ...(kinds.size ? [{ done: [...kinds].every((k) => templated.has(k)), text: t.setup.notes, href: "/settings/note-templates" }] : []),
        // VISIT-08: once there is a plan template, one of them holds the target behaviors consultants count.
        ...(templates?.length ? [{ done: templates.some((x) => x.sections.some((s) => s.kind === "rows" && s.targets)), text: t.setup.targets, href: "/settings/plan-templates" }] : []),
        { done: (staff?.total ?? 0) > 1, text: t.setup.people, href: "/settings/users" },
      ]
    : [];
  const nextStep = setupSteps.find((s) => !s.done);

  const late = day?.items.filter((v) => v.late).length ?? 0;
  const flagged = review?.items.filter((v) => v.verification === "flagged").length ?? 0;
  const oldest = review?.items[0];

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
  if (review?.counts.review) {
    tasks.push({
      key: "review",
      tone: "warning",
      title: t.review.title(review.counts.review),
      detail: [
        oldest ? t.review.oldest(f.shortDay(oldest.scheduledStart.day)) : "",
        flagged ? t.review.flagged(flagged) : t.review.noneFlagged,
      ]
        .filter(Boolean)
        .join(" "),
      href: "/approvals",
      action: t.review.action,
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
      href: "/clients?attention=unauthorized",
      action: t.seeClients,
    });
  }
  if (may.renewals && clients?.attention.ending) {
    tasks.push({
      key: "ending",
      tone: "warning",
      title: t.ending.title(clients.attention.ending),
      detail: t.ending.text(clients.attention.ending),
      href: "/clients?attention=ending&sort=ending",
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
  // DASH-02: new referrals on the 24-hour clock (REF-04).
  const onClock = (referrals?.items ?? []).filter((r) => r.status === "new" && r.minutesLeft !== null).sort((a, b) => a.minutesLeft! - b.minutesLeft!);
  const pastDue = onClock.filter((r) => r.minutesLeft! < 0).length;
  const dueSoon = onClock.filter((r) => r.minutesLeft! >= 0 && r.minutesLeft! < 24 * 60).length;
  if (pastDue) {
    tasks.push({
      key: "referrals-overdue",
      tone: "error",
      title: t.referralsOverdue.title(pastDue),
      detail: t.referralsOverdue.text,
      href: "/referrals",
      action: t.answer,
    });
  }
  if (dueSoon) {
    tasks.push({
      key: "referrals-due",
      tone: "warning",
      title: t.referralsDue.title(dueSoon),
      detail: t.referralsDue.text,
      href: "/referrals",
      action: t.answer,
    });
  }
  // DASH-02: a new referral shows from the moment it arrives, not only in its last day.
  const later = onClock.filter((r) => r.minutesLeft! >= 24 * 60);
  if (later.length && !dueSoon) {
    tasks.push({
      key: "referrals-new",
      tone: "info",
      title: t.referralsNew.title(later.length),
      detail: t.referralsNew.text(dueText(later[0]!.respondBy, day?.today ?? onCall?.today.day ?? "", lang)),
      href: "/referrals",
      action: t.answer,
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
      href: `/billing?month=${lastMonth.month}`,
      action: t.openBilling,
    });
  }
  // DASH-03: notes not signed a day after check-out.
  const overdue = notes?.items ?? [];
  if (overdue.length) {
    const first = overdue[0]!;
    tasks.push({
      key: "notes",
      tone: "warning",
      title: t.notes.title(overdue.length),
      detail: t.notes.text(notes!.hours, first.staff.name, f.shortDay(first.checkedOut.day)),
      href: overdue.length === 1 ? `/visits/${first.visitId}` : "#notes-overdue",
      action: overdue.length === 1 ? t.openVisit : t.seeNotes,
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
      href: one ? `/clients/${one.id}/plans` : "/clients?attention=intake&bcba=me",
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

  // A late check-in is happening now, so it leads; then what blocks billing or work; then the rest.
  const rank = (t: Task) => (t.key === "late" ? 0 : t.tone === "error" || t.key === "setup" ? 1 : t.tone === "warning" || t.tone === "sign" ? 2 : 3);
  tasks.sort((a, b) => rank(a) - rank(b));

  const counts = day?.counts;
  const summary = [
    !counts ? "" : counts.all ? t.visitsToday(counts.all, counts.done, late) : t.noVisits,
    tasks.length ? t.needYou(tasks.length) : t.nothing,
  ].filter(Boolean).join(" ");

  const ending = clients?.items.slice(0, SHORT_LIST) ?? [];
  const waiting = review?.items.slice(0, SHORT_LIST) ?? [];
  const today = day?.today ?? onCall?.today.day ?? null;
  const branding = await getBranding();
  const readerDay = today0;
  const seeAll = SEE_ALL_LINK;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={today ? f.label(f.longDay(today)) : t.title}
        description={summary}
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

      {/* The side panels sit two across on a tablet, beside the work from 1024 px of page, and two across beside it again on a wide screen, so no line runs too long. */}
      <div className="@container">
      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_24rem] @[96rem]:grid-cols-[minmax(0,1fr)_49.5rem]">
        <div className="flex min-w-0 flex-col gap-6 @container">
          <Card>
            <CardBody className="gap-1">
              <Heading level={2} size={5}>
                {t.needsYou}
              </Heading>
              {tasks.length ? (
                <List>
                  {tasks.map((t) => {
                    const Icon = t.tone === "error" ? CircleX : t.tone === "warning" ? AlertTriangle : t.tone === "sign" ? PenLine : PhoneCall;
                    return (
                      <ListRow key={t.key} className="flex-wrap items-start gap-x-3 gap-y-1 px-0 py-3">
                        <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${t.tone === "error" ? "text-error" : t.tone === "warning" ? "text-warning" : "text-primary"}`} />
                        <ListColGrow className="flex min-w-0 basis-0 flex-col gap-0.5">
                          <span className="font-semibold">{t.title}</span>
                          <span className="text-secondary">{t.detail}</span>
                        </ListColGrow>
                        {/* Beside the words from 640 px; under them, lined up with the words, on a phone. */}
                        <Link href={t.href} className="link link-primary ml-8 inline-flex min-h-11 basis-full items-center font-semibold sm:ml-0 sm:min-h-0 sm:basis-auto sm:self-center">
                          {t.action}
                        </Link>
                      </ListRow>
                    );
                  })}
                </List>
              ) : (
                <EmptyState
                  icon={<CircleCheck aria-hidden />}
                  title={t.nothingNow}
                  description={t.nothingNowText}
                />
              )}
            </CardBody>
          </Card>

          {news.cards.length > 0 && (
            <Card>
              <CardBody className="gap-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Heading level={2} size={5}>
                    {t.office}
                  </Heading>
                  <Link href="/library" className={seeAll}>
                    {news.more ? t.moreInLibrary(news.more) : t.library}
                  </Link>
                </div>
                <List>
                  {news.cards.map((c) => {
                    const Icon = c.kind === "announcement" ? Megaphone : BookOpen;
                    return (
                      <ListRow key={c.id} className="items-start gap-3 px-0 py-3">
                        <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                        <ListColGrow className="flex min-w-0 flex-col gap-1">
                          <span className="flex items-center gap-1.5">
                            {c.pinned && <Pin aria-label={t.pinned} className="size-4 shrink-0 text-primary" />}
                            <Link href={`/library/${c.id}`} className="link link-hover font-semibold">
                              {c.title}
                            </Link>
                          </span>
                          <span className="line-clamp-2 text-secondary">{c.summary}</span>
                          {c.requireConfirm ? (
                            <StateLabel text={t.confirmRead} tone="warning" />
                          ) : c.updated ? (
                            <StateLabel text={t.updated} tone="waiting" />
                          ) : null}
                        </ListColGrow>
                      </ListRow>
                    );
                  })}
                </List>
              </CardBody>
            </Card>
          )}

          {!day ? null : day.items.length ? (
            // "Print schedule" prints only this, under the agency's logo (WEB-08) and a line naming the agency and the day.
            <div data-print className="print:w-full">
            <VisitsTable
              visits={day.items}
              header={
                <CardBody className="flex-row flex-wrap items-baseline justify-between gap-2 pb-2">
                  {branding && (
                    <span className="hidden w-full pb-2 print:block">
                      <AgencyLockup branding={branding} size="sm" />
                    </span>
                  )}
                  <Heading level={2} size={5}>
                    <span className="print:hidden">{t.visits}</span>
                    <span className="hidden print:inline">{t.printedSchedule(f.longDay(day.today), branding?.displayName ?? "")}</span>
                  </Heading>
                  <Link href="/visits" className={`${seeAll} print:hidden`}>
                    {t.openVisits}
                  </Link>
                </CardBody>
              }
            />
            </div>
          ) : (
            <Card>
              <CardBody className="gap-1">
                <Heading level={2} size={5}>
                  {t.visits}
                </Heading>
                <EmptyState
                  icon={<CalendarDays aria-hidden />}
                  title={t.noVisitsTitle}
                  description={t.noVisitsText}
                />
              </CardBody>
            </Card>
          )}
        </div>

        <div className="grid min-w-0 grid-cols-1 items-start gap-6 @3xl:grid-cols-2 @5xl:grid-cols-1 @[96rem]:grid-cols-2">
          {/* CRISIS-05: an agency with no crisis line has no one to be on call. */}
          {onCall && (await getBranding())?.crisisLineNumber && <OnCallNow week={onCall} />}

          {team && <TeamHours report={team} />}

          {notes && <NotesOverdue items={notes.items} hours={notes.hours} />}

          {referrals && <ReferralsOnClock items={onClock} total={onClock.length} />}

          {review && (
          <Card>
            <CardBody className="gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Heading level={2} size={5}>
                  {t.waitingLongest}
                </Heading>
                {review.counts.review > SHORT_LIST && (
                  <Link href="/approvals" className={seeAll}>
                    {t.seeAll(review.counts.review)}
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
                          {f.label(f.shortDay(v.scheduledStart.day))} · {v.staff.name}
                        </span>
                      </ListColGrow>
                      <StateLabel {...visitState(v, lang)} />
                    </ListRow>
                  ))}
                </List>
              ) : (
                <EmptyState icon={<CircleCheck aria-hidden />} title={t.noneWait} description={t.noneWaitText} />
              )}
            </CardBody>
          </Card>
          )}

          {clients && (
          <Card>
            <CardBody className="gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Heading level={2} size={5}>
                  {t.authEnding}
                </Heading>
                {clients.attention.ending > SHORT_LIST && (
                  <Link href="/clients?attention=ending&sort=ending" className={seeAll}>
                    {t.seeAll(clients.attention.ending)}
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
                            {a.serviceName} · {t.ends(f.dateShort(a.endDate))}
                            {left >= 0 && t.left(left)}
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
                  title={t.noneEnd}
                  description={t.noneEndText}
                />
              )}
            </CardBody>
          </Card>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}

/** CRISIS-01: who answers the crisis line now, who is next, and the next time nobody does. */
async function OnCallNow({ week }: { week: OnCallWeek }) {
  const { lang, t: words } = await getWords();
  const t = words.visits.today;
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
            {t.onCall}
          </Heading>
          <Link href="/crisis" className={SEE_ALL_LINK}>
            {t.roster}
          </Link>
        </div>
        {week.now ? (
          <p className="flex items-start gap-2">
            <PhoneCall aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
            <span>
              <span className="font-semibold">{week.now.staff.name}</span>{t.until(soon(week.now.end, today, lang))}
            </span>
          </p>
        ) : (
          <p className="flex items-start gap-2">
            <CircleX aria-hidden className="mt-0.5 size-4 shrink-0 text-error" />
            <span className="font-semibold">{t.nobodyOnCall}</span>
          </p>
        )}
        {(next || (gap && !gapNow)) && (
          <ul className="flex flex-col gap-1 text-sm text-secondary">
            {next && (
              <li>
                {t.next(next.staff.name, soon(next.start, today, lang), soon(next.end, today, lang))}
              </li>
            )}
            {gap && !gapNow && (
              <li className="flex items-start gap-1.5">
                <AlertTriangle aria-hidden className="mt-0.5 size-3.5 shrink-0 text-warning" />
                {t.gap(soon(gap.start, today, lang), soon(gap.end, today, lang))}
              </li>
            )}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
