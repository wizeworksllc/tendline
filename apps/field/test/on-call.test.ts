import { describe, expect, it } from "vitest";
import type { OnCallShift, OnCallWeek } from "@tendline/contracts";
import { myShifts, nextMonday, rosterRows } from "@/lib/on-call";

const shift = (id: string, staffId: string, start: string, end: string, extra: Partial<OnCallShift> = {}): OnCallShift => ({
  id,
  staff: { id: staffId, name: staffId === "me" ? "Kayla Whitfield" : "Lena Ochoa" },
  start: { day: start.slice(0, 10), time: start.slice(11) },
  end: { day: end.slice(0, 10), time: end.slice(11) },
  past: false,
  active: true,
  leavesOn: null,
  ...extra,
});

const week = (monday: string, shifts: OnCallShift[], gaps: OnCallWeek["gaps"] = []): OnCallWeek => ({
  week: monday,
  shifts,
  gaps,
  now: null,
  today: { day: "2026-12-14", time: "10:00" },
});

describe("the crisis line roster in the consultant app (CRISIS-01)", () => {
  it("CRISIS-01 next Monday is a week on, across a month", () => {
    expect(nextMonday("2026-12-14")).toBe("2026-12-21");
    expect(nextMonday("2026-12-28")).toBe("2027-01-04");
  });

  it("CRISIS-01 my shifts are mine, not ended, still covering, soonest first, across two weeks", () => {
    const thisWeek = week("2026-12-14", [
      shift("a", "me", "2026-12-13T08:00", "2026-12-14T08:00", { past: true }),
      shift("b", "lena", "2026-12-14T08:00", "2026-12-15T08:00"),
      shift("c", "me", "2026-12-17T08:00", "2026-12-18T08:00"),
      shift("d", "me", "2026-12-16T08:00", "2026-12-17T08:00", { active: false }),
    ]);
    const next = week("2026-12-21", [shift("e", "me", "2026-12-21T08:00", "2026-12-22T08:00"), shift("c", "me", "2026-12-17T08:00", "2026-12-18T08:00")]);
    expect(myShifts([next, thisWeek], "me").map((s) => s.id)).toEqual(["c", "e"]);
    expect(myShifts([thisWeek], "nobody")).toEqual([]);
  });

  it("CRISIS-01 the roster drops ended shifts and puts the times with nobody on call in order", () => {
    const rows = rosterRows(
      week(
        "2026-12-14",
        [shift("a", "me", "2026-12-14T00:00", "2026-12-14T08:00", { past: true }), shift("b", "lena", "2026-12-14T08:00", "2026-12-15T08:00"), shift("c", "me", "2026-12-16T08:00", "2026-12-17T08:00")],
        [{ start: { day: "2026-12-15", time: "08:00" }, end: { day: "2026-12-16", time: "08:00" } }],
      ),
    );
    expect(rows.map((r) => (r.kind === "shift" ? r.shift.id : `gap ${r.start.day}`))).toEqual(["b", "gap 2026-12-15", "c"]);
  });
});
