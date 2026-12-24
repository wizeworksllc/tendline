// The consultant app's work lists on the index page standard (D-131): filters, not tabs.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MY_LIBRARY_KINDS, MY_NOTE_FILTERS, MY_NOTICE_FILTERS, MY_TRAINING_FILTERS } from "@tendline/contracts";
import { fieldWords, terms } from "@tendline/i18n";

const read = (path: string) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");
const LANGS = ["en", "es"] as const;

describe("consultant work lists on the index page standard (D-131)", () => {
  it("TASK-04 D-131 shows My tasks by one Which tasks filter, kept as ?tab=, with the open task beside the list", () => {
    const screen = read("components/tasks/tasks-screen.tsx");
    expect(screen).not.toContain("LinkTabs");
    expect(screen).toContain('path="/tasks"');
    expect(screen).toContain('key: "tab"');
    // A task's own address has no tab: the select shows the one the task is on.
    expect(screen).toContain('start: asked ? "todo" : tab');
    expect(screen).toContain("<TaskPanel");
    expect(screen).toContain("<Pager");
  });

  it("VISIT-19 D-131 shows Service logs by a Status and a service filter, D-148 on All, and no name in the address", () => {
    const screen = read("components/service-logs/logs-table.tsx");
    expect(screen).not.toContain("LinkTabs");
    expect(screen).not.toContain("ClientFilter");
    expect(screen).toContain('path="/service-logs"');
    expect(screen).toContain('{ key: "view", label: w.views, place: "row", start: "all", resets: ["page"]');
    expect(screen).toContain('{ key: "service", label: w.service, place: "wide", resets: ["page"], options: [{ value: "", label: w.allServices }');
    // The words typed go to the API in a body, never into the address.
    expect(screen).toContain("findMyLogs({ q: words");
    expect(screen).toContain("const name = clientName(v.client)");
    for (const lang of LANGS) expect(fieldWords(lang).serviceLogs.filtersTitle.length).toBeGreaterThan(0);
  });

  it("QA-01 QA-02 D-131 shows Incidents by a Status filter and an individual, and a change closes the open incident", () => {
    const screen = read("components/incidents/incidents-screen.tsx");
    expect(screen).not.toContain("LinkTabs");
    expect(screen).not.toContain("ClientFilter");
    expect(screen).toContain('path="/incidents"');
    expect(screen).toContain('key: "view"');
    expect(screen).toContain('start: "waiting"');
    expect(screen).toContain('resets: ["open", "report", "about", "page"]');
    // D-151: the list is a table, and an open incident is a page of its own at every width.
    expect(read("components/incidents/incident-list.tsx")).toContain("<Table");
    expect(screen).not.toContain("xl:hidden");
    expect(screen).toContain('{ key: "client", label: w.individual, place: "wide" as const');
    for (const lang of LANGS) expect(fieldWords(lang).incidents.filtersTitle.length).toBeGreaterThan(0);
  });

  it("PLAT-04 D-131 shows Notices by one filter, Unread or All, kept as ?tab=all, with Mark all read in its row", () => {
    const page = read("app/notifications/page.tsx");
    expect(page).not.toContain("LinkTabs");
    expect(page).toContain('path="/notifications"');
    expect(page).toContain('key: "tab"');
    expect(page).toContain('start: "unread"');
    expect(page).toMatch(/<IndexFilters[\s\S]*readAllNotices[\s\S]*<\/IndexFilters>/);
    expect([...MY_NOTICE_FILTERS]).toEqual(["all", "unread"]);
  });

  it("VISIT-24 D-131 shows Individual notes by a Which notes filter, kept as ?status=", () => {
    const page = read("app/notes/notes-table.tsx");
    expect(page).toContain('path="/notes"');
    // The words typed go to the API in a body, never into the address.
    expect(page).toContain("findMyNotes({ q: words");
    expect(page).toContain('{ key: "status", label: w.shown, place: "row", start: "all"');
    for (const lang of LANGS) {
      const w = fieldWords(lang).notes;
      for (const x of MY_NOTE_FILTERS) expect(w.filter[x].length).toBeGreaterThan(0);
      expect(w.noDrafts.length).toBeGreaterThan(0);
    }
  });

  it("LMS-02 D-131 shows My training by a Which courses filter over the course cards", () => {
    const page = read("app/training/page.tsx");
    expect(page).toContain('path="/training"');
    expect(page).toContain('key: "status"');
    expect(page).toContain("<CourseCard");
    for (const lang of LANGS) {
      const w = fieldWords(lang).training;
      for (const x of MY_TRAINING_FILTERS) expect(w.filter[x].length).toBeGreaterThan(0);
      expect(w.noneIn.open.length).toBeGreaterThan(0);
      expect(w.noneInText.done.length).toBeGreaterThan(0);
    }
  });

  it("CONTENT-02 CONTENT-05 D-131 filters News and library on the phone, so the copy kept for no signal still filters", () => {
    const shelves = read("app/library/shelves.tsx");
    expect(shelves).toContain('path="/library"');
    expect(shelves).toContain('key: "kind"');
    // The kind changes the address in place: no server round trip, which would fail with no signal.
    expect(shelves).toContain('window.history.replaceState(null, "", href)');
    // The search words stay in the page.
    expect(shelves).toContain('type="search"');
    expect(shelves).not.toContain('name="q"');
    expect(read("app/library/page.tsx")).toContain("<Shelves");
    for (const lang of LANGS) for (const x of MY_LIBRARY_KINDS) expect(terms(lang).contentView[x].length).toBeGreaterThan(0);
  });
});
