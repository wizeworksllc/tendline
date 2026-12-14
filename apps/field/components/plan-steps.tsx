import Link from "next/link";
import { Badge, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { PlanStep } from "@tendline/contracts";
import { ChevronRight } from "@tendline/ui/icons";
import { getWords } from "@/lib/lang";

/**
 * One step's number: the same pale circle on the client, visit and full plan screens.
 * quiet: the list around it is an <ol> that already reads the number aloud.
 */
export function StepNumber({ n, quiet }: { n: number; quiet?: boolean }) {
  return (
    <Badge color="primary" variant="soft" aria-hidden={quiet || undefined} className="size-7 shrink-0 justify-center rounded-full p-0 font-semibold">
      {n}
    </Badge>
  );
}

/**
 * The numbered steps of a client's final plan: what to do and what to say, to follow during a visit or a crisis call.
 * fullHref: the whole plan (VISIT-15), when the screen can open it.
 */
export async function PlanSteps({ plan, fullHref }: { plan: { version: number; title: string; steps: PlanStep[] }; fullHref?: string }) {
  const { t } = await getWords();
  return (
    <Card>
      <CardBody className="gap-1 pb-2">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={6}>
            {plan.title}
          </Heading>
          <Badge color="neutral" variant="soft" className="shrink-0 whitespace-nowrap">{t.visit.plan.version(plan.version)}</Badge>
        </div>
        <List className="-mx-1">
          {plan.steps.map((s, i) => (
            <ListRow key={i} className="items-start gap-3 px-1 py-2.5">
              <StepNumber n={i + 1} />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-semibold">{s.title}</span>
                {s.do && <span className="text-sm text-secondary">{s.do}</span>}
                {s.say && <span className="text-sm text-secondary">{t.visit.plan.say(s.say.replace(/^["“]+|["”]+$/g, ""))}</span>}
              </span>
            </ListRow>
          ))}
        </List>
        {fullHref && (
          <Link href={fullHref} className="-mx-1 flex min-h-11 items-center justify-between gap-2 border-t border-base-300 px-1 pt-1 font-semibold text-primary">
            {t.visit.plan.full}
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        )}
      </CardBody>
    </Card>
  );
}
