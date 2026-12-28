import { redirect } from "next/navigation";
import type { IndividualNotePage } from "@tendline/contracts";
import { visitSteps } from "@tendline/domain";
import { VisitSteps } from "@tendline/ui/visit-steps";
import { PlanSteps } from "@/components/plan-steps";
import { StateLabel } from "@/components/state-label";
import { RunningFacts, ThisVisitCard } from "@/components/visit/facts";
import { LogNow } from "@/components/visit/log-now";
import { Recorder } from "@/components/visit/recorder";
import { RunningVisit } from "@/components/visit/running-visit";
import { CallCard, CrisisPlanButton, LastVisitCard } from "@/components/visit/side-cards";
import { TimeCard, TimeStrip } from "@/components/visit/time-card";
import { VisitBar } from "@/components/visit/visit-bar";
import { api, getAiAvailable } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { progress } from "@/lib/note";
import { myVisit } from "@/lib/visit";
import { readerToday } from "@/lib/zone";
import { NoteForm } from "../note/note-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.visit.title };
}

/**
 * VISIT-21, D-152: the visit while it runs, a working screen of its own. Before check-in the visit is read in the side
 * panel (`/visits/[id]`); after check-out it goes on as its service log.
 */
export default async function RunningVisitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  const mine = await myVisit(id);
  const v = mine.visit;
  if (v.status !== "in_progress" || v.checkOut) redirect(`/visits/${id}`);
  const [words, today, note, ai] = await Promise.all([getWords(), readerToday(), notePage(id), getAiAvailable()]);
  const { t } = words;
  const client = clientName(v.client);
  const here = `/visits/${id}/run`;
  const plan = mine.plan && <PlanSteps plan={mine.plan} fullHref={`/plans/${mine.plan.id}?from=${here}`} />;
  const open = note?.template && !note.lock ? note : null;
  const minutes = mine.minutesSoFar ?? 0;
  return (
    <>
      <VisitBar mine={mine} state={<StateLabel text={t.home.checkedIn} tone="ok" />} words={words} />
      <RunningVisit
        visitId={id}
        client={client}
        first={tab}
        flagged={v.flags.length > 0}
        noteProgress={open && progress(open.template!.fields, open.note?.answers ?? {}, open)}
        steps={<VisitSteps steps={visitSteps(v, { billing: false })} terms={words.terms} />}
        strip={<TimeStrip minutes={minutes} booked={v.scheduledMinutes} end={v.scheduledEnd.time} />}
        time={
          <TimeCard minutes={minutes} booked={v.scheduledMinutes}>
            <RunningFacts mine={mine} words={words} />
          </TimeCard>
        }
        record={mine.goals.length + mine.behaviors.length > 0 && <Recorder visitId={id} client={client} goals={mine.goals} behaviors={mine.behaviors} last={mine.lastTime} />}
        log={<LogNow visit={v} client={client} />}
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
            <LastVisitCard note={mine.lastNote} clientId={v.client.id} from={here} words={words} />
            <CallCard mine={mine} words={words} />
          </>
        }
      />
    </>
  );
}

/** The clinical note for a running visit, or null when the visit has none to write. */
async function notePage(id: string): Promise<IndividualNotePage | null> {
  const res = await api(`/visits/${id}/note`);
  return res.ok ? ((await res.json()) as IndividualNotePage) : null;
}
