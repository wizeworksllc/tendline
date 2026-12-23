import { roleCan, type MyDay } from "@tendline/contracts";
import { getIncidents } from "@/app/incidents/data";
import { person, personGoals } from "@/app/individuals/data";
import { CallsCard } from "@/components/call-rows";
import { HoursCard } from "@/components/individual/hours-card";
import { GoalsCard, IncidentsCard, NextVisitCard, NoCrisisPlanAlert, SentBackAlert, WhereCard } from "@/components/individual/overview-cards";
import { RecordColumns } from "@/components/record-parts";
import { LastVisitCard } from "@/components/visit/side-cards";
import { allCalls, quickCalls } from "@/lib/individual";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { signedIn } from "@/lib/session";
import { dayStops } from "@/lib/today";

/**
 * VISIT-23, D-131: the Overview: the next visit, a note to fix, how the goals
 * are doing, the last note and the incidents; beside them from 64rem (after
 * them below it) who to call, the hours left and where they are.
 */
export default async function OverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [k, me, words] = await Promise.all([person(id), signedIn(), getWords()]);
  const next = k.next?.visit;
  const drives = next?.status === "scheduled" && next.scheduledStart.day === k.today;
  const [goals, incidents, day] = await Promise.all([
    roleCan(me.roles, "goals", "read") ? personGoals(id) : null,
    getIncidents(id),
    drives ? read<MyDay>("/me/day") : null,
  ]);
  const { t } = words;
  const base = `/individuals/${id}`;
  const noPlan = !k.crisisPlanId && roleCan(me.roles, "plans", "read");
  return (
    <RecordColumns
      main={
        <>
          <NextVisitCard k={k} stop={day ? dayStops(day).find((s) => s.id === next!.id) : undefined} words={words} />
          <SentBackAlert k={k} words={words} />
          {noPlan && <NoCrisisPlanAlert words={words} />}
          {goals && <GoalsCard id={id} goals={goals} words={words} />}
          <LastVisitCard note={k.lastNote} clientId={id} from={base} words={words} />
          <IncidentsCard id={id} list={incidents} words={words} />
        </>
      }
      side={
        <>
          <CallsCard title={t.visit.calls.title} rows={quickCalls(k, words)} all={`${base}/profile`} total={allCalls(k, words).length} words={words} />
          <HoursCard units={k.units} words={words} />
          <WhereCard k={k} words={words} />
        </>
      }
    />
  );
}
