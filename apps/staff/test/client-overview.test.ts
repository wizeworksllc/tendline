import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Authorization } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { renewalNote } from "../lib/renewal";

const auth = (over: Partial<Authorization> = {}): Authorization => ({
  id: "a1",
  number: "37785410",
  service: { id: "s1", name: "Crisis behavior consultation", vendorNumber: "HK7710", serviceCode: "620", subCode: null, unit: "15min" },
  startDate: "2026-09-10",
  endDate: "2027-03-11",
  unitsAuthorized: 96,
  unitsUsed: 40,
  status: "active",
  renewalRequestedOn: null,
  renewalRequests: [],
  version: 1,
  supersedesId: null,
  ...over,
});
const TODAY = "2026-12-14";

describe("client overview renewal words (AUTH-06)", () => {
  it("AUTH-06 an authorization already over its units says so, never '0 left'", () => {
    const note = renewalNote(auth({ unitsUsed: 123 }), { authorizationId: "a1", unitsPerWeek: 11.8 }, TODAY, "en");
    expect(note).toMatch(/^Units are used up: 27 .* over authorization 37785410\. Ask for a renewal now\.$/);
    expect(note).not.toMatch(/0 units left|run out first/);
  });

  it("AUTH-06 an authorization used to exactly its units says it is used up", () => {
    expect(renewalNote(auth({ unitsUsed: 96 }), null, TODAY, "en")).toBe("Units are used up on authorization 37785410. Ask for a renewal now.");
  });

  it("AUTH-06 units that run out before the end give the day they run out and the end day", () => {
    // 56 left at 14 a week: 4 weeks, so about Jan 11, well before Mar 11.
    const note = renewalNote(auth(), { authorizationId: "a1", unitsPerWeek: 14 }, TODAY, "en");
    expect(note).toMatch(/^Units run out about Jan 11(, 2027)? at the current pace, before authorization 37785410 ends Mar 11, 2027\.$/);
  });

  it("AUTH-06 an authorization ending within 30 days says when, with what is left", () => {
    expect(renewalNote(auth({ endDate: "2027-01-05" }), null, TODAY, "en")).toMatch(/^Authorization 37785410 ends Jan 5(, 2027)?\. 56 units left\.$/);
  });

  it("AUTH-06 says nothing while the units last and the end is more than 30 days away", () => {
    expect(renewalNote(auth(), { authorizationId: "a1", unitsPerWeek: 1 }, TODAY, "en")).toBeNull();
    expect(renewalNote(auth({ status: "ended", unitsUsed: 200 }), null, TODAY, "en")).toBeNull();
  });

  it("AUTH-06 has the same three messages in Spanish", () => {
    expect(renewalNote(auth({ unitsUsed: 123 }), null, TODAY, "es")).toMatch(/^Las unidades se acabaron: 27 .*autorización 37785410\. Pida una renovación ahora\.$/);
    expect(renewalNote(auth({ unitsUsed: 96 }), null, TODAY, "es")).toMatch(/se acabaron\. Pida una renovación ahora\.$/);
    expect(renewalNote(auth(), { authorizationId: "a1", unitsPerWeek: 14 }, TODAY, "es")).toMatch(/^Al ritmo actual, las unidades se acaban hacia el /);
  });
});

describe("client overview layout (CLIENT-01)", () => {
  const record = readFileSync(new URL("../app/individuals/client-record.tsx", import.meta.url), "utf8");

  it("CLIENT-01 section headings are the shared record sections (D-131), not page-title size", () => {
    expect(record).not.toMatch(/<h2\b/);
    expect(record).toMatch(/<RecordSection\b/);
    expect(record).toMatch(/<RecordColumns main=\{main\} side=\{side\} \/>/);
  });

  it("CLIENT-01 Overview shows the short authorizations form and caps recent visits at three", () => {
    expect(record).toMatch(/<AuthorizationsTable compact /);
    expect(record).toMatch(/recentVisits\.slice\(0, SHOWN\)/);
    expect(record).toMatch(/const SHOWN = 3;/);
  });

  it("CLIENT-01 D-131 the main column holds authorizations, visits and plans; the facts are cards beside them", () => {
    const side = record.indexOf("const side = (");
    for (const id of ["auths", "recent", "plans"]) expect(record.indexOf(`id="${id}"`)).toBeLessThan(side);
    for (const id of ["details", "card", "team", "contacts", "coordinator"]) expect(record.indexOf(`id="${id}"`)).toBeGreaterThan(side);
    expect(record).toMatch(/overview\.plans\.slice\(0, SHOWN\)/);
  });

  it("APPR-01 a visit that approved itself has one short status (D-62)", () => {
    for (const lang of ["en", "es"] as const) {
      const word = staffWords(lang).clients.visits.autoApproved;
      expect(word.split(/\s+/).length).toBeLessThanOrEqual(2);
    }
    expect(staffWords("en").clients.visits.allPassed).toBe("All passed");
  });
});
