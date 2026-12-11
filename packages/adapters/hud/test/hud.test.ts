// D-37: the HUD is on in dev only.
import { describe, expect, it } from "vitest";
import { hudOn } from "../src/index.ts";

describe("D-37 where the HUD shows", () => {
  it("shows in dev when switched on", () => {
    expect(hudOn({ TENDLINE_ENV: "dev", TENDLINE_HUD: "on" })).toBe(true);
  });

  it("never shows in staging or production, or when not switched on", () => {
    expect(hudOn({ TENDLINE_ENV: "staging", TENDLINE_HUD: "on" })).toBe(false);
    expect(hudOn({ TENDLINE_ENV: "prod", TENDLINE_HUD: "on" })).toBe(false);
    expect(hudOn({ TENDLINE_ENV: "dev" })).toBe(false);
    expect(hudOn({})).toBe(false);
  });
});
