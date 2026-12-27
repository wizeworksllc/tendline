// D-131: the console's record pages and dialogs follow the record, form and overlay standards
// (docs/07-standards/layout.md, components.md). Read-the-source checks, as in apps/staff/test/homes.test.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { consoleWords } from "@tendline/i18n";

const app = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const read = (path: string) => readFileSync(join(app, path), "utf8");

describe("console records (D-131)", () => {
  it("TEN-06 TEN-07 the tenant is a record: breadcrumb, header with its mark and state, main and side columns", () => {
    const page = read("app/tenants/[slug]/page.tsx");
    expect(page).toContain('<article aria-labelledby="tenant-name"');
    expect(page).toContain("<PageCrumbs");
    expect(page).toContain('<RecordHeader\n        titleId="tenant-name"');
    expect(page).toContain("<RecordColumns");
    expect(page).not.toContain("PageHeader");
    // Status leads the main column: a request may be waiting on this operator.
    expect(page.indexOf('id="status"')).toBeLessThan(page.indexOf('id="domains"'));
    expect(page.indexOf('id="domains"')).toBeLessThan(page.indexOf("side={"));
  });

  it("TEN-06 suspend and resume are behind More, last in the header, and still ask a second operator", () => {
    const page = read("app/tenants/[slug]/page.tsx");
    const parts = read("app/tenants/[slug]/parts.tsx");
    expect(page).toContain("{canAsk && <TenantMore tenant={tenant} />}");
    expect(parts).toContain("<MoreMenu label={consoleWords.more}");
    expect(parts).toContain("action={askFor}");
    expect(consoleWords.tenant.suspend.endsWith("…")).toBe(true);
  });

  it("TEN-08 keeps the add-on switches: each saves at once, and off asks first", () => {
    const parts = read("app/tenants/[slug]/parts.tsx");
    expect(read("app/tenants/[slug]/page.tsx")).toContain("<FlagSwitch");
    expect(parts).toContain("onCheckedChange={(next) => (next ? save(true) : setAsking(true))}");
  });

  it("LMS-10 LMS-11 a course is a record: breadcrumb, header, agencies beside its summary, lessons and who takes it", () => {
    const page = read("app/training/[id]/page.tsx");
    expect(page).toContain('<article aria-labelledby="course-title"');
    expect(page).toContain("<PageCrumbs");
    expect(page).toContain("<RecordColumns");
    for (const id of ["agencies", "about", "lessons", "who"]) expect(page).toContain(`id="${id}"`);
  });

  it("D-161 a record's tables sort by their columns: a course's agencies and an agency's past requests", () => {
    const course = read("app/training/[id]/page.tsx");
    for (const key of ["name", "sent", "finished"]) expect(course).toContain(`{head("${key}")}`);
    expect(course).toContain("<ListFoot page={at}");
    const past = read("app/tenants/[slug]/requests.tsx");
    for (const key of ["asked", "kind", "by", "state"]) expect(past).toContain(`{head("${key}")}`);
    expect(read("app/tenants/[slug]/page.tsx")).toContain("<PastRequests items={past}");
  });

  it("PLAT-08 a dialog is 460 px, names the thing under its title, opens on its first field and asks before it drops typing", () => {
    for (const file of ["components/form-dialog.tsx", "app/training/reach-dialog.tsx"]) {
      const text = read(file);
      expect(text).toContain('className="w-full max-w-[460px]"');
      expect(text).toContain("initialFocus={firstField(");
      expect(text).toContain("w.discardAsk");
      expect(text).not.toContain('variant="ghost" color="neutral">');
    }
    expect(consoleWords.dialog.discardAsk).toBe("Discard changes?");
  });

  it("PLAT-08 a dialog's main job says what it does, never Save alone", () => {
    expect(consoleWords.tenant.save).toBe("Save changes");
    expect(consoleWords.training.reach.save).toBe("Save changes");
    expect(read("app/tenants/[slug]/parts.tsx")).not.toMatch(/submitLabel="Save"/);
  });
});
