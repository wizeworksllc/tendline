/** What a server action returns to the form that called it. */
export interface FormState {
  error: string | null;
  /** What was typed when a save is refused. React clears a form after its action, so it is put back from here. */
  values: Record<string, string> | null;
  /** Counts successful saves, so a dialog can close after each one. */
  saved: number;
  /** AUTH-05: a soft rule the save breaks. The form shows it with an "I understand" box, and the next send goes ahead. */
  warning?: string | null;
}

export const initialFormState: FormState = { error: null, values: null, saved: 0 };
