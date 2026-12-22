import { describe, expect, it } from "vitest";
import type { NoteField } from "@tendline/contracts";
import { answered, compact, progress } from "@/lib/note";

const fields: NoteField[] = [
  { key: "where", label: "Where", kind: "choice", required: true, options: ["Home", "School"] },
  { key: "what", label: "What happened", kind: "long_text", required: true },
  { key: "next", label: "Next steps", kind: "long_text", required: false },
  { key: "seen", label: "Behaviors", kind: "behaviors", required: true },
];

describe("individual note form (VISIT-07)", () => {
  it("VISIT-07 counts only real answers to required fields", () => {
    const plan = { behaviors: ["Elopement"], steps: [] };
    expect(progress(fields, {}, plan)).toEqual({ done: 0, of: 3 });
    expect(progress(fields, { where: "Home", what: "   ", next: "Call mom" }, plan)).toEqual({ done: 1, of: 3 });
    // #081: an empty list is only saved by "None of these happened", which answers the field.
    expect(progress(fields, { where: "Home", what: "   ", seen: [], next: "Call mom" }, plan)).toEqual({ done: 2, of: 3 });
    expect(progress(fields, { where: "Home", what: "Calm by 8:40.", seen: ["Elopement"] }, plan)).toEqual({ done: 3, of: 3 });
  });

  it("VISIT-07 does not count an answer that is too short to submit", () => {
    const long: NoteField[] = [{ key: "what", label: "What happened", kind: "long_text", required: true, minSentences: 2 }];
    const plan = { behaviors: [], steps: [] };
    expect(progress(long, { what: "Calm by 8:40." }, plan)).toEqual({ done: 0, of: 1 });
    expect(progress(long, { what: "Calm by 8:40. Asked for a break." }, plan)).toEqual({ done: 1, of: 1 });
  });

  it("VISIT-09 leaves out a behaviors field when the plan has no target behaviors", () => {
    expect(progress(fields, { where: "Home", what: "Calm by 8:40." }, { behaviors: [], steps: [] })).toEqual({ done: 2, of: 2 });
  });

  it("VISIT-07 treats no, zero and none-of-these as answers, blanks as not", () => {
    expect(answered(false)).toBe(true);
    expect(answered(0)).toBe(true);
    expect(answered("")).toBe(false);
    expect(answered([])).toBe(true);
    expect(compact({ a: "", b: false, c: [], d: "x" })).toEqual({ b: false, c: [], d: "x" });
  });
});
