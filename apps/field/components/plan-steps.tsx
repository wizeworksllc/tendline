import { Badge, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { PlanStep } from "@tendline/contracts";
import { getWords } from "@/lib/lang";

/** The numbered steps of a client's final plan: what to do and what to say, to follow during a visit or a crisis call. */
export async function PlanSteps({ plan }: { plan: { version: number; title: string; steps: PlanStep[] } }) {
  const { t } = await getWords();
  return (
    <Card>
      <CardBody className="gap-1 pb-2">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={6}>
            {plan.title}
          </Heading>
          <Badge variant="ghost">{t.visit.plan.version(plan.version)}</Badge>
        </div>
        <List className="-mx-1">
          {plan.steps.map((s, i) => (
            <ListRow key={i} className="items-start gap-3 px-1 py-2.5">
              <Badge color="primary" variant="soft" className="size-7 shrink-0 justify-center rounded-full p-0 font-semibold">
                {i + 1}
              </Badge>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-semibold">{s.title}</span>
                {s.do && <span className="text-sm text-base-content/70">{s.do}</span>}
                {s.say && <span className="text-sm text-base-content/70">{t.visit.plan.say(s.say.replace(/^["“]+|["”]+$/g, ""))}</span>}
              </span>
            </ListRow>
          ))}
        </List>
      </CardBody>
    </Card>
  );
}
