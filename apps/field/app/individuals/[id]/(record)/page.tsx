import { roleCan, type MyDay } from "@tendline/contracts";
import { getIncidents } from "@/app/incidents/data";
import { person, personGoals } from "@/app/individuals/data";
import { PAGE } from "@/components/app-bar";
import { CallsCard } from "@/components/call-rows";
import { HoursCard } from "@/components/individual/hours-card";
import { GoalsCard, IncidentsCard, NextVisitCard, NoCrisisPlanAlert, SentBackAlert, WhereCard } from "@/components/individual/overview-cards";
import { PersonActions } from "@/components/individual/person-bar";
import { LastVisitCard } from "@/components/visit/side-cards";
import { allCalls, quickCalls } from "@/lib/individual";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { signedIn } from "@/lib/session";
import { dayStops } from "@/lib/today";

/**
 * VISIT-23: the Overview: the next visit, a note to fix, how the goals are
 * doing, the last note, who to call, the hours left and where they are. A
 * phone reads one column, a tablet pairs the small cards, and from 1024 px
 * the calls, hours and map are a side column.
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
    <main className={`${PAGE} grid grid-cols-1 content-start gap-4 pb-28 md:grid-cols-2 md:gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:pb-12`}>
      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
        <NextVisitCard k={k} stop={day ? dayStops(day).find((s) => s.id === next!.id) : undefined} words={words} className="md:col-span-2" />
        <PersonActions k={k} words={words} className="md:col-span-2" />
        {(k.sentBack || noPlan) && (
          <div className="flex flex-col gap-4 md:col-span-2 md:gap-5">
            <SentBackAlert k={k} words={words} />
            {noPlan && <NoCrisisPlanAlert words={words} />}
          </div>
        )}
        {goals && <GoalsCard id={id} goals={goals} words={words} className="md:col-span-2" />}
        <LastVisitCard note={k.lastNote} clientId={id} from={base} words={words} />
        <IncidentsCard id={id} list={incidents} words={words} className="max-lg:order-4" />
      </div>
      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
        <CallsCard title={t.visit.calls.title} rows={quickCalls(k, words)} all={`${base}/profile`} total={allCalls(k, words).length} words={words} className="max-lg:order-1" />
        <HoursCard units={k.units} words={words} className="max-lg:order-2" />
        <WhereCard k={k} words={words} className="max-lg:order-3 md:max-lg:row-span-2" />
      </div>
    </main>
  );
}
