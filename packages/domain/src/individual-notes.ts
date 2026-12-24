// VISIT-07, VISIT-09: an individual note's answers, checked against the template
// version the note is written on. A draft may be half done; a submitted note has
// every required field answered.
import { NOTE_ANSWER_LIMITS as L, type NoteAnswer, type NoteAnswers, type NoteField, type NotePlanChoices } from "@tendline/contracts";

const text = (v: unknown, label: string, max: number): string => {
  if (typeof v !== "string") throw new Error(`${label}: write the answer as text`);
  const t = v.trim();
  if (t.length > max) throw new Error(`${label}: keep it to ${max.toLocaleString("en-US")} characters or fewer`);
  return t;
};

const list = (v: unknown, label: string): string[] => {
  if (!Array.isArray(v) || v.some((x) => typeof x !== "string")) throw new Error(`${label}: pick from the list`);
  return [...new Set((v as string[]).map((x) => x.trim()).filter(Boolean))];
};

/** One field's answer, cleaned; undefined when it is empty. */
function answerFor(f: NoteField, v: unknown): NoteAnswer | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  switch (f.kind) {
    case "short_text":
      return text(v, f.label, L.shortText) || undefined;
    case "long_text":
      return text(v, f.label, L.longText) || undefined;
    case "choice": {
      const t = text(v, f.label, L.shortText);
      if (!f.options?.includes(t)) throw new Error(`${f.label}: pick one of the options`);
      return t;
    }
    case "multi_choice": {
      const picked = list(v, f.label);
      if (picked.some((x) => !f.options?.includes(x))) throw new Error(`${f.label}: pick from the options`);
      return picked.length ? picked : undefined;
    }
    case "behaviors": {
      const named = list(v, f.label);
      if (named.length > L.behaviors) throw new Error(`${f.label}: list up to ${L.behaviors} behaviors`);
      if (named.some((x) => x.length > L.behavior)) throw new Error(`${f.label}: keep each behavior to ${L.behavior} characters or fewer`);
      // An empty list is an answer: none of the plan's behaviors happened.
      return named;
    }
    case "plan_steps": {
      const steps = list(v, f.label);
      if (steps.length > L.steps) throw new Error(`${f.label}: pick up to ${L.steps} steps`);
      if (steps.some((x) => x.length > L.step)) throw new Error(`${f.label}: keep each step to ${L.step} characters or fewer`);
      // An empty list is an answer: no plan step was used.
      return steps;
    }
    case "number":
      if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${f.label}: enter a number`);
      return v;
    case "yes_no":
      if (typeof v !== "boolean") throw new Error(`${f.label}: answer yes or no`);
      return v;
  }
}

/**
 * The answers kept for a draft: each one checked against its field, empty ones
 * and keys the template does not have dropped. Throws an Error naming the field.
 */
export function cleanNoteAnswers(fields: NoteField[], raw: unknown): NoteAnswers {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("The note's answers could not be read");
  const given = raw as Record<string, unknown>;
  const out: NoteAnswers = {};
  for (const f of fields) {
    const a = answerFor(f, given[f.key]);
    if (a !== undefined) out[f.key] = a;
  }
  return out;
}

/**
 * Whether the field must be answered before signing. A behaviors or plan_steps field
 * picks from the client's plan, so with nothing there to pick it is not required.
 */
export function needsAnswer(f: NoteField, plan: NotePlanChoices): boolean {
  if (!f.required) return false;
  if (f.kind === "behaviors") return plan.behaviors.length > 0;
  if (f.kind === "plan_steps") return plan.steps.length > 0;
  return true;
}

/** The required fields with no answer yet. A note is submitted only when this is empty. */
export function unansweredFields(fields: NoteField[], answers: NoteAnswers, plan: NotePlanChoices): NoteField[] {
  return fields.filter((f) => needsAnswer(f, plan) && answers[f.key] === undefined);
}

/** The sentences in a text: pieces that end in . ! or ? (or the text's end) and hold a letter. */
export function sentenceCount(text: string): number {
  // One mark, not a run of them: the rest of a run holds no letter, and a long run stays fast.
  return text.split(/[.!?…](?=\s|$)/u).filter((x) => /\p{L}/u.test(x)).length;
}

/** True when a long text answer has fewer sentences than its field asks for. An empty answer is not short. */
export function tooShort(f: NoteField, a: NoteAnswer | undefined): boolean {
  if (f.kind !== "long_text" || !f.minSentences || typeof a !== "string" || a.trim() === "") return false;
  return sentenceCount(a) < f.minSentences;
}

/** The fields whose answers are too short to sign. */
export function shortFields(fields: NoteField[], answers: NoteAnswers): NoteField[] {
  return fields.filter((f) => tooShort(f, answers[f.key]));
}
