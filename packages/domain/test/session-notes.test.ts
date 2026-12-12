import { describe, expect, it } from "vitest";
import type { NoteField } from "@tendline/contracts";
import { cleanNoteAnswers, unansweredFields } from "../src/session-notes.ts";

const FIELDS: NoteField[] = [
  { key: "where", label: "Where was the session?", kind: "choice", required: true, options: ["Home", "School"] },
  { key: "used", label: "Interventions used", kind: "multi_choice", required: false, options: ["Give space", "Lower demands"] },
  { key: "behaviors", label: "Behaviors observed", kind: "behaviors", required: true },
  { key: "story", label: "What happened", kind: "long_text", required: true },
  { key: "minutes", label: "Minutes of instruction", kind: "number", required: false },
  { key: "safe", label: "Everyone safe at the end?", kind: "yes_no", required: false },
];

describe("session notes (VISIT-07, VISIT-09)", () => {
  it("VISIT-07 keeps each answer in its field's shape and drops empty ones and unknown keys", () => {
    expect(
      cleanNoteAnswers(FIELDS, {
        where: "Home",
        used: ["Give space", "Give space", ""],
        behaviors: [" Elopement ", "Verbal aggression"],
        story: "  ",
        minutes: 0,
        safe: false,
        extra: "dropped",
      }),
    ).toEqual({ where: "Home", used: ["Give space"], behaviors: ["Elopement", "Verbal aggression"], minutes: 0, safe: false });
  });

  it("VISIT-07 names the field whose answer does not fit", () => {
    expect(() => cleanNoteAnswers(FIELDS, { where: "Park" })).toThrow("Where was the session?: pick one of the options");
    expect(() => cleanNoteAnswers(FIELDS, { used: ["Shout"] })).toThrow("Interventions used: pick from the options");
    expect(() => cleanNoteAnswers(FIELDS, { minutes: "ten" })).toThrow("Minutes of instruction: enter a number");
    expect(() => cleanNoteAnswers(FIELDS, { safe: "yes" })).toThrow("Everyone safe at the end?: answer yes or no");
    expect(() => cleanNoteAnswers(FIELDS, { story: "x".repeat(5001) })).toThrow("What happened: keep it to 5,000 characters or fewer");
    expect(() => cleanNoteAnswers(FIELDS, [])).toThrow("The note's answers could not be read");
  });

  it("VISIT-09 lists the required fields still to answer before signing", () => {
    const plan = { behaviors: ["Elopement"], steps: [] };
    expect(unansweredFields(FIELDS, { where: "Home" }, plan).map((f) => f.key)).toEqual(["behaviors", "story"]);
    expect(unansweredFields(FIELDS, { where: "Home", behaviors: ["Elopement"], story: "Calm by 8:40." }, plan)).toEqual([]);
  });

  it("VISIT-09 does not require a behaviors answer when the plan has no target behaviors", () => {
    expect(unansweredFields(FIELDS, { where: "Home" }, { behaviors: [], steps: [] }).map((f) => f.key)).toEqual(["story"]);
  });

  const STEPS: NoteField[] = [{ key: "tried", label: "Interventions used", kind: "plan_steps", required: true }];

  it("VISIT-07 keeps the plan steps picked, once each, and names a step that is too long", () => {
    expect(cleanNoteAnswers(STEPS, { tried: [" Give space ", "Give space", "Offer water"] })).toEqual({ tried: ["Give space", "Offer water"] });
    expect(() => cleanNoteAnswers(STEPS, { tried: "Give space" })).toThrow("Interventions used: pick from the list");
    expect(() => cleanNoteAnswers(STEPS, { tried: ["x".repeat(201)] })).toThrow("Interventions used: keep each step to 200 characters or fewer");
  });

  it("VISIT-09 requires a plan steps answer only when the plan has steps", () => {
    expect(unansweredFields(STEPS, {}, { behaviors: [], steps: ["Give space"] }).map((f) => f.key)).toEqual(["tried"]);
    expect(unansweredFields(STEPS, {}, { behaviors: ["Elopement"], steps: [] })).toEqual([]);
  });
});
