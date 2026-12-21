/** What a server action returns to the form that called it. */
export interface FormState {
  error: string | null;
  /** What was typed when a save is refused. React clears a form after its action, so it is put back from here. */
  values: Record<string, string> | null;
  /** Counts successful saves, so a dialog can close after each one. */
  saved: number;
  /** AUTH-05: a soft rule the save breaks. The form shows it with an "I understand" box, and the next send goes ahead. */
  warning?: string | null;
  /** A field's own error, shown under it and read with it, by the field's name. Cleared as the person types. */
  fieldErrors?: Record<string, string>;
}

export const initialFormState: FormState = { error: null, values: null, saved: 0 };

/**
 * The form's fields as typed, without Next's internal ($-prefixed) entries. A name
 * sent more than once (ticked boxes) keeps every value, one a line; `picked` reads them.
 */
export const typed = (form: FormData) =>
  Object.fromEntries(
    [...new Set(form.keys())].filter((k) => !k.startsWith("$")).map((k) => [k, form.getAll(k).map(String).join("\n")]),
  );

export const refused = (prev: FormState, form: FormData, error: string): FormState => ({ ...prev, error, values: typed(form), fieldErrors: undefined });

/** A field left wrong: its error shows under it, and what was typed is put back. */
export const fieldRefused = (prev: FormState, form: FormData, fieldErrors: Record<string, string>): FormState => ({ ...prev, error: null, warning: null, values: typed(form), fieldErrors });
