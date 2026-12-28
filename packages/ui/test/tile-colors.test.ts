// TEN-03 (D-168): the tiles and calendars in the agency's own colours. Made-up brands only.
import { describe, expect, it } from "vitest";
import { contrastRatio, VISIT_STAGES } from "@tendline/contracts";
import { tenantCss } from "../src/theme";
import { visitColor } from "../src/components/visit-look/visit-look";

const css = (primary: string, accent?: string) => tenantCss({ theme: { name: "tenant", tokens: { "--color-primary": primary, ...(accent ? { "--color-accent": accent } : {}) } } });
const value = (from: string, name: string) => new RegExp(`${name}:\\s*(#[0-9a-f]{3,6})\\b`, "i").exec(from)?.[1] ?? "";
const PAIRS = [["main", "main-content"], ["main-soft", "main-content"], ["step", "step-content"], ["approved", "approved-content"], ["now", "now-content"]] as const;

describe("TEN-03 D-168 the agency's colours on tiles and calendars", () => {
  it.each([["blue", "#3d5afe", "#2f45d6"], ["teal and orange", "#0f766e", "#ea580c"], ["red", "#a4262c", undefined], ["yellow and black", "#ffd54a", "#2b2b2e"], ["black", "#000000", undefined], ["white", "#ffffff", undefined], ["middle grey", "#777777", undefined]])(
    "TEN-03 text reads on every colour of a %s brand",
    (_, primary, accent) => {
      const out = css(primary, accent);
      for (const [on, text] of PAIRS) expect(contrastRatio(value(out, `--tile-${on}`), value(out, `--tile-${text}`)), on).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(value(out, "--tile-main-text"), "#ffffff")).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("TEN-03 the large tile is the main colour itself, and now is the accent", () => {
    const out = css("#0f766e", "#ea580c");
    expect(value(out, "--tile-main")).toBe("#0f766e");
    expect(value(out, "--tile-now")).toBe("#ea580c");
  });

  it("TEN-03 with no accent of its own, now is a darker main colour, never Tendline's blue", () => {
    expect(value(css("#a4262c"), "--tile-now")).toBe("#5a1518");
  });

  it("TEN-03 an agency that set no colours keeps the platform's", () => {
    expect(tenantCss({ theme: { name: "tenant", tokens: {} } })).not.toContain("--tile-main");
  });

  it("VISIT-01 every stage of a visit has a solid colour, with no stripe on an edge", () => {
    for (const s of VISIT_STAGES) {
      expect(visitColor(s)).toMatch(/^bg-tile-\S+ text-tile-\S+-content$/);
      expect(visitColor(s)).not.toContain("border");
    }
  });
});
