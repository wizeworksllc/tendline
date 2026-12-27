import { FileText } from "@tendline/ui/icons";
import { person, personPlans } from "@/app/individuals/data";
import { CallsCard } from "@/components/call-rows";
import { NoCrisisPlanAlert } from "@/components/individual/overview-cards";
import { PlansTable } from "@/components/individual/plans-table";
import { PlanSteps } from "@/components/plan-steps";
import { NoRows, type Asked } from "@/components/record-lists/record-lists";
import { RecordColumns } from "@/components/record-parts";
import { crisisCalls } from "@/lib/individual";
import { getWords } from "@/lib/lang";

/** VISIT-15, VISIT-23, D-161: the plans in use and the versions being written, then the steps of each one in use, the crisis plan first. */
export default async function PlansPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const [k, plans, words] = await Promise.all([person(id), personPlans(id), getWords()]);
  const w = words.t.clients.plans;
  return (
    <RecordColumns
      main={
        <>
          {!k.crisisPlanId && <NoCrisisPlanAlert words={words} />}
          {plans.items.length + plans.coming.length ? <PlansTable id={id} plans={plans} sort={asked.sort} words={words} /> : <NoRows icon={<FileText aria-hidden />} title={w.none} text={w.noneText} />}
          {plans.items.map((p) => (
            <PlanSteps key={p.id} plan={p} fullHref={`/plans/${p.id}?from=/individuals/${id}/plans`} />
          ))}
        </>
      }
      side={<CallsCard title={w.inCrisis} rows={crisisCalls(k, words)} words={words} />}
    />
  );
}
