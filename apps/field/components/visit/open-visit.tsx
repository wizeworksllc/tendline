import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertContent, AlertDescription, AlertTitle, Button, Collapse, CollapseContent, CollapseTitle, EmptyState, Heading } from "@wizeworks/silicaui-react";
import { VISIT_OPEN_STATUSES, type IndividualNotePage, type MyDay, type MyVisit } from "@tendline/contracts";
import { logAnswers, visitSteps } from "@tendline/domain";
import { logFieldLabel, logPlaceText, visitCostsTitle, visitFormWords, visitPlaceText } from "@tendline/i18n";
import { CrisisCallButton } from "@tendline/ui/crisis-call";
import { CalendarRange, CircleAlert, Clock, Download, MapPin, Pencil, QrCode, ShieldAlert, UserRound } from "@tendline/ui/icons";
import { LogTemplateSection } from "@tendline/ui/log-template";
import { PageNote } from "@tendline/ui/page-note";
import { SidePanelAnswers, SidePanelBody, SidePanelFoot, SidePanelRows, SidePanelSection } from "@tendline/ui/side-panel";
import { VisitDay } from "@tendline/ui/visit-day";
import { VisitSteps } from "@tendline/ui/visit-steps";
import { NoteCard } from "@/components/note/note-card";
import { PlanSteps } from "@/components/plan-steps";
import { LogCosts } from "@/components/service-logs/log-costs";
import { MessageButton } from "@/components/service-logs/message-button";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/next-card";
import { ViewPanel } from "@/components/view-panel";
import { api, getServiceLogLocation } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { answerWords } from "@/lib/note";
import { read } from "@/lib/read";
import { dayStops } from "@/lib/today";
import { canEditVisit, editVisitHref, lookHref, myStage, stageTone, visitHref, visitsHref } from "@/lib/visits";
import { readerToday } from "@/lib/zone";
import { Checks, UnitsFact } from "./facts";
import { LogForm } from "./log-form";
import { RecordedCard } from "./recorded-card";
import { CallCard, LastVisitCard, ReadyCard, WorkCard } from "./side-cards";
import { crisisPlanHref, visitLine } from "./visit-bar";

/** The person's own visit; null when it is not theirs to open. */
async function readVisit(id: string): Promise<MyVisit | null> {
  const res = await api(`/me/visits/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /me/visits/:id failed with ${res.status}`);
  return (await res.json()) as MyVisit;
}

/**
 * D-169, VISIT-21, VISIT-35: one visit from booked to approved, in its side panel, from the lists, from Today, right
 * after check-out, or from any page that names it. The steps say where it stands. Before check-in it is when to leave,
 * the work, the plan and who to call; while it runs it is a working screen (`/run`); after check-out the visit is
 * on top and its service log under it (D-170), to write, then to read. The clinical note is a record of its own, so here it is a link.
 */
export async function OpenVisit({ id, tab }: { id: string; tab?: string | undefined }) {
  const [mine, words, today] = await Promise.all([readVisit(id), getWords(), readerToday()]);
  const { t, f, terms } = words;
  if (!mine) {
    return (
      <ViewPanel path={visitHref(id)} back={visitsHref("all")} title={t.serviceLogs.notFound}>
        <SidePanelBody>
          <EmptyState icon={<CalendarRange aria-hidden />} title={t.serviceLogs.notFound} description={t.serviceLogs.notFoundText} />
        </SidePanelBody>
      </ViewPanel>
    );
  }
  const v = mine.visit;
  const stage = myStage(v);
  if (stage === "now") redirect(`/visits/${id}/run${tab ? `?${new URLSearchParams({ tab })}` : ""}`);
  const ahead = v.status === "scheduled";
  const over = v.checkIn !== null;
  const range = f.clockRange((v.checkIn ?? v.scheduledStart).time, (v.checkOut ?? v.scheduledEnd).time);
  const day = f.label(f.shortDay((v.checkIn ?? v.scheduledStart).day));
  return (
    <ViewPanel
      key={id}
      path={visitHref(id)}
      back={ahead ? lookHref("week", { day: v.scheduledStart.day, today }) : visitsHref("all")}
      title={clientName(v.client)}
      badge={<StateLabel text={terms.visitStage[stage]} tone={stageTone(stage)} />}
      sub={ahead ? `${day}, ${range} · ${visitLine(mine, words)}` : `${day}, ${range}`}
    >
      {ahead ? <Ahead mine={mine} today={today} words={words} /> : over ? <After mine={mine} today={today} words={words} /> : <NotHeld mine={mine} words={words} />}
    </ViewPanel>
  );
}

const Steps = ({ mine, words }: { mine: MyVisit; words: Words }) => <VisitSteps steps={visitSteps(mine.visit, { billing: false })} terms={words.terms} />;

/** Where the service log will be, on a visit that has none. */
function NoLog({ title, text }: { title: string; text: string }) {
  return (
    // slop-ok: a box inside the panel, where a Card is a section with a line above it
    <div className="flex flex-col gap-0.5 rounded-box border border-dashed border-base-300 px-4 py-3">
      <span className="font-semibold">{title}</span>
      <span className="text-secondary">{text}</span>
    </div>
  );
}

/** VISIT-38 (D-180): the other visits of its day at one location, to go on to the next. */
function Day({ v, lang }: { v: MyVisit["visit"]; lang: Words["lang"] }) {
  if (!v.group || v.group.visits.length < 2) return null;
  return (
    <SidePanelSection title={visitFormWords(lang).dayTitle(v.group.facility.name)}>
      <VisitDay lang={lang} group={v.group} current={v.id} href={visitHref} linkAs={Link} />
    </SidePanelSection>
  );
}

/** Before check-in, on time or late, or after its time passed with nobody checked in (VISIT-30). */
async function Ahead({ mine, today, words }: { mine: MyVisit; today: string; words: Words }) {
  const { t, f, lang } = words;
  const w = t.serviceLogs;
  const v = mine.visit;
  const answers = logAnswers(v.serviceLogDetails);
  const wrote = v.serviceLogForm.fields.some((x) => answerWords(answers[x.key], t.note));
  const from = visitHref(v.id);
  const since = mine.minutesFromStart ?? 0;
  const passed = since >= v.scheduledMinutes;
  // Today's day says when to leave. A visit on another day has no drive yet.
  const res = v.scheduledStart.day === today ? await api("/me/day") : null;
  const stop = res?.ok ? dayStops((await res.json()) as MyDay).find((s) => s.id === v.id) : undefined;
  const change = (
    // SCHED-06: the person edits or cancels their own visit before it starts.
    <Link href={editVisitHref(v.id)} scroll={false} className="btn max-sm:min-h-11">
      <Pencil aria-hidden />
      {visitFormWords(lang).edit}
    </Link>
  );
  return (
    <>
      <SidePanelBody>
        <Steps mine={mine} words={words} />
        {(passed || v.late) && (
          <PageNote color="warning" icon={<Clock aria-hidden />}>
            <AlertContent>
              <AlertTitle>{passed ? w.passed : w.startedAgo(f.duration(since))}</AlertTitle>
              <AlertDescription>{passed ? w.passedText : w.lateText}</AlertDescription>
            </AlertContent>
          </PageNote>
        )}
        <div className="flex flex-wrap gap-2 max-sm:*:min-h-11">
          <Link href={`/individuals/${v.client.id}`} className="btn">
            <UserRound aria-hidden />
            {t.home.openRecord}
          </Link>
          {mine.crisisPlanId && (
            <Link href={crisisPlanHref(mine)} className="btn">
              <ShieldAlert aria-hidden />
              {t.home.crisisPlan}
            </Link>
          )}
          {v.late && !passed && change}
          {/* On a phone the panel covers the top bar and its button. */}
          <CrisisCallButton place="panel" />
        </div>
        <ReadyCard mine={mine} stop={stop} today={today} words={words} className="" />
        <Day v={v} lang={lang} />
        {wrote && <Heading level={3} size={6}>{w.title}</Heading>}
        {wrote ? (
          <LogTemplateSection kind={v.service.kind} version={v.serviceLogForm.version} newest={v.serviceLogForm.newest} lang={lang}>
            <SidePanelAnswers empty={t.submit.nothingWritten} rows={v.serviceLogForm.fields.map((x) => ({ label: logFieldLabel(x, lang), text: answerWords(answers[x.key], t.note) }))} />
          </LogTemplateSection>
        ) : (
          <NoLog title={w.title} text={w.later} />
        )}
        <LastVisitCard note={mine.lastNote} clientId={v.client.id} from={from} words={words} />
        <WorkCard mine={mine} words={words} className="" />
        {mine.plan && <PlanSteps plan={mine.plan} fullHref={`/plans/${mine.plan.id}?from=${from}`} />}
        <CallCard mine={mine} words={words} />
        <p className="text-sm text-secondary">{v.facility ? t.visit.noCardThere : t.visit.scanWhenThere(v.client.firstName)}</p>
      </SidePanelBody>
      <SidePanelFoot start={passed || v.late ? <Link href={`${editVisitHref(v.id)}?missed=1`} scroll={false} className="btn max-sm:min-h-11">{w.notHappened}</Link> : change}>
        {passed && change}
        <Button render={<Link href={`${from}/check-in`} />} color="primary" className="max-sm:min-h-11">
          {v.facility ? <MapPin aria-hidden /> : <QrCode aria-hidden />}
          {t.home.checkIn}
        </Button>
      </SidePanelFoot>
    </>
  );
}

/** Missed or cancelled: why, and that there is nothing to bill. */
function NotHeld({ mine: { visit: v }, words: { t, terms, lang } }: { mine: MyVisit; words: Words }) {
  const w = t.serviceLogs;
  const why = v.missed ? [terms.missedReason[v.missed.reason], v.missed.note] : [v.cancelReason];
  return (
    <SidePanelBody>
      <SidePanelRows
        rows={[
          { label: t.book.service, value: v.service.name },
          { label: t.book.place, value: visitPlaceText(v, lang) },
          ...why.filter(Boolean).map((value, i) => ({ label: i === 0 ? w.why : w.missedNote, value })),
        ]}
      />
      <NoLog title={w.none} text={w.noneMissed} />
    </SidePanelBody>
  );
}

/** After check-out, or with typed times: the service log to write, to fix or to read, then the rest of the visit. */
async function After({ mine, today, words }: { mine: MyVisit; today: string; words: Words }) {
  const { t, f, lang } = words;
  const w = t.serviceLogs;
  const v = mine.visit;
  const open = (VISIT_OPEN_STATUSES as readonly string[]).includes(v.status);
  const [page, place] = await Promise.all([read<IndividualNotePage>(`/visits/${v.id}/note`), open ? getServiceLogLocation(v.id) : null]);
  const asked = v.status === "sent_back" ? page.sentBack : null;
  const approval = v.history.findLast((h) => h.decision === "approved" || h.decision === "auto_approved");
  const approved = myStage(v) === "approved";
  const when = (x: { day: string; time: string }) => f.dayTime(x, today);
  const answers = logAnswers(v.serviceLogDetails);

  const costs = (
    // D-164: open to change after the log is submitted too, until they are paid.
    <SidePanelSection title={visitCostsTitle(v, lang)}>
      <LogCosts visit={v} />
    </SidePanelSection>
  );
  const visit = <VisitFold mine={mine} today={today} words={words} />;
  const rest = (
    <>
      <NoteCard page={page} today={today} words={words} />
      {/* D-140: what was recorded goes with the note. Only a visit with no note to write keeps it here. */}
      {!page.template && <RecordedCard visitId={v.id} client={clientName(v.client)} goals={mine.goals} behaviors={mine.behaviors} last={mine.lastTime} open={open} />}
    </>
  );

  if (open) {
    return (
      <LogForm
        visit={v}
        location={v.serviceLogLocation ?? place?.location ?? null}
        facilities={place?.facilities ?? []}
        before={
          <>
            <Steps mine={mine} words={words} />
            {asked && (
              <PageNote color="warning" icon={<CircleAlert aria-hidden />}>
                <AlertContent>
                  <AlertTitle>{`${asked.by ? t.submit.sentBackBy(asked.by.name) : t.submit.sentBackOffice}, ${f.shortDay(asked.at.day)}`}</AlertTitle>
                  <AlertDescription>
                    {asked.comment && <span className="block whitespace-pre-line font-semibold">“{asked.comment}”</span>}
                    {t.submit.sentBackText}
                  </AlertDescription>
                  {asked.by && <div className="pt-2"><MessageButton staffId={asked.by.id} /></div>}
                </AlertContent>
              </PageNote>
            )}
            {/* The flag already says the visit goes past the units. */}
            {mine.unitsLeft <= 0 && !v.flags.some((x) => x.code === "UNITS_EXCEEDED") && <UnitsFact mine={mine} words={words} />}
            {visit}
          </>
        }
        after={
          <>
            <Day v={v} lang={lang} />
            {costs}
            {rest}
          </>
        }
      />
    );
  }
  return (
    <>
      <SidePanelBody>
        <Steps mine={mine} words={words} />
        {visit}
        <Heading level={3} size={6}>{w.title}</Heading>
        <LogTemplateSection kind={v.service.kind} version={v.serviceLogForm.version} newest={v.serviceLogForm.newest} lang={lang}>
          <SidePanelAnswers empty={t.submit.nothingWritten} rows={v.serviceLogForm.fields.map((x) => ({ label: logFieldLabel(x, lang), text: answerWords(answers[x.key], t.note) }))} />
          <SidePanelRows
            rows={[
              ...(v.serviceLogLocation ? [{ label: t.submit.location, value: logPlaceText(v.serviceLogLocation, lang) }] : []),
              {
                label: w.status,
                value: !approved ? w.reviewsNext(mine.reviewer?.name ?? null) : v.approvedBy ? w.approvedBy(v.approvedBy.name, approval ? when(approval.at) : null) : w.approvedAuto(approval ? when(approval.at) : null),
              },
            ]}
          />
        </LogTemplateSection>
        {!approved && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 flex-1 basis-56 text-sm text-secondary">{w.locked(mine.reviewer?.name ?? null)}</p>
            {mine.reviewer && <MessageButton staffId={mine.reviewer.id} />}
          </div>
        )}
        <Day v={v} lang={lang} />
        {costs}
        {rest}
      </SidePanelBody>
      <SidePanelFoot
        start={
          // A file, not a page: a plain link with Silica's button class, so the browser downloads it.
          <a href={`/visits/${v.id}/service-log/pdf`} className="btn max-sm:min-h-11">
            <Download aria-hidden />
            {w.downloadPdf}
          </a>
        }
      />
    </>
  );
}

/** The times, the checks and the hours left, folded, over the log: "2 hours, checked". */
function VisitFold({ mine, today, words }: { mine: MyVisit; today: string; words: Words }) {
  const { t, f, terms, lang } = words;
  const w = t.serviceLogs;
  const v = mine.visit;
  const typed = v.checkInMethod === "typed";
  const length = v.units !== null ? f.units(v.units, v.service.unit) : f.duration(v.minutes ?? 0);
  return (
    // slop-ok: Silica's Collapse with a line around it; a Card in the panel is a section with a line above it
    <Collapse className="shrink-0 rounded-box border border-base-300">
      <CollapseTitle className="min-h-11 px-4 py-3">
        <span className="flex flex-auto flex-wrap items-baseline justify-between gap-x-3">
          <span className="font-semibold">{w.theVisit}</span>
          <span className="text-secondary">{v.flags.length ? w.toLookAt(length, v.flags.length) : typed ? `${length}, ${w.typedTimes.toLowerCase()}` : w.checked(length)}</span>
        </span>
      </CollapseTitle>
      <CollapseContent className="flex flex-col gap-3 px-4 pb-4">
        <SidePanelRows
          rows={[
            { label: t.book.service, value: v.service.name },
            { label: t.book.place, value: visitPlaceText(v, lang) },
            { label: w.bookedFor, value: `${f.label(f.shortDay(v.scheduledStart.day))}, ${f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}` },
            ...(v.checkIn ? [{ label: w.inAt, value: `${f.clock(v.checkIn.time)}${v.checkInMethod ? ` · ${terms.checkInMethod[v.checkInMethod]}` : ""}` }] : []),
            ...(v.checkOut ? [{ label: w.outAt, value: f.clock(v.checkOut.time) }] : []),
            { label: mine.unitsPeriod === "month" ? w.unitsLeftMonth : w.unitsLeft, value: f.units(mine.unitsLeft, v.service.unit) },
            ...(mine.submittedAt ? [{ label: w.submittedLabel, value: f.dayTime(mine.submittedAt, today) }] : []),
          ]}
        />
        {(v.flags.length > 0 || !typed) && <Checks mine={mine} words={words} />}
        {canEditVisit(v) && <Link href={editVisitHref(v.id)} scroll={false} className="btn self-start max-sm:min-h-11">{visitFormWords(lang).edit}</Link>}
      </CollapseContent>
    </Collapse>
  );
}
