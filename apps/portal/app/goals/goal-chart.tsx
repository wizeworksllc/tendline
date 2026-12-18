"use client";

import type { PortalGoal } from "@tendline/contracts";
import { portalWords, terms, type Lang } from "@tendline/i18n";
import { GoalChart } from "@tendline/ui/goal-chart";
import { longDay, shortDate } from "@/lib/format";

/** GOAL-06: the staff app's goal chart (`@tendline/ui/goal-chart`) in the portal's plain words. The value only: no visit to open. */
export function FamilyGoalChart({ goal: g, lang, today }: { goal: PortalGoal; lang: Lang; today: string }) {
  const t = portalWords(lang);
  const k = terms(lang);
  // The day it was added is where the chart starts, not a change; the day it was met has its own line on the card.
  const changes = g.changes.filter((c) => c.kind !== "added" && c.on >= g.from);
  const named = changes.filter((c) => c.kind !== "met");
  return (
    <>
      <GoalChart
        name={g.name}
        points={g.points}
        changes={changes}
        target={g.target}
        direction={g.direction}
        method={g.method}
        from={g.from}
        to={today}
        words={t.goalChart}
        terms={k}
        date={(d) => longDay(d, lang, today)}
        dateShort={(d) => shortDate(d, lang, today)}
        readout={g.method === "count" ? (p) => <span className="text-secondary">{t.goalTimes(p.value)}</span> : undefined}
      />
      {named.length > 0 && (
        <ul className="text-sm text-secondary">
          {named.map((c, i) => (
            <li key={`${c.on}-${i}`}>{t.goalChanged(longDay(c.on, lang, today), k.goalChange[c.kind])}</li>
          ))}
        </ul>
      )}
    </>
  );
}
