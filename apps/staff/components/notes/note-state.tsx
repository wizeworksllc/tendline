"use client";

import type { OfficeNoteRow } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { StateLabel } from "@/components/state-label";

/** D-169: a note is a draft or it is submitted. Nobody approves one; that is its visit's service log. */
export function NoteState({ state }: { state: OfficeNoteRow["state"] }) {
  const w = useWords().t.clinicalNotes;
  return <StateLabel text={w.noteState[state]} tone={state === "submitted" ? "ok" : "warning"} />;
}
