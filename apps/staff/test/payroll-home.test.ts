import { describe, expect, it } from "vitest";
import type { PayPeriodSummary } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { checkItems } from "../app/billing/payroll/checklist";
import { periodState } from "../lib/payroll";

// Made-up numbers only. Today is December 18, 2026; December 2 to 15 has ended.
const TODAY = "2026-12-18";
const period: PayPeriodSummary = {
  id: "p1", startsOn: "2026-12-02", endsOn: "2026-12-15", status: "open", exportedOn: null, exportedBy: null,
  staff: 13, visits: 74, sessions: 6, hours: 134.28, miles: 873.8, mileageCents: 61166, unratedMiles: 0, expensesCents: 0,
};
const clear = { ...period, waiting: 0, openSessions: 0, waitingTime: 0, waitingTimeOff: 0, late: 0 };
const en = staffWords("en");

describe("Before you export (PAY-01, D-108)", () => {
  it("PAY-01 shows only done checks, with no links, when nothing waits", () => {
    const items = checkItems(clear, en);
    expect(items.map((x) => x.key)).toEqual(["visits", "time", "rates"]);
    expect(items.every((x) => x.done && !x.link)).toBe(true);
  });

  it("PAY-01 TIME-04 PTO-05 says what waits, each with the page where it is decided", () => {
    const items = checkItems({ ...clear, waiting: 11, openSessions: 1, waitingTime: 4, waitingTimeOff: 2, unratedMiles: 12.5, late: 5 }, en);
    expect(items.map((x) => [x.key, x.done, x.link?.href])).toEqual([
      ["visits", false, "/visits/list?view=review&month=all"],
      ["sessions", false, undefined],
      ["time", false, "/time?tab=approve"],
      ["time-off", false, "/time-off?view=requests"],
      ["rates", false, "/settings/mileage"],
      ["late", true, undefined],
    ]);
    expect(items[0]!.title).toBe("11 visits are not approved yet");
    expect(items[1]!.title).toBe("1 facility session never ended");
  });

  it("PAY-01 a period that has ended is Waiting while a check waits, else Ready; one under way is Open", () => {
    expect(periodState(period, TODAY, "en", 2)).toEqual({ text: "Waiting", tone: "warning" });
    expect(periodState(period, TODAY, "en")).toEqual({ text: "Ready", tone: "ok" });
    expect(periodState({ ...period, endsOn: "2026-12-29" }, TODAY, "en").text).toBe("Open");
  });
});
