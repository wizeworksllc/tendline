import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { FileText } from "@tendline/ui/icons";
import { person, personPlans } from "@/app/individuals/data";
import { CallsCard } from "@/components/call-rows";
import { CardHead } from "@/components/card-head";
import { NoCrisisPlanAlert } from "@/components/individual/overview-cards";
import { RecordGrid } from "@/components/individual/record-grid";
import { PlanSteps } from "@/components/plan-steps";
import { crisisCalls } from "@/lib/individual";
import { getWords } from "@/lib/lang";

/** VISIT-15, VISIT-23: the steps of every plan in use, the crisis plan first, and what is being written. */
export default async function PlansPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [k, plans, words] = await Promise.all([person(id), personPlans(id), getWords()]);
  const w = words.t.clients.plans;
  return (
    <RecordGrid
      side={
        <>
          <CallsCard title={w.inCrisis} rows={crisisCalls(k, words)} words={words} />
          {plans.coming.length > 0 && (
            <Card>
              <CardBody className="gap-2">
                <CardHead title={w.coming} />
                {plans.coming.map((p) => {
                  const what = p.stage === "signing" ? w.signing(p.title, p.version) : p.by ? w.writing(p.by.split(" ")[0]!, p.title, p.version) : w.beingWritten(p.title, p.version);
                  return <p key={p.id} className="text-sm text-secondary">{p.inUse ? `${what} ${w.useUntil(p.inUse)}` : what}</p>;
                })}
              </CardBody>
            </Card>
          )}
        </>
      }
    >
      {!k.crisisPlanId && <NoCrisisPlanAlert words={words} />}
      {plans.items.map((p) => (
        <PlanSteps key={p.id} plan={p} fullHref={`/plans/${p.id}?from=/individuals/${id}/plans`} />
      ))}
      {plans.items.length === 0 && (
        <Card>
          <CardBody>
            <EmptyState icon={<FileText aria-hidden />} title={w.none} description={w.noneText} />
          </CardBody>
        </Card>
      )}
    </RecordGrid>
  );
}
