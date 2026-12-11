import { describe, expect, it } from "vitest";
import { isDayOff, respondBy } from "../src/index.ts";

const none = new Set<string>();

describe("REF-04 referral response clock", () => {
  it("gives 24 hours on working days", () => {
    // Tuesday 7:41 AM to Wednesday 7:41 AM.
    expect(respondBy("2026-12-08T07:41", none)).toBe("2026-12-09T07:41");
  });

  it("skips the weekend", () => {
    // Friday 3 PM: 9 hours left on Friday, the other 15 on Monday.
    expect(respondBy("2026-12-11T15:00", none)).toBe("2026-12-14T15:00");
  });

  it("starts a weekend referral on Monday at midnight", () => {
    expect(respondBy("2026-12-12T10:30", none)).toBe("2026-12-15T00:00");
  });

  it("skips the agency's holidays", () => {
    // Thursday Dec 24, 2 PM, with Dec 25 off: Friday is skipped, then the weekend.
    expect(respondBy("2026-12-24T14:00", new Set(["2026-12-25"]))).toBe("2026-12-28T14:00");
  });

  it("knows a day off", () => {
    expect(isDayOff("2026-12-12", none)).toBe(true);
    expect(isDayOff("2026-12-10", none)).toBe(false);
    expect(isDayOff("2026-12-25", new Set(["2026-12-25"]))).toBe(true);
  });
});
