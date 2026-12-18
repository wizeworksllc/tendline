import { describe, expect, it } from "vitest";
import { NAV_KEYS, navStrings, navText } from "../src/index.ts";

describe("navigation strings", () => {
  it("NAV-12 has every key in English and Spanish", () => {
    for (const key of NAV_KEYS) {
      expect(navStrings.es[key], key).toBeTruthy();
      expect(navStrings.en[key], key).toBeTruthy();
    }
  });

  it("NAV-12 applies a tenant's terminology over the default word (TEN-04)", () => {
    const terminology = { clients: { en: "Members", es: "Miembros" } };
    expect(navText("clients", "en", terminology)).toBe("Members");
    expect(navText("clients", "es", terminology)).toBe("Miembros");
    expect(navText("visits", "es", terminology)).toBe("Visitas");
  });
});
