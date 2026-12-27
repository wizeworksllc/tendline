// D-132, the home page and settings standards, on the consultant app: Today
// (VISIT-01) and the person's own settings pages (PLAT-01, STAFF-05, STAFF-06,
// SCHED-03, VISIT-11, CAL-02). Synthetic data only.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHECKLIST_WHO, type ChecklistItem, type StaffChecklists } from "@tendline/contracts";
import { fieldWords } from "@tendline/i18n";
import { reportHref } from "@/lib/incidents";
import { docState, settingsAttention, settingsPages } from "@/lib/settings-pages";

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

describe("D-132 Today is a home", () => {
  const page = read("app/page.tsx");

  it("VISIT-01 D-132 has its parts in the standard's order: To do, the stop to act on, the numbers, the panels", () => {
    const order = ["<TodayTodo", "<TopCard", "<StatStrip", "<HomePanels"].map((part) => page.indexOf(part));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(page).toContain('className={`${PAGE} @container flex flex-col gap-page');
  });

  it("D-132 has no filters, search or tables, and each panel with its own data loads on its own", () => {
    for (const no of ["<Table", "SearchInput", "IndexFilters", "ListToolbar"]) expect(page).not.toContain(no);
    expect(page.match(/<Suspense fallback=/g)?.length).toBe(4);
    expect(read("components/today/panels.tsx")).not.toMatch(/<Card\b/);
  });

  it("VISIT-01 D-132 keeps Check in, Report incident and Log time", () => {
    expect(page).toContain("<Link href={reportHref()} scroll={false} />");
    expect(reportHref()).toBe("/incidents/new");
    expect(page).toContain('href="/time"');
    expect(read("components/today/top-card.tsx")).toContain("/check-in");
  });

  it("D-132 the new words read in both languages", () => {
    for (const lang of ["en", "es"] as const) {
      const t = fieldWords(lang);
      expect(t.homeParts.todo).toBeTruthy();
      expect(t.home.fixLog("KH")).toContain("KH");
      expect(t.home.submitLog("KH")).toContain("KH");
      expect(t.home.andSessions(2)).toContain("2");
      for (const word of [t.home.fix, t.home.finish, t.home.openTask, t.home.numbers, t.home.visitsToday, t.home.milesWeek, t.home.onCall]) expect(word).toBeTruthy();
    }
  });
});

describe("D-132 the consultant's settings follow the settings standard", () => {
  const PAGES = ["profile", "hours", "language", "security", "calendar"];

  it("PLAT-01 D-132 every page sits in the settings frame: breadcrumb, menu from 1024 px, sections gap-7 apart", () => {
    for (const name of PAGES) {
      const src = read(`app/settings/${name}/page.tsx`);
      expect(src, name).toContain(`<SettingsPage current="${name}"`);
      expect(src, name).not.toContain("<AppBar");
      expect(src, name).not.toMatch(/<Heading level=\{2\}/);
    }
    const frame = read("components/settings-page.tsx");
    expect(frame).toContain("<Breadcrumb>");
    expect(frame).toContain("lg:w-[220px]");
    expect(frame).toContain("gap-7");
  });

  it("PLAT-01 D-104 the pages are the same everywhere, My calendar only with the add-on", () => {
    const t = fieldWords("en");
    expect(settingsPages("en", t, false).map((p) => p.id)).toEqual(["profile", "hours", "language", "security"]);
    expect(settingsPages("en", t, true).map((p) => [p.id, p.group])).toEqual([
      ["profile", "you"],
      ["hours", "you"],
      ["language", "app"],
      ["security", "app"],
      ["calendar", "app"],
    ]);
    expect(read("app/layout.tsx")).toContain("settingsPages(lang, t, Boolean(calendar))");
  });

  it("STAFF-05 a document is expired past its day, expiring within 30 days, and has no state when it never runs out", () => {
    expect([-1, 0, 30, 31, null].map((daysLeft) => docState({ daysLeft }))).toEqual(["expired", "expiring", "expiring", "current", null]);
  });

  it("STAFF-05 STAFF-06 D-132 Needs a look counts the person's own steps left and documents to renew", () => {
    const step = (id: string, canTick: boolean, done: ChecklistItem["done"] = null): ChecklistItem => ({ id, title: `Step ${id}`, who: CHECKLIST_WHO[0], done, canTick });
    const checklists: StaffChecklists = {
      lists: [{ list: "onboarding", givenOn: "2026-12-01", done: 1, items: [step("a", true), step("b", false), step("c", true, { at: "2026-12-01T10:00:00Z", by: null })] }],
      canGive: [],
    };
    expect(settingsAttention([{ daysLeft: -3 }, { daysLeft: 12 }, { daysLeft: 200 }], checklists).map((x) => [x.key, x.count, x.href])).toEqual([
      ["steps", 1, "/settings/profile#steps"],
      ["expired", 1, "/settings/profile#documents"],
      ["expiring", 1, "/settings/profile#documents"],
    ]);
    expect(settingsAttention([], { lists: [], canGive: [] })).toEqual([]);
  });

  it("STAFF-01 D-132 a choice saves at once and says so in a toast", () => {
    const src = read("app/settings/language/language-setting.tsx");
    expect(src).toContain('toast.add({ title: t.me.titleFormSaved, type: "success" })');
    expect(src).not.toMatch(/type="submit"/);
    for (const lang of ["en", "es"] as const) {
      const w = fieldWords(lang).settings;
      expect(w.stepsLeft(2)).toContain("2");
      expect(w.docsExpired(1)).toBeTruthy();
      expect(w.docsExpiring(3)).toContain("3");
      for (const word of [w.all, w.attention, w.openProfile, w.toSignIn, w.inDirectory, w.onPortal, w.signIn, w.twoStep, w.on, w.groups.you, w.groups.app, fieldWords(lang).me.titleFormSaved]) expect(word).toBeTruthy();
    }
  });
});
