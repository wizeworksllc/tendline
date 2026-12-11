import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TENDLINE_COLORS } from "../src/index.ts";

describe("Tendline default colours (TEN-03)", () => {
  it("TEN-03 match the tokens in tendline.css", () => {
    const css = readFileSync(new URL("../src/tokens/tendline.css", import.meta.url), "utf8");
    for (const [name, value] of Object.entries(TENDLINE_COLORS)) {
      expect(css).toContain(`--color-${name}: ${value};`);
    }
  });
});
