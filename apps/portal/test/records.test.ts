// D-131: the portal's record pages and form pages follow the record and form standards
// (docs/07-standards/layout.md), in the consultant app's frame: a record's bar holds only the way back and its
// RecordHeader is the one h1; a form page keeps the task as the bar's title. From 1024 px the breadcrumb.
// Read-the-source checks, as in apps/staff/test/homes.test.ts.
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
const MODALS = { "app/plans/[id]/change/page.tsx": "app/plans/[id]/change/change-form.tsx", "app/shifts/new/page.tsx": "app/shifts/new/shift-form.tsx", "app/shifts/[id]/change/page.tsx": "app/shifts/new/shift-form.tsx" };

describe("portal records and forms (D-131)", () => {
  it("PORTAL-02 PORTAL-04 CONTENT-02 each record is a RecordPage whose RecordHeader is the one h1, with a breadcrumb", () => {
    for (const [file, id] of Object.entries(RECORDS)) {
      const text = read(file);
      expect(text, file).toMatch(new RegExp(`<RecordPage\\s+titleId="${id}"`));
      expect(text, file).toMatch(new RegExp(`<RecordHeader\\s+titleId="${id}"`));
      expect(text, file).toContain("crumbs=");
      expect(text, file).not.toContain("<TopBar");
    }
    const parts = read("components/record-parts.tsx");
    expect(parts).toContain("<article aria-labelledby={titleId}");
    // The bar holds the way back and the language, never a heading.
    const bar = parts.slice(parts.indexOf("export function RecordBar"), parts.indexOf("export function RecordPage"));
    expect(bar).not.toMatch(/<Heading|<h1/);
    expect(bar).toContain("lg:hidden");
    for (const file of ["app/plans/[id]/page.tsx", "app/library/[id]/page.tsx", "app/training/[id]/page.tsx"]) expect(read(file), file).toContain("<RecordColumns");
  });

  it("PORTAL-03 PORTAL-04 D-152 asking for a change and a shift are modals, with Cancel then the main job at the foot", () => {
    for (const [page, form] of Object.entries(MODALS)) {
      expect(read(page), page).toContain("<PageModal");
      expect(read(page.replace("page.tsx", "layout.tsx")), page).toContain("<Behind");
      const text = read(form);
      expect(text, form).toContain("<FormModalFoot>");
      expect(text.indexOf("{t.cancel}"), form).toBeLessThan(text.indexOf("</FormModalFoot>"));
    }
  });

  it("PORTAL-03 signing a plan is long work, so it keeps a page of its own, with Cancel then the main job at its end", () => {
    expect(read("app/plans/[id]/sign/page.tsx")).toContain("<TopBar");
    const form = read("app/plans/[id]/sign/sign-form.tsx");
    expect(form).toContain("<FormActions>");
    expect(form).not.toContain("ActionFooter");
    expect(form.indexOf("{t.cancel}")).toBeLessThan(form.lastIndexOf("</FormActions>"));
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
    expect(read("app/shifts/shift-dialog.tsx")).toContain("<FormModal title={title} sub={lede} size=\"short\"");
    expect(read("app/shifts/new/shift-form.tsx")).not.toContain('variant="ghost" color="neutral">');
  });

  it("CRISIS-01 a crisis plan's calls lead the main column at every width", () => {
    const page = read("app/plans/[id]/page.tsx");
    const main = page.indexOf("main={");
    expect(page.indexOf("<CallForHelp", main)).toBeLessThan(page.indexOf('id="changes"', main));
  });
});
