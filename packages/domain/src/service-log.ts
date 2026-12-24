// VISIT-27, VISIT-28 (D-146): the service log's form. Each service may have its
// own; Services performed is on every one and always required.
import {
  LOG_FIELD_KINDS,
  LOG_KEYS,
  STANDARD_LOG_FIELDS,
  type NoteAnswers,
  type NoteField,
  type NoteFieldKind,
  type ServiceLogDetails,
  type ServiceLogLocation,
} from "@tendline/contracts";
import { cleanNoteAnswers, shortFields, unansweredFields } from "./individual-notes.ts";
import { cleanNoteFields } from "./note-templates.ts";

const NO_PLAN = { behaviors: [], steps: [] };
const own = (f: NoteField) => f.key !== LOG_KEYS.performed && f.key !== LOG_KEYS.details;

/**
 * A service log template's fields, cleaned like a note's. Services performed
 * must be there once, as required long text under its own name. Behaviors and
 * plan steps belong to the note (D-140). Throws an Error that says what to fix.
 */
export function cleanLogFields(raw: unknown): NoteField[] {
  const fields = cleanNoteFields(raw);
  if (!fields.some((f) => f.key === LOG_KEYS.performed)) throw new Error("Services performed is on every service log, so it can't be removed");
  return fields.map((f) => {
    if (!(LOG_FIELD_KINDS as readonly NoteFieldKind[]).includes(f.kind)) throw new Error(`${f.label}: behaviors and plan steps go on the individual note, not the service log`);
    if (f.key === LOG_KEYS.performed) return { ...f, label: STANDARD_LOG_FIELDS[0].label, kind: "long_text", required: true };
    if (f.key === LOG_KEYS.details && f.kind !== "long_text") throw new Error(`${f.label} is long text. Add a new field for another kind`);
    return f;
  });
}

/** What is written on a log, by field key: the two standard fields and the template's own together. */
export function logAnswers(d: ServiceLogDetails): NoteAnswers {
  return {
    ...d.answers,
    ...(d.servicesPerformed ? { [LOG_KEYS.performed]: d.servicesPerformed } : {}),
    ...(d.additionalDetails ? { [LOG_KEYS.details]: d.additionalDetails } : {}),
  };
}

/** The other way: answers by field key, as the log keeps them. */
export function logDetails(all: NoteAnswers): ServiceLogDetails {
  const { [LOG_KEYS.performed]: performed, [LOG_KEYS.details]: details, ...answers } = all;
  const words = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
  return { servicesPerformed: words(performed), additionalDetails: words(details), answers };
}

/** The answers to a template's own fields, checked; the two standard fields are checked as text on their own. */
export const cleanLogAnswers = (fields: readonly NoteField[], raw: unknown): NoteAnswers => cleanNoteAnswers(fields.filter(own), raw ?? {});

/** The fields that stop a submit: required and empty, or with too few sentences. */
export function unfinishedLogFields(fields: readonly NoteField[], d: ServiceLogDetails): NoteField[] {
  const answers = logAnswers(d);
  const stop = new Set([...unansweredFields([...fields], answers, NO_PLAN), ...shortFields([...fields], answers)].map((f) => f.key));
  return fields.filter((f) => stop.has(f.key));
}

/** VISIT-29: Community Outing and Other say where, in words. */
export const placeNeedsWords = (l: Pick<ServiceLogLocation, "place" | "detail"> | null): boolean => !!l && (l.place === "community_outing" || l.place === "other") && !l.detail;

