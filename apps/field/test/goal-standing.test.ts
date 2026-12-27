// D-161: how a goal is going, from its last values.
import { describe, expect, it } from "vitest";
import { GOAL_STANDING_VISITS, goalStanding } from "@tendline/contracts";

const at = (values: number[]) => values.map((value, i) => ({ visitId: `v${i}`, day: `2026-12-${String(i + 1).padStart(2, "0")}`, value, of: 10, noteId: `n${i}` }));
const goal = { status: "active", target: 80, direction: "at_least" } as const;

describe("GOAL-04 D-161 how a goal is going", () => {
  it("GOAL-04 a met goal is met, whatever its values", () => {
    expect(goalStanding({ ...goal, status: "met", points: at([10]) })).toBe("met");
  });
  it("GOAL-04 a goal with nothing to compare is new", () => {
    expect(goalStanding({ ...goal, points: [] })).toBe("new");
  });
  it("GOAL-04 the target reads both ways", () => {
    expect(goalStanding({ ...goal, points: at([50, 85]) })).toBe("on_track");
    expect(goalStanding({ ...goal, target: 2, direction: "at_most", points: at([5, 1]) })).toBe("on_track");
  });
  it("GOAL-04 a score going the wrong way over the last visits is behind", () => {
    expect(goalStanding({ ...goal, points: at([60, 50, 40]) })).toBe("behind");
    expect(goalStanding({ ...goal, target: 2, direction: "at_most", points: at([4, 5, 6]) })).toBe("behind");
  });
  it("GOAL-04 only the last visits count", () => {
    const old = [70, ...Array.from({ length: GOAL_STANDING_VISITS }, (_, i) => 20 + i)];
    expect(goalStanding({ ...goal, points: at(old) })).toBe("on_track");
  });
});
