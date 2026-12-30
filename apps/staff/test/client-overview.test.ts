import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Authorization } from "@tendline/contracts";
import { terms } from "@tendline/i18n";
import { SHORT_ROWS } from "../components/record-lists/record-lists";
import { renewalNote } from "../lib/renewal";

const auth = (over: Partial<Authorization> = {}): Authorization => ({
  id: "a1",
  number: "37785410",
  service: { id: "s1", name: "Crisis behavior consultation", vendorNumber: "HK7710", serviceCode: "620", subCode: null, unit: "15min", partner: null },
  startDate: "2026-09-10",
  endDate: "2027-03-11",
  unitsAuthorized: 96,
  unitsApproved: 96,
  unitsUsed: 40,
  unitsPeriod: "total",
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

  it("CLIENT-01 D-161 every list on Overview is the short form, capped at three, with See all to a page of this record", () => {
    expect(SHORT_ROWS).toBe(3);
    expect(record).toMatch(/<AuthorizationsTable compact /);
    for (const table of ["ComingVisitsTable", "GoalsTable", "ClientIncidentsTable"]) expect(record).toMatch(new RegExp(`<${table} short `));
    for (const list of ["coming.items", "goals.items", "incidents.items", "overview.plans", "people", "contacts.items"]) expect(record).toContain(`${list}.slice(0, SHORT_ROWS)`);
    for (const page of ["coming-visits", "goals", "incidents", "plans"]) {
      expect(record).toMatch(new RegExp(`seeAll\\([^)]*"${page}"\\)`));
      expect(existsSync(new URL(`../app/individuals/[id]/(record)/${page}/page.tsx`, import.meta.url))).toBe(true);
    }
    expect(record).not.toContain("recentVisits");
  });

  it("CLIENT-01 D-161 the main column holds the lists in order; plans and the facts sit beside them", () => {
    const main = record.indexOf("const main = ");
    const side = record.indexOf("const side = (");
    const inMain = record.slice(main, side);
    const inSide = record.slice(side);
    const order = (text: string, marks: string[]) => {
      const at = marks.map((m) => text.indexOf(m));
      expect(at.every((i) => i >= 0), marks.join()).toBe(true);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
    };
    order(inMain, ['id="auths"', 'id="coming"', "<RecentLogs", "<RecentNotes", 'id="goals"', 'id="incidents"']);
    order(inSide, ['id="details"', "&& plans}", 'id="team"', 'id="contacts"', 'id="coordinator"', 'id="card"', 'id="hours"']);
  });

  it("APPR-01 a visit that approved itself has one short status (D-62)", () => {
    for (const lang of ["en", "es"] as const) expect(terms(lang).approvalView.auto.split(/\s+/).length).toBeLessThanOrEqual(2);
  });
});
