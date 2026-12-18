"use client";

import type { PortalGoal } from "@tendline/contracts";
import { portalWords, terms, type Lang } from "@tendline/i18n";
import { GoalChart } from "@tendline/ui/goal-chart";
import { longDay, shortDate } from "@/lib/format";

/** GOAL-06: the staff app's goal chart (`@tendline/ui/goal-chart`) in the portal's plain words. The value only: no visit to open. */
export function FamilyGoalChart({ goal: g, lang, today }: { goal: PortalGoal; lang: Lang; today: string }) {
  return (
    <GoalChart
      name={g.name}
      points={g.points}
      changes={g.changes}
      target={g.target}
      direction={g.direction}
      method={g.method}
      from={g.from}
      to={today}
      words={portalWords(lang).goalChart}
      terms={terms(lang)}
      date={(d) => longDay(d, lang, today)}
      dateShort={(d) => shortDate(d, lang, today)}
    />
  );
}
