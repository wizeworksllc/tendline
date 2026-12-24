import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert, AlertContent, AlertDescription, Button } from "@wizeworks/silicaui-react";
import type { MyDay, IndividualNotePage } from "@tendline/contracts";
import { CircleCheck, MapPin, Pencil, QrCode } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { PAGE } from "@/components/app-bar";
import { PlanSteps } from "@/components/plan-steps";
import { StateLabel } from "@/components/state-label";
import { RunningFacts, ThisVisitCard } from "@/components/visit/facts";
import { Recorder } from "@/components/visit/recorder";
import { FOOTER_CALL, FOOTER_MAIN } from "@/components/visit/footer";
import { RunningVisit } from "@/components/visit/running-visit";
import { CallCard, CrisisPlanButton, LastVisitCard, ReadyCard, WorkCard } from "@/components/visit/side-cards";
import { TimeCard, TimeStrip } from "@/components/visit/time-card";
import { CrisisLine, VisitBar } from "@/components/visit/visit-bar";
import { api, getAiAvailable, getBranding } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { progress } from "@/lib/note";
import { dayStops } from "@/lib/today";
import { myVisit } from "@/lib/visit";
import { readerToday } from "@/lib/zone";
import { AddLogLink } from "@/components/service-logs/add-log-link";
import { serviceLogsHref } from "@/lib/service-logs";
import { NoteForm } from "./note/note-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.visit.title };
}

/**
 * VISIT-21: one visit, before check-in and while it runs. After check-out the
 * same visit goes on at /note, with the note to sign.
 */
export default async function VisitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; changed?: string }> }) {
  const [{ id }, { tab, changed }] = await Promise.all([params, searchParams]);
  const mine = await myVisit(id);
  const v = mine.visit;
  const running = v.status === "in_progress" && !v.checkOut;
  if (v.status !== "scheduled" && !running) redirect(serviceLogsHref("all", { open: id }));
  const [branding, words, today] = await Promise.all([getBranding(), getWords(), readerToday()]);
  const { t } = words;
  const crisisLine = branding!.crisisLineNumber;
  const client = clientName(v.client);
  const plan = mine.plan && <PlanSteps plan={mine.plan} fullHref={`/plans/${mine.plan.id}?from=/visits/${id}`} />;

  if (running) {
    const [note, ai] = await Promise.all([notePage(id), getAiAvailable()]);
    const open = note?.template && !note.lock ? note : null;
    const minutes = mine.minutesSoFar ?? 0;
    return (
      <>
        <VisitBar mine={mine} state={<StateLabel text={t.home.checkedIn} tone="ok" />} crisisLine={crisisLine} words={words} />
        <RunningVisit
          visitId={id}
          client={client}
          first={tab}
          flagged={v.flags.length > 0}
          noteProgress={open && progress(open.template!.fields, open.note?.answers ?? {}, open)}
          strip={<TimeStrip minutes={minutes} booked={v.scheduledMinutes} end={v.scheduledEnd.time} />}
          time={
            <TimeCard minutes={minutes} booked={v.scheduledMinutes}>
              <RunningFacts mine={mine} words={words} />
            </TimeCard>
          }
          record={mine.goals.length + mine.behaviors.length > 0 && <Recorder visitId={id} client={client} goals={mine.goals} behaviors={mine.behaviors} last={mine.lastTime} />}
          note={open && <NoteForm initial={open} today={today} ai={ai} />}
          plan={
            (plan || mine.crisisPlanId) && (
              <>
                <CrisisPlanButton mine={mine} words={words} />
                {plan}
              </>
            )
          }
          details={
            <>
              <ThisVisitCard mine={mine} words={words} />
              <LastVisitCard note={mine.lastNote} clientId={v.client.id} from={`/visits/${id}`} words={words} />
              <CallCard mine={mine} words={words} />
            </>
          }
          crisisLine={<CrisisLine number={crisisLine} label={t.home.crisisLine} className={FOOTER_CALL} />}
        />
      </>
    );
  }

  // Today's day says when to leave. A visit on another day has no drive yet.
  const dayRes = v.scheduledStart.day === today ? await api("/me/day") : null;
  const stop = dayRes?.ok ? dayStops((await dayRes.json()) as MyDay).find((s) => s.id === id) : undefined;
  return (
    <>
      <VisitBar mine={mine} crisisLine={crisisLine} words={words} />
      {/* A phone reads one column, with the last visit before the goals. From 768 px the last visit and who to call are a side column. */}
      <main className={`${PAGE} flex flex-col gap-page pb-40 md:grid md:grid-cols-[minmax(0,1fr)_18rem] md:items-start lg:grid-cols-[minmax(0,1fr)_20rem] lg:pb-12`}>
        <div className="contents md:flex md:min-w-0 md:flex-col md:gap-page">
          {changed === "1" && (
            <Alert color="success" variant="soft" role="status" className="max-md:order-1">
              <CircleCheck aria-hidden />
              <AlertContent>
                <AlertDescription>{t.change.saved}</AlertDescription>
              </AlertContent>
            </Alert>
          )}
          <ReadyCard
            mine={mine}
            stop={stop}
            today={today}
            words={words}
            className="max-md:order-1"
            change={
              // SCHED-06: the person moves or cancels their own visit before it starts.
              <>
                {/* VISIT-30: its time passed and nobody checked in. */}
                {(mine.minutesFromStart ?? 0) >= v.scheduledMinutes && <AddLogLink start={{ visit: id }} label={t.serviceLogs.add} primary={false} />}
                <Link href={`/visits/${id}/change`} className="btn max-sm:min-h-11">
                  <Pencil aria-hidden />
                  {t.change.open}
                </Link>
              </>
            }
          />
          <CrisisPlanButton mine={mine} words={words} className="order-2" />
          <WorkCard mine={mine} words={words} className="max-md:order-4" />
          {plan && <div className="max-md:order-5">{plan}</div>}
        </div>
        <div className="contents md:flex md:min-w-0 md:flex-col md:gap-page">
          <LastVisitCard note={mine.lastNote} clientId={v.client.id} from={`/visits/${id}`} words={words} className="max-md:order-3" />
          <CallCard mine={mine} words={words} className="max-md:order-6" />
        </div>
      </main>
      <ActionFooter>
        <p className="text-sm text-secondary max-md:text-center">{v.facility ? t.visit.noCardThere : t.visit.scanWhenThere(v.client.firstName)}</p>
        <div className="flex flex-wrap gap-2">
          <CrisisLine number={crisisLine} label={t.home.crisisLine} className={FOOTER_CALL} />
          <Button render={<Link href={`/visits/${id}/check-in`} />} color="primary" size="lg" className={FOOTER_MAIN}>
            {v.facility ? <MapPin aria-hidden /> : <QrCode aria-hidden />}
            {t.home.checkIn}
          </Button>
        </div>
      </ActionFooter>
    </>
  );
}

/** The individual note for a running visit, or null when the visit has none to write. */
async function notePage(id: string): Promise<IndividualNotePage | null> {
  const res = await api(`/visits/${id}/note`);
  return res.ok ? ((await res.json()) as IndividualNotePage) : null;
}
