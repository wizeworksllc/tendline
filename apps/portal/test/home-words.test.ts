// PORTAL-02, PORTAL-04: what a facility's home and the portal's places say (page review P03).
import { describe, expect, it } from "vitest";
import { portalWords } from "@tendline/i18n";
import { isCurrent, openedFrom, placesFor } from "@/lib/places";

const keys = (access: { training: boolean; houseManager: boolean; family?: boolean }) => placesFor({ family: false, ...access }).map((p) => p.key);

describe("portal places (PORTAL-04)", () => {
  it("PORTAL-04 a house manager has Shifts and Training (her staff's) in the dock and sidebar; others have Training only with a course", () => {
    expect(keys({ training: false, houseManager: false })).toEqual(["home", "documents", "help"]);
    expect(keys({ training: true, houseManager: false })).toEqual(["home", "documents", "training", "help"]);
    expect(keys({ training: false, houseManager: true })).toEqual(["home", "documents", "shifts", "training", "help"]);
    expect(keys({ training: true, houseManager: true })).toEqual(["home", "documents", "shifts", "training", "help"]);
  });

  it("GOAL-06 a family has Goals; a facility never does, so the dock holds five places at most", () => {
    expect(keys({ training: false, houseManager: false, family: true })).toEqual(["home", "documents", "goals", "help"]);
    expect(keys({ training: true, houseManager: false, family: true })).toEqual(["home", "documents", "goals", "training", "help"]);
    expect(keys({ training: true, houseManager: true, family: false })).toHaveLength(5);
    expect(isCurrent("/goals", "/goals")).toBe(true);
  });

  it("PORTAL-04 Shifts stays current while adding a shift", () => {
    expect(isCurrent("/shifts", "/shifts/new")).toBe(true);
    expect(isCurrent("/", "/shifts")).toBe(false);
  });
});

describe("a guide's way back (PORTAL-02)", () => {
  it("PORTAL-02 a guide opened from Help goes back to Help and keeps Help lit", () => {
    expect(openedFrom("help").href).toBe("/help");
    expect(isCurrent("/help", "/library/abc", "help")).toBe(true);
    expect(isCurrent("/documents", "/library/abc", "help")).toBe(false);
    expect(isCurrent("/", "/library/abc", "home")).toBe(true);
  });

  it("PORTAL-02 a guide with no place, or one that is not a place, goes back to Documents, never to an address from the query", () => {
    for (const from of [undefined, null, "", "https://example.test", "//example.test", "/help", "constructor"]) {
      expect(openedFrom(from).href).toBe("/documents");
      expect(isCurrent("/documents", "/library/abc", from)).toBe(true);
    }
  });

  it("PORTAL-02 the line under a guide's title says Guide or News, and the way back names the place, in both languages", () => {
    const en = portalWords("en");
    const es = portalWords("es");
    expect([en.itemKind.article, en.itemKind.announcement, es.itemKind.article, es.itemKind.announcement]).toEqual(["Guide", "News", "Guía", "Noticia"]);
    expect(en.backTo(en.help)).toBe("Back to Help");
    expect(es.backTo(es.help)).toBe("Volver a Ayuda");
    expect([en.moreOfKind.article, es.moreOfKind.announcement]).toEqual(["More guides", "Más noticias"]);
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
