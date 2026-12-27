import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";

// D-131: the individual's record follows the record page standard; its long forms are pages, its confirms say what changes.
const app = new URL("../app/individuals/", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, app), "utf8");

describe("the individual's record (CLIENT-01, D-131)", () => {
  const layout = read("[id]/(record)/layout.tsx");

  it("CLIENT-01 the frame is the shared breadcrumb and record header", () => {
    expect(layout).toMatch(/<PageCrumbs items=\{\[\{ label: t\.clients\.list\.title, href: "\/individuals" \}, \{ label: name \}\]\} \/>/);
    expect(layout).toContain("<RecordHeader");
    expect(layout).not.toContain("<Breadcrumb>");
    expect(layout).not.toMatch(/<header\b/);
  });

  it("CLIENT-01 VISIT-30 the header is Set up, Add service log, then More; Edit, Schedule visit, the status and the pin wait behind More", () => {
    const actions = layout.slice(layout.indexOf("actions={"), layout.indexOf("<ClientTabs"));
    const order = ["<SetUp", "<AddLogLink", "<ClientRecordMenu"].map((x) => actions.indexOf(x));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(actions).toMatch(/links=\{\[\.\.\.\(editInMenu \? \[\{ label: t\.common\.edit, href: editHref \}\] : \[\]\), .*scheduleHref\(\{ client: client\.id \}\)/);
    expect(layout).not.toContain("<StatusMenu");
    const menu = read("[id]/record-menu.tsx");
    expect(menu).toMatch(/label: w\.discharge, onSelect: \(\) => setDischarging\(true\), danger: true/);
    // Discharge is the last item, so it shows last and in red.
    expect(menu.lastIndexOf("w.discharge,")).toBeGreaterThan(menu.lastIndexOf("w.putOnHold"));
  });

  it("CLIENT-01 the tabs and the forms are separate route groups, so a form is a modal over any page, not only the record", () => {
    for (const page of ["page.tsx", "visits/page.tsx", "coming-visits/page.tsx", "profile/page.tsx", "goals/[goalId]/page.tsx"]) expect(existsSync(new URL(`[id]/(record)/${page}`, app))).toBe(true);
    for (const page of ["profile/edit", "authorizations/new", "contacts/new", "contacts/[contactId]/edit", "goals/new", "goals/[goalId]/edit"]) {
      const source = read(`[id]/(forms)/${page}/page.tsx`);
      expect(source).toContain("<FormFrame");
    }
    expect(read("[id]/(forms)/form-frame.tsx")).toContain("<PageModal");
  });

  it("CLIENT-09 AUTH-01 GOAL-01 the record's forms are modals with their own addresses (D-152)", () => {
    const forms = read("[id]/forms.tsx");
    for (const form of ["ProfileForm", "AuthorizationForm", "ContactForm", "GoalForm"]) expect(forms).toContain(`export function ${form}`);
    expect(forms.match(/<PageForm\b/g)).toHaveLength(4);
    expect(read("dialogs.tsx")).not.toMatch(/EditProfileDialog|AddAuthorizationDialog/);
    expect(read("[id]/people-dialogs.tsx")).not.toContain("ContactDialog");
    expect(read("[id]/(record)/goals/goal-dialogs.tsx")).not.toMatch(/AddGoalDialog|EditGoalDialog/);
  });

  it("CLIENT-06 VISIT-03 GOAL-01 RPT-01 a confirm is a ConsequenceDialog, never a form with no fields", () => {
    for (const file of ["dialogs.tsx", "[id]/record-menu.tsx", "[id]/(record)/goals/goal-dialogs.tsx", "[id]/(record)/plans/report-deadline-dialogs.tsx"]) {
      expect(read(file)).toContain("<ConfirmButton");
      expect(read(file)).not.toContain("{() => null}");
    }
  });

  it("GOAL-01 RPT-01 a dialog's button names its job, never Save alone", () => {
    for (const file of ["[id]/(record)/plans/report-deadline-dialogs.tsx", "[id]/forms.tsx", "[id]/(record)/goals/goal-dialogs.tsx"]) {
      expect(read(file)).not.toContain("submitLabel={t.common.save}");
    }
  });

  it("CLIENT-06 GOAL-01 RPT-01 confirm buttons name the outcome in one to three words, in both languages", () => {
    for (const lang of ["en", "es"] as const) {
      const t = staffWords(lang);
      const labels = [
        t.clients.dialogs.dischargeSubmit, t.clients.dialogs.dischargeKeep, t.clients.record.removePlace, t.clients.record.removePlaceKeep,
        t.clinical.goals.pause, t.clinical.goals.pauseKeep, t.clinical.goals.met, t.clinical.goals.metKeep, t.clinical.goals.resume, t.clinical.goals.resumeKeep,
        t.clinical.schedules.stopButton, t.clinical.schedules.stopKeep,
      ];
      for (const label of labels) {
        expect(label.split(/\s+/).length).toBeLessThanOrEqual(3);
        expect(label).not.toMatch(/^(Yes|No|OK|Sí)$/);
      }
    }
  });
});
