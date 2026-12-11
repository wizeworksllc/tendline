import { describe, expect, it } from "vitest";
import { minutesBetween, unitsFor } from "../src/index.ts";

describe("AUTH-03 visit units", () => {
  it("counts 15-minute units whole, to the nearest unit", () => {
    expect(unitsFor(87, "15min")).toBe(6);
    expect(unitsFor(52, "15min")).toBe(3);
    expect(unitsFor(53, "15min")).toBe(4);
    expect(unitsFor(5, "15min")).toBe(1);
  });

  it("counts hours in quarters", () => {
    expect(unitsFor(60, "hour")).toBe(1);
    expect(unitsFor(87, "hour")).toBe(1.5);
    expect(unitsFor(250, "hour")).toBe(4.25);
    expect(unitsFor(4, "hour")).toBe(0.25);
  });

  it("counts a day or a visit as one unit", () => {
    expect(unitsFor(400, "day")).toBe(1);
    expect(unitsFor(30, "visit")).toBe(1);
  });

  it("bills nothing for no time", () => {
    expect(unitsFor(0, "hour")).toBe(0);
  });

  it("measures whole minutes between check-in and check-out", () => {
    expect(minutesBetween(new Date("2026-03-01T17:04:00Z"), new Date("2026-03-01T18:31:00Z"))).toBe(87);
  });
});
