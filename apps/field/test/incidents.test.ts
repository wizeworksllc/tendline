// The Incidents page's own rules (QA-02, D-100).
import { describe, expect, it } from "vitest";
import { groupIncidents, incidentsHref } from "@/lib/incidents";

const row = (id: string, day: string, time: string, mine: boolean) => ({ id, occurredAt: { day, time }, mine });

describe("the Incidents page", () => {
  it("QA-02 keeps the tab, the open incident, the individual and the form in the address (D-100)", () => {
    expect(incidentsHref("waiting")).toBe("/incidents");
    expect(incidentsHref("waiting", { open: "a" })).toBe("/incidents?open=a");
    expect(incidentsHref("reviewed", { client: "c", open: "a" })).toBe("/incidents?view=reviewed&client=c&open=a");
    expect(incidentsHref("waiting", { client: null, report: "new", about: "c" })).toBe("/incidents?report=new&about=c");
  });

  it("QA-02 puts the reader's own waiting reports first, each group newest first (D-100)", () => {
    const rows = [row("old-mine", "2026-11-26", "13:17", true), row("theirs", "2026-12-18", "16:40", false), row("new-mine", "2026-12-19", "09:10", true)];
    expect(groupIncidents(rows, "waiting").map((g) => [g.heading, g.rows.map((x) => x.id)])).toEqual([
      ["byYou", ["new-mine", "old-mine"]],
      ["aboutYours", ["theirs"]],
    ]);
    expect(groupIncidents([row("theirs", "2026-12-18", "16:40", false)], "waiting").map((g) => g.heading)).toEqual(["aboutYours"]);
  });

  it("QA-02 groups reviewed reports by month, newest first (D-100)", () => {
    const rows = [row("nov", "2026-11-23", "08:05", true), row("dec-late", "2026-12-03", "15:45", false), row("dec-early", "2026-12-01", "09:00", true)];
    expect(groupIncidents(rows, "reviewed").map((g) => [g.heading, g.rows.map((x) => x.id)])).toEqual([
      ["2026-12", ["dec-late", "dec-early"]],
      ["2026-11", ["nov"]],
    ]);
  });
});
