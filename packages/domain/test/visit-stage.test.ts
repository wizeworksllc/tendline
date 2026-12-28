// VISIT-01 (D-168): where a visit stands is one answer for every screen.
import { describe, expect, it } from "vitest";
import { visitStage } from "../src/index.ts";

const out = { day: "2026-12-22", time: "10:30" };

describe("VISIT-01 where a visit stands", () => {
  it("VISIT-01 follows the visit from booked to billed", () => {
    expect(visitStage({ status: "scheduled", late: false, checkOut: null })).toBe("booked");
    expect(visitStage({ status: "in_progress", late: false, checkOut: null })).toBe("now");
    expect(visitStage({ status: "in_progress", late: false, checkOut: out })).toBe("log");
    expect(visitStage({ status: "submitted", late: false, checkOut: out })).toBe("review");
    expect(visitStage({ status: "approved", late: false, checkOut: out })).toBe("approved");
    expect(visitStage({ status: "billed", late: false, checkOut: out })).toBe("billed");
    expect(visitStage({ status: "locked", late: false, checkOut: out })).toBe("billed");
  });

  it("VISIT-01 says when it went another way", () => {
    expect(visitStage({ status: "scheduled", late: true, checkOut: null })).toBe("late");
    for (const s of ["missed", "cancelled", "sent_back"] as const) expect(visitStage({ status: s, late: false, checkOut: null })).toBe(s);
  });
});
