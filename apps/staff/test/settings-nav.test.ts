import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";
import { matches } from "../components/settings/find";
import { settingsEntry, settingsFor, youPagesFor } from "../lib/settings-nav";

describe("settings groups (D-104)", () => {
  it("PLAT-07 gives the office five groups and leaves the person's own pages out of Settings", () => {
    const groups = settingsFor(["owner"], ["calendar_sync"]);
    expect(groups.map((g) => g.id)).toEqual(["agency", "people", "pay", "clinical", "data"]);
    const slugs = groups.flatMap((g) => g.entries.map((e) => e.slug));
    for (const mine of ["profile", "language", "sidebar", "calendar"]) expect(slugs).not.toContain(mine);
    expect(groups.find((g) => g.id === "clinical")!.entries.map((e) => e.slug)).toContain("incident-kinds");
    expect(groups.find((g) => g.id === "data")!.entries.map((e) => e.slug)).toContain("import");
  });

  it("PLAT-07 gives a consultant no agency settings, so Settings has no gear for them", () => {
    expect(settingsFor(["consultant"], ["calendar_sync"])).toEqual([]);
  });

  it("NAV-12 D-104 lists the person's own pages, My calendar only with calendar sync on", () => {
    expect(youPagesFor([]).map((e) => e.slug)).toEqual(["profile", "language", "sidebar"]);
    expect(youPagesFor(["calendar_sync"]).map((e) => e.slug)).toEqual(["profile", "language", "sidebar", "calendar"]);
    expect(settingsEntry("profile")?.req).toBe("PLAT-12");
  });

  it("PLAT-07 has a name, what it holds and more words for every page, in both languages", () => {
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).shared.settingsNav;
      for (const g of settingsFor(["owner"], ["calendar_sync"])) {
        expect(w.groups[g.id]).toBeTruthy();
        for (const e of g.entries) {
          expect(w.pages[e.slug].summary, e.slug).toBeTruthy();
          expect(w.find[e.slug], e.slug).toBeTruthy();
        }
      }
    }
  });
});

describe("finding a setting (D-104)", () => {
  it("PLAT-07 needs every word typed, ignoring case and accents", () => {
    expect(matches("miles", ["Mileage", "miles rate drive"])).toBe(true);
    expect(matches("MILES rate", ["Mileage", "miles rate drive"])).toBe(true);
    expect(matches("miles logo", ["Mileage", "miles rate drive"])).toBe(false);
    expect(matches("dias", ["Días festivos"])).toBe(true);
    expect(matches("  ", ["anything"])).toBe(true);
  });
});
