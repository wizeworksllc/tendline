// VISIT-33 (D-155): a list's sorting and its foot, the same in every app.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Table } from "@wizeworks/silicaui-react";
import { listSize, listSort, sortValue, type UsageLine } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { ListFoot, nextSort, SortHead, sortOptions, type SortColumn } from "../src/components/list-page/list-page";
import { sortUsage } from "../src/components/usage/usage-list";
import { FilterBar } from "../src/components/filter-bar/filter-bar";
import { ChevronsUpDown } from "../src/icons";

const words = listPageWords("en");
const name: SortColumn = { key: "client", label: "Individual", holds: "text" };
const visit: SortColumn = { key: "visit", label: "Visit", holds: "date" };
const at = (q = "") => ({ path: "/approvals", params: new URLSearchParams(q), navigate: () => {} });

describe("VISIT-33 sorting", () => {
  it("VISIT-33 reads a sort and a size from the address, and falls back on what it can't read", () => {
    expect(listSort("-visit", ["client", "visit"], "client")).toEqual({ key: "visit", down: true });
    expect(listSort("waiting", ["client", "visit"], "-visit")).toEqual({ key: "visit", down: true });
    expect(sortValue({ key: "visit", down: true })).toBe("-visit");
    expect([listSize(undefined), listSize("50"), listSize("7")]).toEqual([10, 50, 10]);
  });

  it("VISIT-33 the first click shows A or the newest on top, the next turns it around", () => {
    expect(nextSort(name, { key: "visit", down: true })).toEqual({ key: "client", down: false });
    expect(nextSort(name, { key: "client", down: false })).toEqual({ key: "client", down: true });
    expect(nextSort(visit, { key: "client", down: false })).toEqual({ key: "visit", down: true });
    expect(sortOptions([visit, name], words.list).map((o) => [o.value, o.label])).toEqual([
      ["-visit", "Visit, newest first"],
      ["visit", "Visit, oldest first"],
      ["client", "Individual, A to Z"],
      ["-client", "Individual, Z to A"],
    ]);
  });

  it("VISIT-33 only the column sorted by says so", () => {
    const head = (column: SortColumn) => renderToStaticMarkup(<Table><thead><tr><SortHead column={column} now={{ key: "visit", down: true }} start="-visit" at={at()} /></tr></thead></Table>);
    expect(head(visit)).toContain('aria-sort="descending"');
    expect(head(name)).not.toContain("aria-sort");
  });

  it("VISIT-33 the sort is in the bar's menu only: no tag and nothing to Clear", () => {
    const out = renderToStaticMarkup(<FilterBar {...at("sort=client")} words={words.bar} filters={[{ key: "sort", label: "Sort", icon: ChevronsUpDown, sort: true, start: "-visit", options: sortOptions([visit, name], words.list) }]} show="Show" />);
    expect(out).not.toContain("Individual, A to Z");
    expect(out).not.toContain(`>${words.bar.clear}<`);
  });

  it("VISIT-33 Usage sorts by a name or a number, and by result as it comes", () => {
    const row = (id: string, firstName: string, used: number): UsageLine => ({ id, client: { id, firstName, lastName: "X", uci: null }, service: { name: "S", code: "1", unit: "hour", kind: null }, who: "consultant", result: "on_track", gap: 0, staff: [], numbers: { authorized: 1, scheduled: 1, completed: 1, used, approved: 0 } });
    const rows = [row("1", "Cy", 5), row("2", "Al", 9), row("3", "Bo", 1)];
    const ids = (key: "client" | "used" | "result", down: boolean) => sortUsage(rows, { key, down }, (c) => c.firstName).map((r) => r.id).join("");
    expect([ids("client", false), ids("used", true), ids("result", false), ids("result", true)]).toEqual(["231", "213", "123", "321"]);
    expect(rows.map((r) => r.id).join("")).toBe("123");
  });
});

describe("VISIT-33 the foot of a list", () => {
  const foot = (total: number, page = 1, q = "") => renderToStaticMarkup(<ListFoot page={page} total={total} at={at(q)} turn={() => {}} words={words.list} />);
  it("VISIT-33 says which rows show; the size and the pages come only when there is more to see", () => {
    expect(foot(38, 4)).toContain("Showing 31–38 of 38");
    expect(foot(38, 1, "size=50")).toContain("Showing 1–38 of 38");
    expect(foot(38, 1, "size=50")).toContain(words.list.rowsFor);
    expect(foot(38, 1, "size=50")).not.toContain(`aria-label="${words.list.pages}"`);
    expect(foot(38)).toContain(`aria-label="${words.list.pages}"`);
    expect(foot(6)).not.toContain(words.list.rowsFor);
    expect(foot(0)).toBe("");
  });
});
