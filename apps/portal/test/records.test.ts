// D-131: the portal's record pages and form pages follow the record and form standards
// (docs/07-standards/layout.md). The title stays in the top bar (the phone apps' rule); from 1024 px the
// breadcrumb takes the place of "‹ Back". Read-the-source checks, as in apps/staff/test/homes.test.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { portalWords } from "@tendline/i18n";

const app = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const read = (path: string) => readFileSync(join(app, path), "utf8");

const RECORDS = {
  "app/plans/[id]/page.tsx": "plan-title",
  "app/shifts/[id]/page.tsx": "shift-title",
  "app/library/[id]/page.tsx": "item-title",
  "app/training/[id]/page.tsx": "course-title",
};
const FORMS = ["app/plans/[id]/change/page.tsx", "app/plans/[id]/sign/page.tsx", "app/shifts/new/page.tsx", "app/shifts/[id]/change/page.tsx"];

describe("portal records and forms (D-131)", () => {
  it("PORTAL-02 PORTAL-04 CONTENT-02 each record is an article named by the bar's title, with a breadcrumb", () => {
    for (const [file, id] of Object.entries(RECORDS)) {
      const text = read(file);
      expect(text, file).toContain(`titleId="${id}"`);
      expect(text, file).toContain(`<article aria-labelledby="${id}"`);
      expect(text, file).toContain("crumbs=");
    }
    for (const file of ["app/plans/[id]/page.tsx", "app/library/[id]/page.tsx", "app/training/[id]/page.tsx"]) expect(read(file), file).toContain("<RecordColumns");
  });

  it("PORTAL-03 PORTAL-04 each form page is one column with Cancel then the main job at its end, not a fixed bar", () => {
    for (const file of FORMS) {
      const text = read(file);
      expect(text, file).toContain("crumbs=");
    }
    for (const file of ["app/plans/[id]/change/page.tsx", "app/shifts/new/page.tsx", "app/shifts/[id]/change/page.tsx"]) expect(read(file), file).toContain("<FormColumn>");
    for (const file of ["app/plans/[id]/change/change-form.tsx", "app/plans/[id]/sign/sign-form.tsx", "app/shifts/new/shift-form.tsx"]) {
      const text = read(file);
      expect(text, file).toContain("<FormActions>");
      expect(text, file).not.toContain("ActionFooter");
      expect(text.indexOf("{t.cancel}"), file).toBeLessThan(text.lastIndexOf("</FormActions>"));
    }
  });

  it("PORTAL-03 signing is one column: what they agree to, what changed, then the signature, never a side panel", () => {
    const form = read("app/plans/[id]/sign/sign-form.tsx");
    expect(form).not.toContain("<aside");
    expect(form.indexOf("t.agreeTitle")).toBeLessThan(form.indexOf("t.changesTitle"));
    expect(form.indexOf("t.changesTitle")).toBeLessThan(form.indexOf("t.signSection"));
  });

  it("PORTAL-04 a shift's Remove waits behind More and still asks first", () => {
    const actions = read("app/shifts/[id]/shift-actions.tsx");
    expect(actions).toContain("<MoreMenu label={t.more}");
    expect(actions).toContain("danger: true");
    expect(actions).toContain("<ConsequenceDialog");
    for (const lang of ["en", "es"] as const) expect(portalWords(lang).removeShiftMenu.endsWith("…")).toBe(true);
  });

  it("PLAT-08 the portal's shift dialog is 460 px and its Cancel is a plain button", () => {
    expect(read("app/shifts/shift-dialog.tsx")).toContain('className="w-full max-w-[460px]"');
    expect(read("app/shifts/new/shift-form.tsx")).not.toContain('variant="ghost" color="neutral">');
  });

  it("CRISIS-01 a crisis plan's calls lead the main column at every width", () => {
    const page = read("app/plans/[id]/page.tsx");
    const main = page.indexOf("main={");
    expect(page.indexOf("<CallForHelp", main)).toBeLessThan(page.indexOf('id="changes"', main));
  });
});
