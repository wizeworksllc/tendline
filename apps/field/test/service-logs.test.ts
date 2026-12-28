// Visits, one place for the visit and its service log (D-169, VISIT-19, VISIT-35).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { VisitSummary } from "@tendline/contracts";
import { viewOf } from "@/components/visits/calendar-data";
import { addVisitHref, lookHref, myStage, stageTone, uuidParam, visitHref, visitsHref } from "@/lib/visits";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const visit = (x: Partial<VisitSummary>) => ({ status: "scheduled", late: false, checkIn: null, checkOut: null, scheduledEnd: { day: "2026-12-28", time: "11:00" }, ...x }) as VisitSummary;

describe("Visits", () => {
  it("VISIT-19 D-169 keeps the status, the service and the page in the address, and starts on All", () => {
    expect(visitsHref("all")).toBe("/visits");
    expect(visitsHref("approved", { service: "crisis", page: 2 })).toBe("/visits?view=approved&service=crisis&page=2");
    expect(visitsHref("todo", { page: 1 })).toBe("/visits?view=todo");
  });

  it("VISIT-35 D-169 List, Week and Month keep the filters and the days", () => {
    const today = "2026-12-28";
    expect(lookHref("list", { day: today, today })).toBe("/visits");
    expect(lookHref("week", { day: today, today, service: "crisis" })).toBe("/visits/week?service=crisis");
    expect(lookHref("month", { day: "2026-11-01", today })).toBe("/visits/month?month=2026-11");
    expect(lookHref("week", { day: "2026-11-01", today, view: "todo" })).toBe("/visits/week?on=2026-11-01&view=todo");
  });

  it("VISIT-35 a visit in a week or month is under the same status as in the list", () => {
    expect(viewOf(visit({}), "2026-12-28T10:00")).toBe("booked");
    expect(viewOf(visit({ late: true }), "2026-12-28T10:59")).toBe("booked");
    expect(viewOf(visit({ late: true }), "2026-12-28T11:00")).toBe("todo");
    expect(viewOf(visit({ status: "sent_back" }), "2026-12-28T11:00")).toBe("todo");
    expect(viewOf(visit({ status: "billed" }), "2026-12-28T11:00")).toBe("approved");
  });

  it("VISIT-35 a billed visit reads as approved for the person who did it", () => {
    expect(myStage(visit({ status: "billed" }))).toBe("approved");
    expect(stageTone("approved")).toBe("ok");
    expect(stageTone("sent_back")).toBe("warning");
  });

  it("VISIT-30 D-152 opens a visit and the add form at addresses that show over the page they were pressed on", () => {
    expect(visitHref("a")).toBe("/visits/a");
    expect(addVisitHref()).toBe("/visits/new");
    expect(addVisitHref({ client: "c", facility: undefined })).toBe("/visits/new?client=c");
    expect(uuidParam("tomorrow")).toBeUndefined();
    // The slot that draws them, and what empties it on every other move.
    expect(read("app/layout.tsx")).toContain("{panel}");
    expect(read("app/layout.tsx")).toContain("{modal}");
    expect(read("app/@modal/(.)visits/new/page.tsx")).toContain("@/app/visits/new/page");
    expect(read("app/@panel/[...rest]/page.tsx")).toContain("return null");
  });

  it("VISIT-30 D-169 offers Add visit on the list, the calendar, an individual, a Regional Center and a community partner", () => {
    for (const page of ["components/visits/visits-screen.tsx", "components/visits/calendar.tsx", "components/individual/person-bar.tsx", "app/regional-centers/[id]/(record)/layout.tsx", "app/community-partners/[id]/(record)/layout.tsx"]) {
      expect(read(page), page).toContain("<AddVisitLink");
    }
  });
});
