// PORTAL-02, PORTAL-04: what a facility's home and the portal's places say (page review P03).
import { describe, expect, it } from "vitest";
import { portalWords } from "@tendline/i18n";
import { isCurrent, placesFor } from "@/lib/places";

const keys = (access: { training: boolean; houseManager: boolean }) => placesFor(access).map((p) => p.key);

describe("portal places (PORTAL-04)", () => {
  it("PORTAL-04 a house manager has Shifts and Training (her staff's) in the dock and sidebar; others have Training only with a course", () => {
    expect(keys({ training: false, houseManager: false })).toEqual(["home", "documents", "help"]);
    expect(keys({ training: true, houseManager: false })).toEqual(["home", "documents", "training", "help"]);
    expect(keys({ training: false, houseManager: true })).toEqual(["home", "documents", "shifts", "training", "help"]);
    expect(keys({ training: true, houseManager: true })).toEqual(["home", "documents", "shifts", "training", "help"]);
  });

  it("PORTAL-04 Shifts stays current while adding a shift", () => {
    expect(isCurrent("/shifts", "/shifts/new")).toBe(true);
    expect(isCurrent("/", "/shifts")).toBe(false);
  });
});

describe("facility home words (PORTAL-02)", () => {
  it("PORTAL-02 the sign banner keeps the plan's title as written, in both languages", () => {
    const title = "Crisis Prevention & Intervention Plan";
    expect(portalWords("en").signThe(title)).toBe("Sign the Crisis Prevention & Intervention Plan");
    expect(portalWords("es").signThe(title)).toBe("Firmar: Crisis Prevention & Intervention Plan");
  });

  it("PORTAL-02 no word on the residents list names a plan version", () => {
    for (const lang of ["en", "es"] as const) {
      const t = portalWords(lang);
      expect(t.visitOn("Thu, December 17 · 10:45 AM")).not.toMatch(/\bv\d|version|versión/i);
      expect(t).not.toHaveProperty("residentPlan");
      expect(t).not.toHaveProperty("planVersion");
    }
  });

  it("PORTAL-02 the count under the greeting says resident or residents", () => {
    expect(portalWords("en").residentCount(1)).toBe("1 resident");
    expect(portalWords("en").residentCount(5)).toBe("5 residents");
    expect(portalWords("es").residentCount(5)).toBe("5 residentes");
  });
});
