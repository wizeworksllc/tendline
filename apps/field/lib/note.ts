// The note form's own rules (VISIT-07): when a field counts as answered, and
// how far the note is. The API checks the same with @tendline/domain.
import type { NoteAnswer, NoteAnswers, NoteField } from "@tendline/contracts";
import { needsAnswer } from "@tendline/domain";

export function answered(a: NoteAnswer | undefined): boolean {
  if (a === undefined) return false;
  if (typeof a === "string") return a.trim() !== "";
  if (Array.isArray(a)) return a.length > 0;
  return true;
}

/** "3 of 5 done": required fields answered, of all required fields. */
export function progress(fields: NoteField[], answers: NoteAnswers, planBehaviors: readonly string[]): { done: number; of: number } {
  const req = fields.filter((f) => needsAnswer(f, planBehaviors));
  return { done: req.filter((f) => answered(answers[f.key])).length, of: req.length };
}

/** The answers with empty ones left out, ready to save. */
export function compact(answers: NoteAnswers): NoteAnswers {
  return Object.fromEntries(Object.entries(answers).filter(([, a]) => answered(a)));
}
