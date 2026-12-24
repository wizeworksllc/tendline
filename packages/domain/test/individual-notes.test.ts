import { describe, expect, it } from "vitest";
import type { NoteField } from "@tendline/contracts";
import { cleanNoteAnswers, sentenceCount, shortFields, unansweredFields } from "../src/individual-notes.ts";

const FIELDS: NoteField[] = [
  { key: "where", label: "Where was the session?", kind: "choice", required: true, options: ["Home", "School"] },
  { key: "used", label: "Interventions used", kind: "multi_choice", required: false, options: ["Give space", "Lower demands"] },
  { key: "behaviors", label: "Behaviors observed", kind: "behaviors", required: true },
  { key: "story", label: "What happened", kind: "long_text", required: true },
  { key: "minutes", label: "Minutes of instruction", kind: "number", required: false },
  { key: "safe", label: "Everyone safe at the end?", kind: "yes_no", required: false },
];

describe("individual notes (VISIT-07, VISIT-09)", () => {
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

  it("VISIT-09 takes 'none of these happened' as an answer, so a quiet visit can be submitted truthfully", () => {
    const plan = { behaviors: ["Elopement"], steps: ["Give space"] };
    const kept = cleanNoteAnswers([...FIELDS, ...STEPS], { where: "Home", used: [], behaviors: [], tried: [], story: "Calm." });
    // An empty pick from a fixed list is still no answer; from the plan's list it is "none".
    expect(kept).toEqual({ where: "Home", behaviors: [], tried: [], story: "Calm." });
    expect(unansweredFields([...FIELDS, ...STEPS], kept, plan)).toEqual([]);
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

  it("VISIT-07 counts sentences and lists long answers with fewer than their field asks for", () => {
    expect(sentenceCount("Calm start. Used the visual schedule! Any questions?")).toBe(3);
    expect(sentenceCount("No full stop at the end")).toBe(1);
    expect(sentenceCount("... !")).toBe(0);
    expect(sentenceCount("Really?! Yes... he did.")).toBe(3);
    expect(sentenceCount(`${"!".repeat(100_000)}x`)).toBe(1);
    const f: NoteField[] = [
      { key: "narrative", label: "Narrative", kind: "long_text", required: true, minSentences: 2 },
      { key: "extra", label: "Extra", kind: "long_text", required: false, minSentences: 2 },
    ];
    expect(shortFields(f, { narrative: "One sentence only." }).map((x) => x.key)).toEqual(["narrative"]);
    // An empty optional answer is not short; it is just not given.
    expect(shortFields(f, { narrative: "First. Second." })).toEqual([]);
  });
});
