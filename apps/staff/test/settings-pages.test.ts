import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { calendarSyncWords, staffWords } from "@tendline/i18n";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(`${here}../${file}`, "utf8");

/** Every settings page with its own route, and the person's own pages. */
const pages = readdirSync(`${here}../app/settings`, { withFileTypes: true })
  .filter((e) => e.isDirectory() && e.name !== "[page]")
  .map((e) => e.name)
  .filter((name) => existsSync(`${here}../app/settings/${name}/page.tsx`));

/** Pages refitted to the index page standard (D-131), which keep their own heading rows. */
const OWN_HEADINGS = ["users", "audit-log"];

/** Step-by-step pages (D-174): the title, the step line and one card a step, never the settings sub-menu. */
const STEP_PAGES = ["import"];

/** D-132, the settings page standard (layout.md, Settings pages). */
describe("settings pages follow the settings standard (D-132)", () => {
  it("PLAT-07 D-132 every page sits in the settings frame or the person's own frame", () => {
    for (const name of pages.filter((p) => !STEP_PAGES.includes(p))) {
      const src = read(`app/settings/${name}/page.tsx`);
      expect(src.includes("<SettingsPage") || src.includes("<YouPage"), name).toBe(true);
    }
  });

  it("PLAT-08 PLAT-13 D-174 a step-by-step settings page uses the step parts, with the breadcrumb back to Settings", () => {
    const src = read("app/settings/import/import-wizard.tsx");
    for (const part of ["<WizardTitle", "<WizardSteps", "<WizardCard", "<WizardFoot", "<WizardProblems", "<WizardReview", "<WizardDone", "<Breadcrumb"]) expect(src).toContain(part);
    expect(src).toContain(`href="/settings"`);
  });

  it("PLAT-07 D-132 a page's sections use the shared section, never a heading row of their own", () => {
    for (const name of pages.filter((p) => !OWN_HEADINGS.includes(p))) {
      const src = read(`app/settings/${name}/page.tsx`);
      expect(src, name).not.toMatch(/<Heading level=\{2\}/);
      // The website page wraps its own editor parts (services, about, testimonials, ZIP codes, roles), which draw their headings.
      if (name !== "website") expect(src, name).not.toContain("<section aria-labelledby");
    }
  });

  it("PLAT-07 D-132 a section's button is small, and 44 px tall on a phone", () => {
    const section = read("../../packages/ui/src/components/settings-parts/settings-parts.tsx");
    expect(section).toContain('className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1"');
    for (const name of ["general", "branding", "mileage", "payroll-file", "record-retention", "supervision", "report-deadlines", "calendar-sync", "visit-verification"]) {
      const dialogs = read(`app/settings/${name}/dialogs.tsx`);
      expect(dialogs, name).not.toMatch(/trigger=\{<Button>/);
      expect(dialogs, name).toContain('size="sm" className="max-sm:min-h-11"');
    }
  });

  it("PLAT-07 D-132 value sections show the value with Edit at the heading, never a button in the row", () => {
    for (const name of ["supervision", "report-deadlines", "payroll-file", "record-retention", "calendar-sync"]) {
      const src = read(`app/settings/${name}/page.tsx`);
      expect(src, name).toContain("<Definitions");
      expect(src, name).toMatch(/<SettingsSection[^>]*actions=/);
    }
    // APPR-01, DASH-03: the first visits to review and the overdue hours are one section with one Edit.
    const verification = read("app/settings/visit-verification/page.tsx");
    expect(verification).toContain('<SettingsSection id="reviews" title={w.reviews} actions={<EditReviewsDialog rules={rules} />}>');
    expect(verification).not.toContain("EditFirstVisitsDialog");
  });

  it("PLAT-07 D-132 switches sit in one card, one row each, and save with a toast", () => {
    for (const name of ["general", "holidays", "mileage", "consultant-app", "visit-verification", "sidebar"]) {
      const src = read(`app/settings/${name}/page.tsx`);
      expect(src, name).toContain("<SwitchCard>");
      expect(src, name).not.toMatch(/<div className="py-4">\s*<RuleSwitch/);
    }
    const rule = read("components/settings/rule-switch.tsx");
    expect(rule).toContain("toast.add({");
    expect(rule).not.toMatch(/type="submit"/);
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).settings;
      expect(w.ruleOn("X")).toContain("X");
      expect(w.ruleOff("X")).toContain("X");
    }
  });

  it("PLAT-07 D-64 D-132 a list's Add is at its heading, and the whole row opens the item", () => {
    for (const [name, dialogs] of [
      ["time-kinds", "time-kinds/dialogs.tsx"],
      ["time-off-kinds", "time-off-kinds/dialogs.tsx"],
      ["holidays", "holidays/dialogs.tsx"],
      ["incident-kinds", "incident-kinds/kind-controls.tsx"],
      ["onboarding", "onboarding/step-controls.tsx"],
    ]) {
      const src = read(`app/settings/${name}/page.tsx`);
      expect(src, name).toContain("row-link-host");
      expect(src, name).not.toMatch(/<SettingsPage[^>]*actions=/);
      expect(read(`app/settings/${dialogs}`), name).toContain("<RowButton>");
    }
    const section = read("../../packages/ui/src/components/settings-parts/settings-parts.tsx");
    expect(section).toMatch(/<button type="button" \{\.\.\.props\} className="row-link /);
    // STAFF-06: onboarding and offboarding are two lists, not tabs.
    expect(read("app/settings/onboarding/page.tsx")).not.toContain("StatusTabs");
  });

  it("PLAT-07 D-132 the new headings and lines read in both languages", () => {
    for (const lang of ["en", "es"] as const) {
      const t = staffWords(lang);
      for (const word of [
        t.settings.on,
        t.settings.off,
        t.settings.mileage.paid,
        t.settings.mileage.flagWhere,
        t.settings.verification.reviews,
        t.settings.verification.editReviews,
        t.settings.verification.firstVisitsWhere,
        t.settings.verification.overdueWhere,
        t.settings.retention.yearsWhere,
        t.settings.retention.minorWhere,
        t.settings.payrollFile.setup,
        t.clinical.supervisionTarget.target,
        t.clinical.supervisionTarget.shareWhere,
        t.clinical.alerts.reminders,
        calendarSyncWords(lang).agency.staff,
      ]) {
        expect(word, lang).toBeTruthy();
      }
    }
    expect(staffWords("es").settings.mileage.paid).not.toBe(staffWords("en").settings.mileage.paid);
  });
});
