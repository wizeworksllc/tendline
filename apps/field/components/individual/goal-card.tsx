"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { MyClientGoal } from "@tendline/contracts";
import { GoalChart } from "@tendline/ui/goal-chart";
import { useWords } from "@/components/lang";
import { goalHow } from "@/lib/individual";
import { goalAmount } from "@/lib/visit-record";

/**
 * GOAL-04: one goal's values over time. The large value is the point picked on
 * the line, the last one to start with. `named={false}` on the goal's own page,
 * where its header already says the name and how it is measured.
 */
export function GoalCard({ goal: g, href, named = true }: { goal: MyClientGoal; href?: string; named?: boolean }) {
  const { t, f, terms } = useWords();
  const w = t.clients.goals;
  const [picked, setPicked] = useState(g.points.length - 1);
  const point = g.points[picked];
  return (
    <Card className="@container">
      <CardBody className="gap-3">
        <div className="flex flex-col gap-1 @md:flex-row @md:items-start @md:justify-between @md:gap-page">
          {named && (
            <div className="flex min-w-0 flex-col gap-0.5">
              <Heading level={2} size={6}>{g.name}</Heading>
              <span className="text-sm text-secondary">{goalHow(g, { t, f })}</span>
            </div>
          )}
          {point && (
            <p className="flex shrink-0 items-baseline gap-2" aria-live="polite">
              <span className="text-xl font-semibold tabular-nums">{goalAmount(g.method, point.value, { t, f })}</span>
              <span className="text-sm text-secondary">{picked === g.points.length - 1 ? w.last : w.on(f.monthDay(point.day))}</span>
            </p>
          )}
        </div>
        {g.points.length ? (
          <GoalChart
            name={g.name}
            points={g.points}
            changes={g.changes.filter((c) => c.kind !== "added")}
            target={g.target}
            direction={g.direction}
            method={g.method}
            from={g.points[0]!.day}
            to={g.points.at(-1)!.day}
            words={w.chart}
            terms={terms}
            date={f.monthDay}
            dateShort={f.monthDay}
            ends={w.chart.target}
            amount={(v) => goalAmount(g.method, v, { t, f })}
            onPick={(_, i) => setPicked(i)}
          />
        ) : (
          <p className="text-sm text-secondary">{w.noValues}</p>
        )}
        {href && g.points.length > 0 && (
          <Link href={href} className="link link-hover inline-flex min-h-7 items-center self-start text-sm font-semibold text-primary max-lg:min-h-11">
            {w.every}
          </Link>
        )}
      </CardBody>
    </Card>
  );
}
