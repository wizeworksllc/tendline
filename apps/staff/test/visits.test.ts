import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";
import { clientLabel, seesAllNames } from "../lib/clients";
import { blockLanes, distance, showsState, timelineHours } from "../lib/visits";

const isaiah = { firstName: "Isaiah", lastName: "Bhatia" };
const at = (h: number, m = 0) => h * 60 + m;

describe("Visits pages (VISIT-01, VISIT-02, CLIENT-01)", () => {
  it("VISIT-01 the day timeline runs from an hour before the first visit to an hour after the last", () => {
    expect(timelineHours([{ start: at(8, 30), end: at(10) }, { start: at(17, 30), end: at(19) }])).toEqual({ first: 7, last: 20 });
  });

  it("VISIT-01 the day timeline is never under 8 hours, and stays inside the day", () => {
    expect(timelineHours([{ start: at(9), end: at(10) }])).toEqual({ first: 8, last: 16 });
    expect(timelineHours([{ start: at(0, 2), end: at(1) }])).toEqual({ first: 0, last: 8 });
    expect(timelineHours([{ start: at(22), end: at(24) }])).toEqual({ first: 16, last: 24 });
    expect(timelineHours([])).toEqual({ first: 8, last: 16 });
  });

  it("VISIT-02 a distance over 1 km reads in km", () => {
    expect(distance(42, "en")).toBe("42 m");
    expect(distance(999.4, "en")).toBe("999 m");
    expect(distance(13_122, "en")).toBe("13.1 km");
    expect(distance(29_261, "es")).toBe("29.3 km");
  });

  it("VISIT-03 a community visit says it is measured from home or a saved location", () => {
    const en = staffWords("en").visits.record;
    expect(en.distance("community")).toBe("Distance from home or a saved location");
    expect(en.distance("facility")).toBe("Distance from the facility");
    expect(en.distanceText("13.1 km", "850 m")).toBe("13.1 km at check-in, 850 m at check-out");
    expect(staffWords("es").visits.record.distance("community")).toBe("Distancia de la casa o de una ubicación guardada");
  });

  it("CLIENT-01 an Owner or Operations sees full names on the visits pages; others see initials", () => {
    expect(seesAllNames(["owner"])).toBe(true);
    expect(seesAllNames(["operations", "bcba"])).toBe(true);
    expect(seesAllNames(["bcba"])).toBe(false);
    expect(clientLabel(isaiah, true)).toBe("Bhatia, Isaiah");
    expect(clientLabel(isaiah, true, true)).toBe("Bhatia, I.");
    expect(clientLabel(isaiah, false, true)).toBe("I.B.");
  });

  it("VISIT-01 D-62 a week chip shows a state word only when the visit is not plain booked", () => {
    expect(showsState({ status: "scheduled", late: false })).toBe(false);
    expect(showsState({ status: "scheduled", late: true })).toBe(true);
    expect(showsState({ status: "approved", late: false })).toBe(true);
  });
});

describe("Day timeline lanes (VISIT-01)", () => {
  const hours = { first: 7, last: 20 };
  const block = (id: string, h: number, m: number, minutes: number) => ({ id, start: at(h, m), end: at(h, m) + minutes });

  it("VISIT-01 blocks far enough apart share one lane", () => {
    expect([...blockLanes([block("a", 9, 0, 60), block("b", 13, 0, 60), block("c", 15, 30, 60)], hours).values()]).toEqual([0, 0, 0]);
  });

  it("VISIT-01 a block that would overlap the one before at its minimum width takes the next lane", () => {
    const lanes = blockLanes([block("a", 9, 0, 60), block("b", 10, 0, 60), block("c", 13, 0, 60)], hours);
    expect(lanes.get("a")).toBe(0);
    expect(lanes.get("b")).toBe(1);
    expect(lanes.get("c")).toBe(0);
  });

  it("VISIT-01 a block back in the first lane once there is room", () => {
    const lanes = blockLanes([block("a", 9, 0, 30), block("b", 9, 30, 30), block("c", 11, 0, 60)], hours);
    expect([lanes.get("a"), lanes.get("b"), lanes.get("c")]).toEqual([0, 1, 0]);
  });
});
