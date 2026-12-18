// GOAL-06 (D-87): a family reads the chart in plain words, and each dotted line for a change is named.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { PortalGoal } from "@tendline/contracts";
import { FamilyGoalChart } from "@/app/goals/goal-chart";

const goal: PortalGoal = {
  id: "g1",
  clientId: "c1",
  name: "Asks for a break",
  measure: "Signs or says break",
  method: "count",
  target: 4,
  direction: "at_least",
  status: "active",
  from: "2026-10-03",
  metOn: null,
  points: [
    { day: "2026-10-06", value: 1, of: null },
    { day: "2026-12-08", value: 5, of: null },
  ],
  changes: [
    { on: "2026-10-03", kind: "added" },
    { on: "2026-11-03", kind: "target" },
  ],
};
const render = (lang: "en" | "es") => renderToStaticMarkup(<FamilyGoalChart goal={goal} lang={lang} today="2026-12-18" />);

describe("a family's goal chart", () => {
  it("GOAL-06 the count says what it counts, and the new target is named with its day", () => {
    expect(render("en")).toContain("times in this visit");
    expect(render("en")).toContain("November 3: New target");
    expect(render("es")).toContain("veces en esta visita");
  });

  it("GOAL-06 the day the goal was added is the chart's start, not a change", () => {
    expect(render("en")).not.toContain("Added");
  });
});
