import { describe, expect, it } from "vitest";
import { dayTimes, minutesFrom } from "../src/index.ts";

describe("VISIT-38 the times of a day of visits at one location", () => {
  it("VISIT-38 each visit starts when the one above it ends, breaks included", () => {
    const t = dayTimes("08:00", [{ minutes: 30 }, { minutes: 45 }, { minutes: 30 }, { minutes: 30 }]);
    expect(t.map((x) => `${x.start}-${x.end}`)).toEqual(["08:00-08:30", "08:30-09:15", "09:15-09:45", "09:45-10:15"]);
    expect(t.some((x) => x.clash || x.late)).toBe(false);
  });

  it("VISIT-38 a longer visit moves every visit after it later", () => {
    const before = dayTimes("08:00", [{ minutes: 30 }, { minutes: 30 }, { minutes: 30 }]);
    const after = dayTimes("08:00", [{ minutes: 30 }, { minutes: 45 }, { minutes: 30 }]);
    expect(before[2]!.start).toBe("09:00");
    expect(after[2]!.start).toBe("09:15");
  });

  it("VISIT-38 a visit that started keeps its times, and the visits after it follow from its end", () => {
    const t = dayTimes("08:00", [{ minutes: 30, fixed: { start: "08:05", end: "08:40" } }, { minutes: 30 }]);
    expect(t[0]).toEqual({ start: "08:05", end: "08:40", clash: false, late: false });
    expect(t[1]!.start).toBe("08:40");
  });

  it("VISIT-38 rows that run into a visit that started are a clash", () => {
    const t = dayTimes("08:00", [{ minutes: 60 }, { minutes: 30, fixed: { start: "08:30", end: "09:00" } }]);
    expect(t[1]!.clash).toBe(true);
  });

  it("VISIT-38 a day that runs past midnight is late", () => {
    const t = dayTimes("23:00", [{ minutes: 30 }, { minutes: 30 }]);
    expect(t[0]!.late).toBe(false);
    expect(t[1]!.late).toBe(true);
    expect(minutesFrom("08:00", "09:15")).toBe(75);
  });
});
