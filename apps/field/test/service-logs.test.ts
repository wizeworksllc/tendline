// The Service logs page's own rules (VISIT-19, D-99, D-128).
import { describe, expect, it } from "vitest";
import type { ServiceLogGroup } from "@tendline/contracts";
import { groupLogs, nextOwed, serviceLogsHref } from "@/lib/service-logs";

const FRIDAY = "2026-12-18";
const row = (id: string, group: ServiceLogGroup, day = FRIDAY, approvedOn: string | null = null) => ({
  visit: { id, scheduledStart: { day, time: "09:00" } },
  group,
  approvedAt: approvedOn ? { day: approvedOn, time: "10:00" } : null,
});

describe("the Service logs page", () => {
  it("VISIT-19 D-128 keeps the tab, the open visit and Approved's individual in the address (D-99)", () => {
    expect(serviceLogsHref("todo")).toBe("/service-logs");
    expect(serviceLogsHref("todo", { open: "a" })).toBe("/service-logs?open=a");
    expect(serviceLogsHref("approved", { client: "c", open: "a" })).toBe("/service-logs?view=approved&client=c&open=a");
    expect(serviceLogsHref("review", { client: null })).toBe("/service-logs?view=review");
  });

  it("VISIT-19 puts owed service logs under their group and approved ones under the week they were approved", () => {
    const rows = [
      row("1", "sent_back"),
      row("2", "late"),
      row("3", "to_submit"),
      row("4", "to_submit"),
    ];
    expect(groupLogs(rows, FRIDAY).map((g) => [g.heading, g.rows.length])).toEqual([
      ["sent_back", 1],
      ["late", 1],
      ["to_submit", 2],
    ]);
    const approved = [
      row("a", "approved", "2026-12-10", "2026-12-15"),
      row("b", "approved", "2026-12-09"),
      row("c", "approved", "2026-11-30"),
    ];
    expect(groupLogs(approved, FRIDAY).map((g) => [g.heading, g.rows.map((r) => r.visit.id)])).toEqual([
      ["thisWeek", ["a"]],
      ["lastWeek", ["b"]],
      ["earlier", ["c"]],
    ]);
    expect(groupLogs([], FRIDAY)).toEqual([]);
  });

  it("VISIT-19 D-139 puts All under the visits' own weeks, whatever each one's group, and keeps its page in the address", () => {
    const rows = [row("1", "to_submit"), row("2", "approved", "2026-12-09", "2026-12-15"), row("3", "approved", "2026-05-04")];
    expect(groupLogs(rows, FRIDAY, "all").map((g) => [g.heading, g.rows.map((r) => r.visit.id)])).toEqual([
      ["thisWeek", ["1"]],
      ["lastWeek", ["2"]],
      ["earlier", ["3"]],
    ]);
    expect(serviceLogsHref("all", { page: 2, open: "a" })).toBe("/service-logs?view=all&page=2&open=a");
  });

  it("VISIT-19 opens the next owed service log after one is submitted, and none when it was the last (D-99)", () => {
    const rows = [row("1", "sent_back"), row("2", "late"), row("3", "to_submit"), row("r", "review")];
    expect(nextOwed(rows, "1")).toBe("2");
    expect(nextOwed(rows, "3")).toBe("1");
    expect(nextOwed([row("1", "late"), row("r", "review")], "1")).toBeNull();
  });
});
