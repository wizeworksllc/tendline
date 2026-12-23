import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";

const read = (path: string) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

describe("work lists on the index page standard (D-131)", () => {
  it("QA-01 QA-05 D-131 shows Incidents by a Status filter, with Special reports as one of its choices", () => {
    const page = read("app/incidents/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).toContain('<IndexFilters path="/incidents"');
    // The address keeps view, so links from the audit log and the field app still open the same list.
    expect(page).toContain('{ key: "view", label: t.shown, place: "row", start: "waiting", options: statuses }');
    expect(page).toContain('statuses.push({ value: "special", label: words.quality.special.tab, count: list.specialDue })');
    expect(page).toContain("<Pager");
  });

  it("CRISIS-02 CRISIS-05 D-131 shows Crisis calls by a Status filter, with the BCBA beside it", () => {
    const page = read("app/crisis/calls/page.tsx");
    expect(page).not.toContain("StatusTabs");
    expect(page).not.toContain("BcbaFilter");
    expect(page).toContain('path="/crisis/calls"');
    expect(page).toContain('{ key: "view", label: w.shown, place: "row", start: "open"');
    // Only for someone who sees every client; on a laptop it sits in the row, below 80rem in the Filters panel.
    expect(page).toContain('...(pickBcba ? [{ key: "bcba", label: t.clients.field.bcba, place: "wide" as const');
    for (const lang of ["en", "es"] as const) expect(staffWords(lang).office.crisis.calls.filtersTitle.length).toBeGreaterThan(0);
  });

  it("TASK-04 D-137 shows Tasks on the shared parts: one Show menu kept as ?tab=, Filters on Everyone's tasks only", () => {
    const screen = read("app/tasks/screen.tsx");
    expect(screen).not.toContain("StatusTabs");
    expect(screen).toContain('data-fill-screen=""');
    expect(screen).toContain("<TasksFrame");
    expect(screen).toContain("<TaskFilters");
    expect(screen).toContain("taskRows(list.items");
    const filters = read("app/tasks/filters.tsx");
    expect(filters).toContain('<IndexFilters\n      path="/tasks"');
    expect(filters).toContain('{ key: "tab", label: words.taskView.tabs, place: "row", start: "todo", resets: ["assignee", "client"], options: tabs }');
    expect(filters).toContain('{ key: "assignee", label: t.personFilter, place: "panel" as const');
    expect(filters).toContain('{ key: "client", label: t.clientFilter, place: "panel" as const');
    // The find box filters the page in the browser: a search word never goes in the address.
    expect(screen).not.toContain('"q"');
    for (const lang of ["en", "es"] as const) expect(staffWords(lang).work.tasks.filtersTitle.length).toBeGreaterThan(0);
  });

});
