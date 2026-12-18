"use client";

import Link from "next/link";
import type { GoalChange, GoalDirection, GoalMethod, GoalPoint } from "@tendline/contracts";
import { GoalChart as Chart } from "@tendline/ui/goal-chart";
import { useWords } from "@/components/lang";

/** GOAL-04: the shared goal chart (`@tendline/ui/goal-chart`) in the staff app's words, with a link to each visit under it. */
export function GoalChart(props: {
  name: string;
  points: GoalPoint[];
  changes: GoalChange[];
  target: number;
  direction: GoalDirection;
  method: GoalMethod;
  from: string;
  to: string;
}) {
  const { t, terms, f } = useWords();
  const w = t.clinical.goals;
  return (
    <Chart
      {...props}
      words={{ ...w, targetLine: w.targetKey }}
      terms={terms}
      date={f.date}
      dateShort={f.dateShort}
      readout={(p) =>
        p.visitId && (
          <Link href={`/visits/${p.visitId}`} className="link">
            {w.openVisit}
          </Link>
        )
      }
    />
  );
}
