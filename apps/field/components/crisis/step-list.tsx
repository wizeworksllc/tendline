"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Card, CardBody } from "@wizeworks/silicaui-react";
import type { PlanStep } from "@tendline/contracts";
import { unquote } from "@tendline/ui/crisis-frame";
import { Check, ChevronDown, CircleCheck } from "@tendline/ui/icons";
import { CardHead } from "@/components/card-head";
import { useWords } from "@/components/lang";
import { StepNumber } from "@/components/step-number";
import { stepAfter } from "@/lib/crisis-call";
import { useTriedAt } from "./call-band";
import type { CallProps } from "./picks";

const ROW = "row-link-host relative flex items-start gap-3 rounded-field px-2 py-3";
const TITLE = "row-link cursor-pointer text-left font-semibold lg:text-lg";

/**
 * CRISIS-03: the signed plan's steps, one open at a time with what to do and the
 * words to say. "Tried it" keeps when, and opens the next one. Any step opens
 * with a tap; a tried one opens again as not tried.
 */
export function StepList({ call, set, steps, planId }: CallProps & { steps: PlanStep[]; planId: string }) {
  const { t } = useWords();
  const w = t.crisis;
  const triedAt = useTriedAt();
  const titles = steps.map((s) => s.title);
  const [picked, setPicked] = useState<number | null>(null);
  const open = picked !== null && !(titles[picked]! in call.tried) ? picked : stepAfter(titles, call.tried, -1);

  const tryIt = (i: number) => {
    const tried = { ...call.tried, [titles[i]!]: Date.now() };
    set({ tried });
    setPicked(stepAfter(titles, tried, i));
  };
  const undo = (i: number) => {
    set({ tried: Object.fromEntries(Object.entries(call.tried).filter(([title]) => title !== titles[i])) });
    setPicked(i);
  };

  return (
    <Card>
      <CardBody className="gap-2">
        <CardHead title={w.stepsTitle}>
          <span className="shrink-0 text-sm text-secondary tabular-nums">{w.triedCount(titles.filter((x) => x in call.tried).length, steps.length)}</span>
        </CardHead>
        <ol aria-label={w.stepsTitle} className="-mx-2 flex flex-col">
          {steps.map((s, i) => {
            const say = s.say && w.say(unquote(s.say));
            const at = call.tried[s.title];
            if (at !== undefined) {
              return (
                <li key={s.title} data-step="tried" className={ROW}>
                  <CircleCheck aria-hidden className="size-7 shrink-0 p-0.5 text-success" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <button type="button" aria-label={w.undoStep(s.title)} onClick={() => undo(i)} className={TITLE}>{s.title}</button>
                    <span className="text-sm text-secondary">{triedAt(at)}</span>
                  </span>
                </li>
              );
            }
            if (i === open) {
              return (
                <li key={s.title} data-step="current" aria-current="step" className="my-1">
                  <Card className="flex flex-col gap-3.5 border-primary bg-primary/10 px-2 py-4 md:px-4">
                    <div className="flex items-start gap-3">
                      <StepNumber n={i + 1} quiet strong />
                      <div className="flex min-w-0 flex-col gap-1.5">
                        <span className="text-lg leading-snug font-semibold">{s.title}</span>
                        {s.do && <span>{s.do}</span>}
                        {say && <span className="text-lg leading-snug font-medium">{say}</span>}
                      </div>
                    </div>
                    <Button color="primary" size="lg" onClick={() => tryIt(i)} className="w-full text-base md:ml-10 md:w-auto md:self-start md:px-8">
                      <Check aria-hidden />
                      {w.triedIt}
                    </Button>
                  </Card>
                </li>
              );
            }
            return (
              <li key={s.title} data-step="todo" className={ROW}>
                <StepNumber n={i + 1} quiet />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <button type="button" aria-label={w.openStep(i + 1, s.title)} onClick={() => setPicked(i)} className={TITLE}>{s.title}</button>
                  {/* A wide screen has room for every step's words; a phone opens one at a time. */}
                  {s.do && <span className="text-secondary max-lg:hidden">{s.do}</span>}
                  {say && <span className="font-medium max-lg:hidden">{say}</span>}
                </span>
                <ChevronDown aria-hidden className="mt-1.5 size-4 shrink-0 text-secondary lg:hidden" />
              </li>
            );
          })}
        </ol>
        <Link href={`/plans/${planId}?from=${encodeURIComponent(`/crisis/new?client=${call.clientId}`)}`} className="link link-hover inline-flex min-h-11 items-center self-start text-sm font-semibold text-primary">
          {w.fullPlan}
        </Link>
      </CardBody>
    </Card>
  );
}
