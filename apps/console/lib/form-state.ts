/** What a server action returns to the form that called it. */
export interface FormState {
  error: string | null;
  /** What was typed when a save is refused. React clears a form after its action, so it is put back from here. */
  values: Record<string, string> | null;
  /** Counts successful saves, so a dialog can close after each one. */
  saved: number;
}

export const initialFormState: FormState = { error: null, values: null, saved: 0 };
