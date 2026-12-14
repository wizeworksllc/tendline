import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";
import { clockLinks, clockState, left } from "../lib/referrals";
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

  it("DASH-02 D-62 Referrals on the clock has one link per list", () => {
    // Every referral on the clock is late: "See all" opens the late list, no second line.
    expect(clockLinks(4, 4)).toEqual({ all: "/referrals?due=late", late: null });
    // Some are late: "See all" opens the queue, one short line opens the late ones.
    expect(clockLinks(4, 1)).toEqual({ all: "/referrals", late: "/referrals?due=late" });
    expect(clockLinks(4, 0)).toEqual({ all: "/referrals", late: null });
    expect(clockLinks(0, 0)).toEqual({ all: null, late: null });
  });

  it("DASH-01 DASH-03 D-62 every panel's link says how many it opens, in both languages", () => {
    const en = staffWords("en").visits.today;
    const es = staffWords("es").visits.today;
    expect(en.seeAll(3)).toBe("See all 3");
    expect(en.seeAll(1)).toBe("Open");
    expect(es.seeAll(3)).toBe("Ver todo (3)");
    expect(es.seeAll(1)).toBe("Abrir");
    expect(en.seeLate(2)).toBe("2 late");
    expect(es.seeLate(1)).toBe("1 vencido");
    expect(es.seeLate(2)).toBe("2 vencidos");
  });
});
