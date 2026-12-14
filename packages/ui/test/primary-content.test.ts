import { describe, expect, it } from "vitest";
import { contrastRatio, ON_PRIMARY_TEXT, TEXT_CONTRAST_MIN } from "@tendline/contracts";
import { agencyThemeColor, primaryContentFor, tenantCss } from "../src/theme";
import { TENDLINE_COLORS } from "../src/index";

// TEN-03, PLAT-01 (D-60): the text on the agency's primary colour always reads, whatever the theme set.

describe("PLAT-01 TEN-03 text on the agency's primary colour", () => {
  it("TEN-03 keeps the content colour the theme set when it reads", () => {
    expect(primaryContentFor({ "--color-primary": "#1f3a5f", "--color-primary-content": "#f5f4f1" })).toBe("#f5f4f1");
  });

  it("TEN-03 picks near-black on a light primary the tenant file set without a content colour", () => {
    // A teal like T&K's: white on it is under 4.5:1.
    const content = primaryContentFor({ "--color-primary": "#18a4bd" });
    expect(content).toBe(ON_PRIMARY_TEXT[1]);
    expect(contrastRatio("#18a4bd", content)! >= TEXT_CONTRAST_MIN).toBe(true);
  });

  it("TEN-03 replaces a content colour that does not read: dark text on a dark primary", () => {
    expect(primaryContentFor({ "--color-primary": "#14213d", "--color-primary-content": "#111111" })).toBe(ON_PRIMARY_TEXT[0]);
  });

  it("TEN-03 leaves a colour it cannot check as the theme set it", () => {
    expect(primaryContentFor({ "--color-primary": "oklch(0.5 0.2 260)", "--color-primary-content": "#111111" })).toBe("#111111");
  });

  it("TEN-03 writes the readable content colour into the agency's theme CSS", () => {
    const css = tenantCss({ theme: { name: "tenant", tokens: { "--color-primary": "#18a4bd" } } });
    expect(css).toMatch(/--color-primary-content:\s*#111111/);
  });
});

describe("the phone browser bar's colour (TEN-03)", () => {
  it("TEN-03 a phone's browser bar takes the agency's primary colour, and Tendline's when it has none or one that is not hex", () => {
    expect(agencyThemeColor({ theme: { name: "tenant", tokens: { "--color-primary": " #0f766e " } } })).toBe("#0f766e");
    expect(agencyThemeColor({ theme: { name: "tenant", tokens: { "--color-primary": "oklch(50% 0.1 200)" } } })).toBe(TENDLINE_COLORS.primary);
    expect(agencyThemeColor({ theme: { name: "tenant", tokens: {} } })).toBe(TENDLINE_COLORS.primary);
    expect(agencyThemeColor(null)).toBe(TENDLINE_COLORS.primary);
  });
});
