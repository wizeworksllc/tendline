// D-152, where things open, on the consultant app: adding and changing are
// modals over the page: Add visit and Change visit (SCHED-06), Ask the office
// (CONTENT-10), New message (MSG-01), time (TIME-01)
// and an incident (QA-01). Writing a note is long work and stays a page (VISIT-24).
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fieldWords } from "@tendline/i18n";

const url = (file: string) => new URL(`../${file}`, import.meta.url);
const read = (file: string) => readFileSync(url(file), "utf8");

const MODALS = ["conversations/new", "incidents/new", "incidents/[id]/edit", "library/questions/new", "time/new", "time/[id]/edit", "visits/[id]/change", "visits/new"];
const FORMS = ["components/visits/book-form.tsx", "components/visits/past-form.tsx", "app/visits/[id]/change/missed-form.tsx", "app/library/questions/new/ask-form.tsx", "app/conversations/new/start-form.tsx"];

describe("D-152 the consultant app's forms", () => {
  it.each(MODALS)("PLAT-08 D-152 /%s is a modal over the page it was pressed on", (path) => {
    expect(read(`app/${path}/page.tsx`)).toContain("<PageModal");
    expect(existsSync(url(`app/@modal/(.)${path}/page.tsx`))).toBe(true);
  });

  it.each(FORMS)("PLAT-08 D-152 %s ends with Cancel, then the main job, always in reach", (file) => {
    const form = read(file);
    const foot = form.slice(form.indexOf("<FormModalFoot"), form.indexOf("</FormModalFoot>"));
    expect(foot.indexOf("{t.cancel}")).toBeGreaterThan(0);
    expect(foot.indexOf("{t.cancel}")).toBeLessThan(foot.indexOf('color="primary"'));
    expect(form).toContain("useFormModal(");
  });

  it("VISIT-24 writing a note keeps a page of its own", () => {
    expect(read("app/notes/~/new/page.tsx")).toContain("<FormPage");
  });

  it("SCHED-06 D-169 Add visit asks what kind first, then who, when and where", () => {
    const form = read("components/visits/book-form.tsx");
    const order = ["{choice}\n", "<PickField", "<WhenFields", "<RepeatFields", "<PlaceFields", "<FormModalFoot"].map((x) => form.indexOf(x));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("D-131 the main jobs name what they do, in both languages", () => {
    for (const lang of ["en", "es"] as const) {
      const t = fieldWords(lang);
      expect(t.cancel).toBeTruthy();
      expect(t.questions.send.split(" ").length).toBe(2);
      for (const word of [t.book.kind, t.book.ahead, t.book.past]) expect(word).toBeTruthy();
    }
  });
});
