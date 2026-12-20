import { describe, expect, it } from "vitest";
import type { MyVisitContext, VisitGoal } from "@tendline/contracts";
import { fieldFormat, fieldWords } from "@tendline/i18n";
import { addCount, addTrial, behaviorLast, behaviorValueText, countBehavior, goalLast, goalTarget, goalValueText, howLine } from "@/lib/visit-record";

const words = { t: fieldWords("en"), f: fieldFormat("en") };
const goal = (method: VisitGoal["goal"]["method"], target: number, direction: "at_least" | "at_most" = "at_least"): VisitGoal =>
  ({ goal: { id: "g1", name: "Asks for a break", measure: "Signs or says break", method, target, direction }, data: { goalId: "g1", count: 0, seconds: 0, correct: 0, incorrect: 0 }, taken: false });
const last: MyVisitContext["lastTime"] = { goals: [{ goalId: "g1", value: 60 }], behaviors: [{ behavior: "Leaves the room", count: 4, seconds: 65 }] };

describe("VISIT-21 what is recorded in a visit, in words", () => {
  it("VISIT-21 says the target and the value of last time", () => {
    const trials = goal("trials", 80);
    expect(howLine(goalTarget(trials.goal, words), goalLast(trials, last, words), words)).toBe("Target 80% correct. Last time 60%.");
    expect(howLine(goalTarget(goal("count", 4, "at_most").goal, words), null, words)).toBe("At most 4 times.");
    expect(behaviorLast("Leaves the room", last, words)).toBe("4 times, 1 min 05 s");
    expect(behaviorLast("Another", last, words)).toBeNull();
  });

  it("GOAL-02 tells nothing recorded from a recorded zero", () => {
    expect(goalValueText(goal("count", 4), words)).toBeNull();
    expect(goalValueText(addCount(goal("count", 4), -1), words)).toBe("0 times");
    expect(goalValueText(addTrial(addTrial(goal("trials", 80), "correct", 1), "incorrect", 1), words)).toBe("1 of 2 correct");
  });

  it("VISIT-08 never counts below zero", () => {
    expect(behaviorValueText(countBehavior({ behavior: "x", count: 0, seconds: 0 }, -1), words)).toBe("0 times");
    expect(behaviorValueText(countBehavior({ behavior: "x", count: 0, seconds: 0 }, 1), words)).toBe("1 time");
  });
});
