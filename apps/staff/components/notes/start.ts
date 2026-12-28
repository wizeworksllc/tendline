import type { IndividualNoteDraft, IndividualNotePage, NoteAnswers, NoteField, NotePlanChoices } from "@tendline/contracts";

/** What the note form is filled in on: one template, for one individual, with or without a visit. */
export interface NoteStart extends NotePlanChoices {
  /** Null until it is saved the first time. */
  id: string | null;
  visitId: string | null;
  client: { id: string; firstName: string; lastName: string };
  template: { id: string; name: string; version: number; fields: NoteField[] };
  answers: NoteAnswers;
}

export function startOfDraft(d: IndividualNoteDraft): NoteStart {
  const { id, name, version, fields } = d.template;
  return { id: d.id, visitId: d.visitId, client: d.client, template: { id, name, version, fields }, behaviors: d.behaviors, steps: d.steps, answers: d.note?.answers ?? {} };
}

/** A visit's note. Null when it can't be written: submitted already, no template, or not the visit's time yet. */
export function startOfVisit(p: IndividualNotePage): NoteStart | null {
  if (!p.template || p.lock) return null;
  const { id, name, version, fields } = p.template;
  const { client } = p.visit;
  return { id: p.note?.id ?? null, visitId: p.visit.id, client: { id: client.id, firstName: client.firstName, lastName: client.lastName }, template: { id, name, version, fields }, behaviors: p.behaviors, steps: p.steps, answers: p.note?.answers ?? {} };
}
