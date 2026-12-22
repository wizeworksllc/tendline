import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { AvailabilityWindow } from "@tendline/contracts";
import { FacilityOpen } from "../src/components/week-hours/facility-open";
import { dayRuns, weekLines } from "../src/components/week-hours/week-lines";

const range = (from: string, to: string) => `${from}-${to}`;
const weekdays: AvailabilityWindow[] = [1, 2, 3, 4, 5].map((weekday) => ({ weekday: weekday as AvailabilityWindow["weekday"], starts: "08:00", ends: "15:00" }));

describe("D-127 a facility's open hours on a booking form", () => {
  it("joins the days in a row that share their hours, and keeps a day apart when it differs", () => {
    expect(dayRuns(weekLines(weekdays, range))).toEqual([{ first: 1, last: 5, times: "08:00-15:00" }]);
    const shortFriday = [...weekdays.slice(0, 4), { weekday: 5, starts: "08:00", ends: "12:00" }, { weekday: 7, starts: "10:00", ends: "14:00" }] as AvailabilityWindow[];
    expect(dayRuns(weekLines(shortFriday, range))).toEqual([
      { first: 1, last: 4, times: "08:00-15:00" },
      { first: 5, last: 5, times: "08:00-12:00" },
      { first: 7, last: 7, times: "10:00-14:00" },
    ]);
  });

  it("reads Mon to Fri, says booking when closed asks first, and shows nothing with no hours", () => {
    const html = renderToStaticMarkup(<FacilityOpen lang="en" windows={weekdays} zone={null} range={range} />);
    expect(html).toContain("Mon to Fri: 08:00-15:00");
    expect(html).toContain("Booking when it is closed asks first.");
    expect(renderToStaticMarkup(<FacilityOpen lang="en" windows={[]} zone={null} range={range} />)).toBe("");
  });
});
