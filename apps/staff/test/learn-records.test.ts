import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { staffWords } from "@tendline/i18n";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(`${here}../${file}`, "utf8");

/** D-131, the record page standard: breadcrumb, record header, then the main column and the side column. */
describe("office library and training records follow the record page standard (D-131)", () => {
  const records = ["app/library/[id]/page.tsx", "app/training/[id]/page.tsx"];

  it.each(records)("CONTENT-04 LMS-01 D-131 %s is an article with the shared breadcrumb, header and columns", (file) => {
    const page = read(file);
    expect(page).toMatch(/<article aria-labelledby="[a-z]+-title" className="flex flex-col gap-page">/);
    expect(page).toContain("<PageCrumbs");
    expect(page).toContain("<RecordHeader");
    expect(page).toContain("<RecordColumns");
    expect(page).not.toContain("<Breadcrumb>");
    expect(page).not.toContain("<header");
  });

  it("CONTENT-04 D-131 an article's header holds three buttons at most; See who read is the link at Details", () => {
    const page = read("app/library/[id]/page.tsx");
    const header = page.slice(page.indexOf("<RecordHeader"), page.indexOf("<RecordColumns"));
    expect(header).not.toContain("/confirmations");
    expect(page).toMatch(/<RecordSection id="details-title" title=\{w\.details\} all=\{item\.liveVersion !== null \? \{ href: `\/library\/\$\{id\}\/confirmations`, label: w\.whoRead \}/);
  });

  it("LMS-01 D-131 D-161 Who has it is a list: ten a page, sorted by its column names, with the search bar once there is a second page", () => {
    const page = read("app/training/[id]/page.tsx");
    expect(page).toMatch(/<RecordSection\s+id="people-title"\s+title=\{t\.whoHasIt\}\s+card=\{false\}/);
    expect(page).toContain("people.length > ONE_PAGE ? <IndexFilters");
    expect(page).toContain("<ListRows");
    expect(page).toContain("<SortHead");
    expect(page).toContain("side={<Lessons course={course} say={say} />}");
  });

  it("LMS-02 D-131 My training's trail is plain text, not a link, when it opens the only course", () => {
    expect(read("app/my-training/[id]/page.tsx")).toContain('<PageCrumbs items={[{ label: mine.title, ...(many ? { href: "/my-training" } : {}) }, { label: title }]} />');
  });
});

/** D-131, the form page standard: one column of sections, no header buttons, Cancel then the main job at the bottom right. */
describe("the crisis call is a form page (D-131)", () => {
  it("CRISIS-02 D-131 the call form is three sections with Cancel then End and save at the bottom right", () => {
    const form = read("app/crisis/call-form.tsx");
    expect(form).toContain("<FormColumn>");
    expect(form.match(/<FormSection /g)).toHaveLength(3);
    expect(form).toMatch(/<FormActions>\s*<Link href="\/crisis" className="btn btn-ghost">\{t\.common\.cancel\}<\/Link>\s*<Button type="submit" color="primary"/);
    const page = read("app/crisis/new/page.tsx");
    expect(page).not.toContain('className="btn">{w.change}');
    expect(page).toContain('<Link href="/crisis/new" className="link font-semibold">{w.change}</Link>');
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).office.crisis.call;
      for (const title of [w.callPart, w.situationPart, w.afterPart]) expect(title.length).toBeGreaterThan(0);
    }
  });
});

/** D-131: a confirm's buttons name the outcomes, never Cancel; a dialog's main job names what it does. */
describe("library and report buttons name the outcome (D-131)", () => {
  it.each(["en", "es"] as const)("CONTENT-04 DASH-05 D-131 %s: the reminder confirm and the report email dialog", (lang) => {
    const w = staffWords(lang).office;
    expect(read("app/library/buttons.tsx")).toContain("cancelLabel={w.notYet}");
    expect(w.reports.schedule.save.split(" ").length).toBeGreaterThan(1);
  });
});
