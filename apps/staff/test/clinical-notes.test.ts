// VISIT-36 (D-169): Clinical notes in the office app: a list on the index page standard, a note in the side panel,
// and the form that writes one in a modal. Nobody approves a note, so nothing here says so.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { IndividualNoteDraft, IndividualNotePage, NoteField } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import { startOfDraft, startOfVisit } from "@/components/notes/start";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(`${here}../${file}`, "utf8");

const fields: NoteField[] = [{ key: "what", label: "What happened", kind: "long_text", required: true }];
const template = { id: "t1", service: "consulting", name: "Session note", version: 2, fields } as IndividualNoteDraft["template"];
const client = { id: "c1", firstName: "Ana", lastName: "Fixture" };

describe("clinical notes in the office app (VISIT-36)", () => {
  it("VISIT-36 starts every filter with All or Everyone, and never says a note is approved", () => {
    for (const lang of ["en", "es"] as const) {
      const w = staffWords(lang).clinicalNotes;
      expect(Object.keys(w.filter)[0]).toBe("all");
      expect(JSON.stringify(w)).not.toMatch(/approved|aprobad/i);
    }
    expect(read("app/notes/page.tsx")).toContain('{ value: "", label: w.everyone }');
    expect(read("components/note-read.tsx")).not.toMatch(/visitStatus|status\.approved/);
  });

  it("VISIT-36 D-152 shows a note in the side panel and writes one in a modal, both over the page they were pressed on", () => {
    expect(read("app/notes/[id]/page.tsx")).toContain("<NoteRead");
    for (const page of ["app/notes/new/page.tsx", "app/notes/[id]/edit/page.tsx"]) expect(read(page)).toContain("<PageModal");
    expect(read("app/@panel/(.)notes/[id]/page.tsx")).toContain("@/app/notes/[id]/page");
    expect(read("app/@modal/(.)notes/new/page.tsx")).toContain("@/app/notes/new/page");
    expect(read("app/@modal/(.)notes/[id]/edit/page.tsx")).toContain("@/app/notes/[id]/edit/page");
  });

  it("VISIT-36 finds notes in the request's body, never in an address", () => {
    expect(read("app/notes/actions.ts")).toContain('api("/notes/search", { method: "POST"');
  });

  it("VISIT-24 starts the form from a draft with its answers", () => {
    const draft = { id: "n1", client, visitId: null, template, behaviors: ["Hitting"], steps: [], lock: null, note: { answers: { what: "Called." } } } as unknown as IndividualNoteDraft; // slop-ok: only what the form reads
    expect(startOfDraft(draft)).toMatchObject({ id: "n1", visitId: null, client, template: { id: "t1", version: 2 }, behaviors: ["Hitting"], answers: { what: "Called." } });
    expect(startOfDraft({ ...draft, id: null, note: null })).toMatchObject({ id: null, answers: {} });
  });

  it("VISIT-07 starts a visit's note on its service's template, and not once it is submitted", () => {
    const page = { visit: { id: "v1", client }, template, note: null, behaviors: [], steps: [], lock: null } as unknown as IndividualNotePage; // slop-ok: only what the form reads
    expect(startOfVisit(page)).toMatchObject({ id: null, visitId: "v1", client, answers: {} });
    expect(startOfVisit({ ...page, lock: "submitted" })).toBeNull();
    expect(startOfVisit({ ...page, template: null })).toBeNull();
  });
});
