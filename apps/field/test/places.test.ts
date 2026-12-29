// NAV-15 (D-91): the consultant app's places: who has them, which one a page belongs to, and that each has a page.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { navStrings as nav } from "@tendline/i18n";
import { DOCK, isCurrent, PLACES, placesFor } from "@/lib/places";
import { addDays, dayParam, daysFrom, mondayOf, monthEnd, monthStep } from "@/lib/days";

const currentAt = (path: string) => PLACES.filter((p) => isCurrent(p, path)).map((p) => p.id);

describe("the consultant app's places", () => {
  it("NAV-15 every place has a page and words in both languages", () => {
    for (const p of PLACES) {
      const page = new URL(`../app${p.href === "/" ? "" : p.href}/page.tsx`, import.meta.url);
      expect(existsSync(page), p.href).toBe(true);
      for (const lang of ["en", "es"] as const) expect(nav[lang][p.labelKey], `${lang} ${p.id}`).toBeTruthy();
    }
  });

  it("NAV-15 a page belongs to one place at most", () => {
    expect(currentAt("/")).toEqual(["today"]);
    expect(currentAt("/visits/v1/note")).toEqual(["visits"]);
    expect(currentAt("/visits/week")).toEqual(["visits"]);
    expect(currentAt("/sessions/s1")).toEqual(["visits"]);
    expect(currentAt("/time")).toEqual(["time"]);
    expect(currentAt("/time/mileage")).toEqual(["time"]);
    expect(currentAt("/time-off")).toEqual(["timeOff"]);
    expect(currentAt("/community-partners/p1")).toEqual(["communityPartners"]);
    expect(currentAt("/plans/p1")).toEqual(["clients"]);
    expect(currentAt("/settings/hours")).toEqual([]);
  });

  it("NAV-11 D-169 the phone dock is Today, Visits and Notes; Individuals, the Regional Centers and partners are in More", () => {
    expect(DOCK).toEqual(["today", "visits", "notes"]);
    expect(PLACES.some((p) => ["/schedule", "/service-logs"].includes(p.href))).toBe(false);
    expect(DOCK.every((id) => PLACES.some((p) => p.id === id))).toBe(true);
    const ids = PLACES.map((p) => p.id);
    expect(ids.slice(ids.indexOf("clients"), ids.indexOf("clients") + 3)).toEqual(["clients", "regionalCenters", "communityPartners"]);
  });

  it("EXP-02 D-175 Time and mileage is Time and expenses where the agency does not pay for miles", () => {
    const label = (milesPaid?: boolean) => placesFor(["consultant"], milesPaid).find((p) => p.id === "time")!.labelKey;
    expect([label(), label(true), label(false)]).toEqual(["timeAndMileage", "timeAndMileage", "timeAndExpenses"]);
    expect([nav.en.timeAndExpenses, nav.es.timeAndExpenses]).toEqual(["Time and expenses", "Tiempo y gastos"]);
  });

  it("SUP-03 only a consultant has My supervision", () => {
    expect(placesFor(["consultant"]).some((p) => p.id === "supervision")).toBe(true);
    expect(placesFor(["bcba", "crisis"]).some((p) => p.id === "supervision")).toBe(false);
  });
});

describe("days", () => {
  it("SCHED-05 works out weeks and months with no time zone in the way", () => {
    expect(mondayOf("2026-12-20")).toBe("2026-12-14");
    expect(mondayOf("2026-12-14")).toBe("2026-12-14");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(monthStep("2026-12-31", 1)).toBe("2027-01-01");
    expect(monthStep("2026-03-31", -1)).toBe("2026-02-01");
    expect(monthEnd("2028-02-10")).toBe("2028-02-29");
    expect(daysFrom("2026-12-30", "2027-01-02")).toHaveLength(4);
  });

  it("SCHED-05 takes only a real day from the address", () => {
    expect(dayParam("2026-12-18")).toBe("2026-12-18");
    for (const bad of [undefined, "", "2026-13-40", "tomorrow", "2026-1-1"]) expect(dayParam(bad)).toBeUndefined();
  });
});
