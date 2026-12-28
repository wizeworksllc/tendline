import { describe, expect, it } from "vitest";
import { visitSteps } from "../src/visit-steps.ts";

const at = { day: "2026-12-22", time: "10:31" };
// slop-ok: only the parts of a visit that the steps read
const visit = (status: string, more: object = {}) => ({ status, late: false, checkOut: at, checkInMethod: "code", ...more }) as unknown as Parameters<typeof visitSteps>[0];
const line = (v: Parameters<typeof visitSteps>[0], billing = true) => visitSteps(v, { billing }).map((s) => `${s.step}:${s.state}`);

describe("VISIT-35: the steps of a visit", () => {
  it("runs from booked to billed, with the next step after the last one done", () => {
    expect(line(visit("submitted"))).toEqual(["booked:done", "checked_in:done", "checked_out:done", "submitted:done", "approved:next", "billed:later"]);
    expect(line(visit("billed")).every((s) => s.endsWith(":done"))).toBe(true);
    expect(visitSteps(visit("submitted"), { billing: true }).find((s) => s.here)?.step).toBe("submitted");
  });
  it("ends at approved for the consultant, also for a billed visit", () => {
    expect(line(visit("billed"), false)).toEqual(["booked:done", "checked_in:done", "checked_out:done", "submitted:done", "approved:done"]);
  });
  it("starts at the typed times when nobody checked in", () => {
    expect(line(visit("in_progress", { checkInMethod: "typed" }))).toEqual(["typed:done", "submitted:next", "approved:later", "billed:later"]);
  });
  it("marks the step someone has to act on: a late check-in and a log sent back", () => {
    const amber = (v: Parameters<typeof visitSteps>[0]) => visitSteps(v, { billing: false }).filter((s) => s.attention).map((s) => s.step);
    expect(amber(visit("scheduled", { late: true, checkOut: null }))).toEqual(["checked_in"]);
    expect(amber(visit("sent_back"))).toEqual(["submitted"]);
  });
  it("has no line for a visit that did not happen", () => {
    expect(line(visit("missed", { checkOut: null }))).toEqual([]);
    expect(line(visit("cancelled", { checkOut: null }))).toEqual([]);
  });
});
