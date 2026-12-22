// VISIT-07: the rules an individual note template must keep, for the API and the
// tenant import alike.
import { NOTE_CHOICE_KINDS, NOTE_FIELD_KINDS, NOTE_TEMPLATE_LIMITS as L, type NoteField, type NoteFieldKind } from "@tendline/contracts";

const KEY = /^[a-z][a-z0-9_]{0,39}$/;
const isChoice = (k: NoteFieldKind) => (NOTE_CHOICE_KINDS as readonly string[]).includes(k);

/**
 * A template's fields, cleaned: text trimmed, empty hints dropped, options only
 * on choice fields. Throws an Error whose message says what to fix, naming the
 * field by its place in the list.
 */
export function cleanNoteFields(raw: unknown): NoteField[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new Error("Add at least one field");
  if (raw.length > L.fields) throw new Error(`A template can have up to ${L.fields} fields`);
  const keys = new Set<string>();
  const labels = new Set<string>();
  return raw.map((f: unknown, i): NoteField => {
    const at = `Field ${i + 1}`;
    if (!f || typeof f !== "object") throw new Error(`${at} is not a field`);
    const { key, label, kind, required, hint, options, minSentences } = f as Record<string, unknown>;
    if (typeof key !== "string" || !KEY.test(key)) throw new Error(`${at} has no usable key`);
    if (keys.has(key)) throw new Error(`${at} has the same key as another field`);
    keys.add(key);
    const name = typeof label === "string" ? label.trim() : "";
    if (!name) throw new Error(`${at} needs a label`);
    if (name.length > L.label) throw new Error(`${at}: the label must be ${L.label} characters or fewer`);
    if (labels.has(name.toLowerCase())) throw new Error(`Two fields are called "${name}"`);
    labels.add(name.toLowerCase());
    if (!NOTE_FIELD_KINDS.includes(kind as NoteFieldKind)) throw new Error(`${at} (${name}) needs a kind`);
    const out: NoteField = { key, label: name, kind: kind as NoteFieldKind, required: required === true };
    if (hint !== undefined && hint !== null) {
      if (typeof hint !== "string") throw new Error(`${at} (${name}): the hint must be text`);
      const h = hint.trim();
      if (h.length > L.hint) throw new Error(`${name}: the hint must be ${L.hint} characters or fewer`);
      if (h) out.hint = h;
    }
    if (isChoice(out.kind)) {
      const list = Array.isArray(options) ? options.map((o) => (typeof o === "string" ? o.trim() : "")).filter(Boolean) : [];
      if (list.length < 2) throw new Error(`${name}: a choice needs at least 2 options`);
      if (list.length > L.options) throw new Error(`${name}: a choice can have up to ${L.options} options`);
      if (list.some((o) => o.length > L.option)) throw new Error(`${name}: each option must be ${L.option} characters or fewer`);
      if (new Set(list.map((o) => o.toLowerCase())).size !== list.length) throw new Error(`${name}: an option is listed twice`);
      out.options = list;
    }
    if (minSentences !== undefined && minSentences !== null) {
      if (out.kind !== "long_text") throw new Error(`${name}: only a long text field can ask for a number of sentences`);
      if (!Number.isInteger(minSentences) || (minSentences as number) < 1 || (minSentences as number) > L.minSentences)
        throw new Error(`${name}: ask for 1 to ${L.minSentences} sentences`);
      out.minSentences = minSentences as number;
    }
    return out;
  });
}

/** True when two field lists are the same, so saving would add a version that changes nothing. */
export function sameNoteFields(a: NoteField[], b: NoteField[]): boolean {
  // The database gives the keys of each field back in its own order, so each field is
  // written out in one fixed order before the lists are compared.
  const text = (list: NoteField[]) =>
    JSON.stringify(list.map((f) => [f.key, f.label, f.kind, f.required, f.hint ?? "", f.options ?? [], f.minSentences ?? 0]));
  return text(a) === text(b);
}
