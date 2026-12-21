// LMS-05: a lesson's words that are not saved yet stay in this tab, so opening another
// page of the app, a reload or a sign-out does not lose them. They come back only to
// the same saved lesson: when someone else changed it since, theirs is what shows.
import type { LessonForm } from "./draft";

const key = (lessonId: string) => `tendline.lesson-form.${lessonId}`;

/** Runs a storage call; storage turned off or full (a DOMException) keeps nothing. */
function storage<T>(fn: () => T, none: T): T {
  try {
    return fn();
  } catch (e) {
    if (!(e instanceof DOMException)) throw e;
    return none;
  }
}

export function keepForm(lessonId: string, saved: string, form: LessonForm | null): void {
  storage(() => (form ? sessionStorage.setItem(key(lessonId), JSON.stringify({ saved, form })) : sessionStorage.removeItem(key(lessonId))), undefined);
}

export function keptForm(lessonId: string, saved: string): LessonForm | null {
  const text = storage(() => sessionStorage.getItem(key(lessonId)), null);
  if (!text) return null;
  const kept = JSON.parse(text) as { saved: string; form: LessonForm };
  return kept.saved === saved ? kept.form : null;
}
