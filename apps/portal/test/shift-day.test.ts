// PORTAL-04: the Day view shows the night shift that runs into the morning; the narrow cells say times short.
import { describe, expect, it } from "vitest";
import type { PortalShift } from "@tendline/contracts";
import { portalWords } from "@tendline/i18n";
import { shortClock } from "@/lib/format";
import { dayParts, minutesOf } from "@/app/shifts/day/day-parts";
import { shiftHref } from "@/app/shifts/shift-row";
import { firstName, shortWhen } from "@/app/shifts/shift-text";

const shift = (id: string, name: string, start: [string, string], end: [string, string]): PortalShift => ({
  id,
  personId: `p-${id}`,
  name,
  facilityId: "f-1",
  start: { day: start[0], time: start[1] },
  end: { day: end[0], time: end[1] },
});

const rosalinda = shift("r", "Rosalinda Ibarra", ["2026-12-13", "23:00"], ["2026-12-14", "07:00"]);
const itzel = shift("i", "Itzel Navarro", ["2026-12-14", "07:00"], ["2026-12-14", "15:00"]);
const darnell = shift("d", "Darnell Pruitt", ["2026-12-14", "23:00"], ["2026-12-15", "07:00"]);
const sunday = shift("s", "Kou Xiong", ["2026-12-13", "15:00"], ["2026-12-13", "23:00"]);
const toMidnight = shift("m", "Lia Moss", ["2026-12-13", "16:00"], ["2026-12-14", "00:00"]);

describe("the Day's shifts (PORTAL-04)", () => {
  it("PORTAL-04 a night shift from the day before shows on the morning it runs into, clipped at midnight", () => {
    const parts = dayParts([sunday, rosalinda, toMidnight, itzel, darnell], "2026-12-14");
    expect(parts.map((p) => p.shift.id)).toEqual(["r", "i", "d"]);
    expect(parts[0]).toMatchObject({ from: 0, to: 7 * 60, carried: true, continues: false });
    expect(parts[1]).toMatchObject({ from: 7 * 60, to: 15 * 60, carried: false, continues: false });
  });

  it("PORTAL-04 a shift past midnight runs to the end of the day and says it continues", () => {
    const [late] = dayParts([darnell], "2026-12-14");
    expect(late).toMatchObject({ from: 23 * 60, to: 24 * 60, carried: false, continues: true });
    // On its own day it ends at midnight exactly: it does not continue, and the next day does not carry it.
    expect(dayParts([toMidnight], "2026-12-13")[0]).toMatchObject({ to: 24 * 60, continues: false });
    expect(dayParts([toMidnight], "2026-12-14")).toEqual([]);
  });

  it("PORTAL-04 a carried shift opens at the Day it was seen on, so Back returns there", () => {
    expect(shiftHref(rosalinda, { view: "day", on: "2026-12-14" }, "2026-12-14")).toBe("/shifts/r?view=day&on=2026-12-14");
    expect(shiftHref(itzel, { view: "week", on: "2026-12-16" })).toBe("/shifts/i?view=week&on=2026-12-14");
  });

  it("PORTAL-04 times read as minutes after midnight", () => {
    expect(minutesOf("00:00")).toBe(0);
    expect(minutesOf("07:30")).toBe(450);
    expect(minutesOf("23:59")).toBe(1439);
  });
});

describe("short times and names in narrow cells (PORTAL-04)", () => {
  it("PORTAL-04 a time drops its :00 and keeps other minutes", () => {
    expect(shortClock("23:00", "en")).toBe("11 PM");
    expect(shortClock("07:30", "en")).toBe("7:30 AM");
    expect(shortClock("00:00", "en")).toBe("12 AM");
    expect(shortClock("23:00", "es")).toMatch(/^11 p\.\s?m\.$/);
  });

  it("PORTAL-04 the Week cell says 11 PM – 7 AM and marks the next day", () => {
    expect(shortWhen(darnell, "en")).toEqual({ from: "11 PM", to: "7 AM", nextDay: true });
    expect(shortWhen(itzel, "en")).toEqual({ from: "7 AM", to: "3 PM", nextDay: false });
  });

  it("PORTAL-04 a Month day shows the first name; a night shift from Sunday is marked in both languages", () => {
    expect(firstName("Itzel Navarro")).toBe("Itzel");
    expect(firstName(" Rosalinda  Ibarra ")).toBe("Rosalinda");
    expect(portalWords("en").fromDay("Sun")).toBe("From Sun");
    expect(portalWords("es").fromDay("dom").split(" ").length).toBeLessThanOrEqual(2);
  });
});
