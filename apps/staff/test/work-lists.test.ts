import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { tabFilter, weekPeriod } from "../app/time/filters";

const read = (path: string) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

describe("work lists on the index page standard (D-131)", () => {
  it("QA-01 QA-05 D-131 shows Incidents by a Status filter, with Special reports as one of its choices", () => {
    const page = read("app/incidents/page.tsx");
    expect(page).not.toContain("StatusTabs");
    // The address keeps view, so links from the audit log and the field app still open the same list.
    expect(page).toContain('{ key: "view", label: t.shown, icon: "status", start: "waiting", resets: ["sort"], options: statuses }');
    expect(page).toContain('statuses.push({ value: "special", label: words.quality.special.tab, count: list.specialDue })');
    expect(page).toContain("<ListFoot");
    // D-159: the special reports to finish are the alert.
    expect(page).toContain('list: { href: "/incidents?view=special"');
  });

  it("CRISIS-02 CRISIS-05 D-131 shows Crisis calls by a Status filter, with the BCBA beside it", () => {
    const page = read("app/crisis/calls/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).not.toContain("BcbaFilter");
    expect(page).toContain('{ key: "view", label: w.shown, icon: "status", start: "open"');
    // Only for someone who sees every client.
    expect(page).toContain('...(pickBcba ? [{ key: "bcba", label: t.clients.field.bcba, icon: "staff" as const');
    expect(page).toContain("<ListFoot");
  });

  it("TASK-04 D-137 shows Tasks on the shared parts: one Show menu kept as ?tab=, Filters on Everyone's tasks only", () => {
    const screen = read("app/tasks/screen.tsx");
    expect(screen).not.toContain("StatusTabs");
    expect(screen).toContain('data-fill-screen=""');
    expect(screen).toContain("<TasksFrame");
    expect(screen).toContain("<IndexFilters");
    const filters = read("app/tasks/filters.ts");
    expect(filters).toContain('{ key: "tab", label: t.taskView.tabs, icon: "show", menu: true, start: "todo", resets: ["assignee", "client"], options: tabs }');
    expect(filters).toContain('{ key: "assignee", label: w.personFilter, icon: "staff" as const');
    expect(filters).toContain('{ key: "client", label: w.clientFilter, icon: "people" as const');
    // The words typed go to the API in a body, never into the address.
    expect(screen).not.toContain('"q"');
    expect(read("app/tasks/search-actions.ts")).toContain("/tasks/search");
  });

  it("TIME-01 TIME-03 EXP-05 D-159 shows Time and mileage with one bar: the lists as its menu, the week or month, and tiles that all open a list", () => {
    const page = read("app/time/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).toContain('list: { href: "/time?tab=approve"');
    for (const tab of ["team", "approve", "miles", "mine"]) {
      const src = read(`app/time/${tab}-tab.tsx`);
      expect(src, tab).toContain("<IndexFilters");
      expect(src, tab).toContain("tabFilter(waiting, lang)");
    }
    const week = { monday: "2026-12-14", first: "2026-11-30", current: "2026-12-21" };
    const words = { lang: "en", f: { dateShort: (d: string) => d } } as unknown as Parameters<typeof weekPeriod>[1]; // slop-ok: the two parts weekPeriod reads
    const period = weekPeriod(week, words);
    expect(period.before).toEqual({ week: "2026-12-07", open: "" });
    // This week is where the page starts, so it stays out of the address.
    expect(period.after).toEqual({ week: "", open: "" });
    expect(period.reset).toEqual({ week: "", open: "" });
    expect(weekPeriod({ ...week, monday: week.current }, words).after).toBeUndefined();
    expect(weekPeriod({ ...week, monday: week.first }, words).before).toBeUndefined();
    // To approve is not where the page starts, so its links name it.
    expect(tabFilter(4, "en")).toMatchObject({ start: "team", options: [{ value: "team" }, { value: "approve", count: 4 }, { value: "miles" }, { value: "mine" }] });
  });
});
