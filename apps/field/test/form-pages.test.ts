// D-131, the form page standard, on the consultant app: Book visits and
// Change visit (SCHED-06), New note (VISIT-24), Ask the office (CONTENT-10)
// and a new conversation (MSG-01). Read from the source.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fieldWords } from "@tendline/i18n";

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

const PAGES = ["app/schedule/new/page.tsx", "app/visits/[id]/change/page.tsx", "app/notes/new/page.tsx", "app/library/questions/new/page.tsx", "app/conversations/new/page.tsx"];
const FORMS = ["app/schedule/new/book-form.tsx", "app/visits/[id]/change/change-form.tsx", "app/library/questions/new/ask-form.tsx", "app/conversations/new/start-form.tsx"];

describe("D-131 the consultant app's form pages", () => {
  it("D-131 a form page has the breadcrumb, the task as its title in the bar, and one column", () => {
    const parts = read("components/record-parts.tsx");
    const frame = parts.slice(parts.indexOf("export function FormPage"));
    expect(frame).toContain("crumb={<PageCrumbs items={crumbs} />}");
    expect(frame).toContain("flex flex-col gap-page");
  });

  it.each(PAGES)("D-131 %s is a form page of one column", (file) => {
    const page = read(file);
    expect(page).toContain("<FormPage");
    expect(page).toContain("<FormColumn>");
    expect(page).not.toMatch(/<AppBar|md:gap-5/);
  });

  it.each(FORMS)("D-131 %s ends with Cancel, then the main job", (file) => {
    const form = read(file);
    const foot = form.slice(form.indexOf("<FormActions>"), form.indexOf("</FormActions>"));
    expect(foot.indexOf("{t.cancel}")).toBeGreaterThan(0);
    expect(foot.indexOf("{t.cancel}")).toBeLessThan(foot.indexOf('color="primary"'));
    expect(form).not.toContain("ActionFooter");
  });

  it("SCHED-06 Book visits asks who, when and where, each a section", () => {
    const form = read("app/schedule/new/book-form.tsx");
    const order = ["title={w.who}", "title={w.when}", "title={w.where}", "<FormActions>"].map((x) => form.indexOf(x));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(form).toContain("<FieldPair>");
  });

  it("SCHED-06 Change visit keeps cancelling the visit, which asks first", () => {
    expect(read("app/visits/[id]/change/page.tsx")).toContain("<CancelForm");
    expect(read("app/visits/[id]/change/cancel-form.tsx")).toContain("<ConsequenceDialog");
  });

  it("D-131 the main jobs name what they do, in both languages", () => {
    for (const lang of ["en", "es"] as const) {
      const t = fieldWords(lang);
      expect(t.cancel).toBeTruthy();
      expect(t.questions.send.split(" ").length).toBe(2);
      for (const word of [t.book.who, t.book.when, t.book.where]) expect(word).toBeTruthy();
    }
  });
});
