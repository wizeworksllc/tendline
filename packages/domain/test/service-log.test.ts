import { describe, expect, it } from "vitest";
import { STANDARD_LOG_FIELDS, type NoteField } from "@tendline/contracts";
import { cleanLogFields, logAnswers, logDetails, placeNeedsWords, unfinishedLogFields } from "../src/index.ts";

const extra: NoteField = { key: "people", label: "People present", kind: "short_text", required: true };

describe("service log form (VISIT-28, D-146)", () => {
  it("VISIT-28 keeps Services performed: once, required, long text, under its own name", () => {
    const [first] = cleanLogFields([{ ...STANDARD_LOG_FIELDS[0], label: "Work", required: false }, extra]);
    expect(first).toMatchObject({ key: "services_performed", label: STANDARD_LOG_FIELDS[0]!.label, kind: "long_text", required: true });
    expect(() => cleanLogFields([extra])).toThrow(/can't be removed/);
    expect(() => cleanLogFields([STANDARD_LOG_FIELDS[0], { key: "b", label: "Seen", kind: "behaviors", required: false }])).toThrow(/individual note/);
  });

  it("VISIT-28 turns what is written into answers and back", () => {
    const d = { servicesPerformed: "Practised waiting.", additionalDetails: null, answers: { people: "Mom" } };
    expect(logAnswers(d)).toEqual({ services_performed: "Practised waiting.", people: "Mom" });
    expect(logDetails(logAnswers(d))).toEqual(d);
    expect(logDetails({ services_performed: "  " }).servicesPerformed).toBeNull();
  });

  it("VISIT-27 VISIT-28 says which fields stop a submit", () => {
    const fields = [...STANDARD_LOG_FIELDS, extra];
    const left = (d: Parameters<typeof unfinishedLogFields>[1]) => unfinishedLogFields(fields, d).map((f) => f.key);
    expect(left({ servicesPerformed: null, additionalDetails: null, answers: {} })).toEqual(["services_performed", "people"]);
    expect(left({ servicesPerformed: "Done", additionalDetails: null, answers: { people: "Mom" } })).toEqual([]);
  });

  it("VISIT-29 only a community outing and Other need words for the place", () => {
    expect(placeNeedsWords({ place: "community_outing", detail: null })).toBe(true);
    expect(placeNeedsWords({ place: "other", detail: null })).toBe(true);
    expect(placeNeedsWords({ place: "community_outing", detail: "Library" })).toBe(false);
    expect(placeNeedsWords({ place: "on_site", detail: null })).toBe(false);
    expect(placeNeedsWords(null)).toBe(false);
  });
});
