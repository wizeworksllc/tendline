import { describe, expect, it } from "vitest";
import { cleanNoteFields, sameNoteFields } from "../src/note-templates.ts";

const field = (over: Record<string, unknown> = {}) => ({ key: "narrative", label: "Narrative", kind: "long_text", required: true, ...over });

describe("note templates (VISIT-07)", () => {
  it("VISIT-07 trims text, drops empty hints and keeps options only on choices", () => {
    expect(
      cleanNoteFields([
        field({ label: "  Narrative ", hint: "  " }),
        { key: "where", label: "Location", kind: "choice", required: false, options: [" Home ", "School", ""] },
        { key: "next", label: "Next steps", kind: "short_text", options: ["ignored", "too"] },
      ]),
    ).toEqual([
      { key: "narrative", label: "Narrative", kind: "long_text", required: true },
      { key: "where", label: "Location", kind: "choice", required: false, options: ["Home", "School"] },
      { key: "next", label: "Next steps", kind: "short_text", required: false },
    ]);
  });

  it("VISIT-07 says what to fix, by the field's place in the list", () => {
    expect(() => cleanNoteFields([])).toThrow("Add at least one field");
    expect(() => cleanNoteFields([field(), field({ label: "Other" })])).toThrow("Field 2 has the same key as another field");
    expect(() => cleanNoteFields([field(), field({ key: "b" })])).toThrow('Two fields are called "Narrative"');
    expect(() => cleanNoteFields([field({ label: " " })])).toThrow("Field 1 needs a label");
    expect(() => cleanNoteFields([field({ kind: "date" })])).toThrow("Field 1 (Narrative) needs a kind");
    expect(() => cleanNoteFields([field({ kind: "choice", options: ["Only"] })])).toThrow("Narrative: a choice needs at least 2 options");
    expect(() => cleanNoteFields([field({ kind: "choice", options: ["A", "a"] })])).toThrow("Narrative: an option is listed twice");
    expect(() => cleanNoteFields([field({ key: "Bad Key" })])).toThrow("Field 1 has no usable key");
  });

  it("VISIT-07 knows when a save changes nothing", () => {
    const a = cleanNoteFields([field()]);
    expect(sameNoteFields(a, cleanNoteFields([field({ label: "Narrative " })]))).toBe(true);
    expect(sameNoteFields(a, cleanNoteFields([field({ required: false })]))).toBe(false);
    // Postgres jsonb gives keys back in its own order.
    expect(sameNoteFields(a, [{ required: true, kind: "long_text", label: "Narrative", key: "narrative" }])).toBe(true);
  });
});
