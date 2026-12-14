import { describe, expect, it } from "vitest";
import { clockState, left } from "../lib/referrals";
import { credentialLine } from "../lib/staff";
import { visitState } from "../lib/visits";
import { unitsOf } from "../lib/format";

describe("Today's words (DASH-01, DASH-02)", () => {
  it("DASH-02 REF-04 says days past 48 hours, hours under it", () => {
    expect(left(120 * 60, "en")).toBe("5 days");
    expect(left(120 * 60, "es")).toBe("5 días");
    expect(left(48 * 60, "en")).toBe("2 days");
    expect(left(47 * 60, "en")).toBe("47 h");
    const r = { status: "new", minutesLeft: -75 * 60, receivedAt: { day: "2026-12-01", time: "09:00" }, respondBy: { day: "2026-12-02", time: "09:00" }, respondedAt: null, answeredInMinutes: null, answeredLateMinutes: null } as const;
    expect(clockState(r, "en").text).toBe("Overdue by 3 days");
  });

  it("DASH-01 VISIT-04 D-62 a flagged visit's badge is short", () => {
    const v = { status: "submitted", verification: "flagged", flags: [{ code: "MANUAL_CHECKIN" }], late: false } as const;
    expect(visitState(v as never, "en").text).toBe("Manual check-in");
    expect(visitState({ ...v, flags: [{ code: "UNITS_EXCEEDED" }] } as never, "en").text).toBe("Over units");
  });

  it("STAFF-02 D-62 a credential's badge holds its state; the name reads beside it", () => {
    const line = credentialLine({ state: "expiring", days: 15, typeName: "Safety-Care", problems: 2 } as never, "en");
    expect(line).toEqual({ text: "Expires in 15 days", tone: "warning", name: "Safety-Care", more: 1 });
  });

  it("DASH-01 AUTH-03 says units used where no heading does", () => {
    expect(unitsOf(32, 160, "15min", "en", true)).toBe("32 of 160 units used");
    expect(unitsOf(32, 160, "15min", "es", true)).toBe("32 de 160 unidades usadas");
    expect(unitsOf(32, 160, "15min", "en")).toBe("32 of 160 units");
  });
});
