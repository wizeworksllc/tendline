import { describe, expect, it } from "vitest";
import { contrastRatio } from "../src/contrast.ts";

describe("contrast (TEN-03)", () => {
  it("TEN-03 gives the WCAG ratio between two hex colours", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBe(21);
    expect(contrastRatio("#fff", "#FFFFFF")).toBe(1);
    // The Tendline primary on white, as the brand guide states it.
    expect(contrastRatio("#3d5afe", "#ffffff")).toBe(5.1);
    expect(contrastRatio("#ffffff", "#3d5afe")).toBe(5.1);
  });

  it("TEN-03 cannot check a colour that is not hex", () => {
    expect(contrastRatio("oklch(0.5 0.2 260)", "#ffffff")).toBeNull();
    expect(contrastRatio("#12345", "#ffffff")).toBeNull();
  });
});
