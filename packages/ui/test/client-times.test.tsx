import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ClientAvailabilityWindow } from "@tendline/contracts";
import { ClientTimes } from "../src/components/week-hours/client-times";
import { clientWeekLines } from "../src/components/week-hours/week-lines";

const range = (from: string, to: string) => `${from}-${to}`;
const week: ClientAvailabilityWindow[] = [
  { kind: "avoid", weekday: 3, starts: "16:00", ends: "17:00" },
  { kind: "suits", weekday: 3, starts: "14:00", ends: "18:00" },
  { kind: "suits", weekday: 1, starts: "13:00", ends: "15:00" },
  { kind: "suits", weekday: 1, starts: "09:00", ends: "11:00" },
];

describe("SCHED-04 an individual's times on a booking form", () => {
  it("reads one line a day in week order, the times that suit before the times to avoid", () => {
    expect(clientWeekLines(week, range, { suits: "Suits", avoid: "Avoid" })).toEqual([
      { weekday: 1, times: "Suits: 09:00-11:00, 13:00-15:00", parts: ["Suits: 09:00-11:00, 13:00-15:00"] },
      { weekday: 3, times: "Suits: 14:00-18:00 · Avoid: 16:00-17:00", parts: ["Suits: 14:00-18:00", "Avoid: 16:00-17:00"] },
    ]);
  });

  it("shows the days quietly, and names the agency's clock only when the reader is on another", () => {
    const here = renderToStaticMarkup(<ClientTimes lang="en" name="Dana" windows={week} zone={null} range={range} />);
    expect(here).toContain('role="status"');
    expect(here).toContain("Good times for Dana:</strong> Mon, 09:00-11:00, 13:00-15:00; Wed, 14:00-18:00");
    expect(here).toContain("Times to avoid for Dana:</strong> Wed, 16:00-17:00");
    expect(here).not.toContain("agency&#x27;s clock");
    const away = renderToStaticMarkup(<ClientTimes lang="en" name="Dana" windows={week} zone="America/Los_Angeles" range={range} />);
    expect(away).toContain("agency&#x27;s clock");
  });

  it("shows nothing when no times are set", () => {
    expect(renderToStaticMarkup(<ClientTimes lang="en" name="Dana" windows={[]} zone={null} range={range} />)).toBe("");
  });
});
