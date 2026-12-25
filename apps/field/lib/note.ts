// The note form's own rules (VISIT-07): when a field counts as answered, and
// how far the note is. The API checks the same with @tendline/domain.
import type { NoteAnswer, NoteAnswers, NoteField, NotePlanChoices } from "@tendline/contracts";
import { needsAnswer, tooShort } from "@tendline/domain";

export function answered(a: NoteAnswer | undefined): boolean {
  if (a === undefined) return false;
  if (typeof a === "string") return a.trim() !== "";
  // An empty list is only ever saved by "None of these happened" or "No step was used": an answer.
  if (Array.isArray(a)) return true;
  return true;
}

/** "3 of 5 answered": required fields that can be signed as they are, of all required fields. */
export function progress(fields: NoteField[], answers: NoteAnswers, plan: NotePlanChoices): { done: number; of: number } {
  const req = fields.filter((f) => needsAnswer(f, plan));
  return { done: req.filter((f) => answered(answers[f.key]) && !tooShort(f, answers[f.key])).length, of: req.length };
}

/** The answers with empty ones left out, ready to save. */
export function compact(answers: NoteAnswers): NoteAnswers {
  return Object.fromEntries(Object.entries(answers).filter(([, a]) => answered(a)));
}

/** A save or submit: the note as it is now, or why it was refused. */
export type NoteResult<P> = { page: P; error: null } | { page: null; error: string };

/** One answer as words to read, or null when nothing was written. */
export const answerWords = (a: NoteAnswer | undefined, w: { yes: string; no: string }): string | null =>
  a === undefined ? null : Array.isArray(a) ? a.join(", ") : typeof a === "boolean" ? (a ? w.yes : w.no) : String(a);
