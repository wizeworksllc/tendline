import { describe, expect, it } from "vitest";
import { atTarget, goalValue, targetReached } from "../src/index.ts";

const data = (d: Partial<{ count: number; seconds: number; correct: number; incorrect: number }>) => ({ count: 0, seconds: 0, correct: 0, incorrect: 0, ...d });

describe("GOAL-03 a visit's value for a goal", () => {
  it("GOAL-03 a count is the times it happened", () => {
    expect(goalValue("count", data({ count: 7 }), 90)).toEqual({ value: 7, of: null });
    expect(goalValue("count", data({}), 90)).toEqual({ value: 0, of: null });
  });

  it("GOAL-03 a rate is times per hour of the visit, to one decimal, and nothing for a visit with no minutes", () => {
    expect(goalValue("rate", data({ count: 5 }), 90)).toEqual({ value: 3.3, of: 90 });
    expect(goalValue("rate", data({ count: 4 }), 60)).toEqual({ value: 4, of: 60 });
    expect(goalValue("rate", data({ count: 4 }), 0)).toBeNull();
    expect(goalValue("rate", data({ count: 4 }), null)).toBeNull();
  });

  it("GOAL-03 a duration is minutes in all, to one decimal", () => {
    expect(goalValue("duration", data({ seconds: 135 }), 60)).toEqual({ value: 2.3, of: null });
  });

  it("GOAL-03 trials are percent correct, and nothing with no trials", () => {
    expect(goalValue("trials", data({ correct: 8, incorrect: 2 }), 60)).toEqual({ value: 80, of: 10 });
    expect(goalValue("trials", data({ correct: 2, incorrect: 1 }), 60)).toEqual({ value: 66.7, of: 3 });
    expect(goalValue("trials", data({}), 60)).toBeNull();
  });

  it("GOAL-01 a goal is met after its number of visits in a row at the target", () => {
    expect(atTarget(80, 80, "at_least")).toBe(true);
    expect(atTarget(3, 2, "at_most")).toBe(false);
    expect(targetReached([50, 80, 85, 90], 80, "at_least", 3)).toBe(true);
    expect(targetReached([80, 85, 70], 80, "at_least", 3)).toBe(false);
    expect(targetReached([1, 0], 1, "at_most", 3)).toBe(false);
    expect(targetReached([4, 1, 0, 1], 1, "at_most", 3)).toBe(true);
  });
});
