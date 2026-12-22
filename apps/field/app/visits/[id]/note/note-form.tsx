"use client";

import { useCallback } from "react";
import type { IndividualNotePage, NoteAnswers } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { Addenda } from "@/components/note/addenda";
import { NoteEditor } from "@/components/note/note-editor";
import { clientName } from "@/lib/format";
import { sendOrQueue } from "@/lib/send-or-queue";
import { saveNote, submitNote } from "./actions";
import { Dictate } from "./dictate";

/**
 * VISIT-07, VISIT-09, D-128: the visit's individual note. With no signal a save
 * waits on the phone (VISIT-06). Once submitted, its writer adds addenda under
 * it (VISIT-25). The visit's service log is submitted on its own (SubmitVisit).
 */
export function NoteForm({ initial, today, ai = false }: { initial: IndividualNotePage; today: string; ai?: boolean }) {
  const { t } = useWords();
  const { visit } = initial;
  const about = clientName(visit.client);
  const save = useCallback(
    (answers: NoteAnswers) => sendOrQueue(() => saveNote(visit.id, answers), "note", visit.id, { answers }, { client: about, what: t.note.what }),
    [visit.id, about, t.note.what],
  );
  const submit = useCallback((answers: NoteAnswers) => submitNote(visit.id, answers), [visit.id]);
  return (
    <NoteEditor
      initial={initial}
      today={today}
      about={about}
      flagShort={Boolean(visit.checkOut)}
      save={save}
      submit={submit}
      outboxVisit={visit.id}
      dictate={ai ? ({ flush, filled }) => <Dictate visitId={visit.id} flush={flush} onFilled={(r) => filled(r.page, r.filled)} /> : undefined}
      afterLock={(page) => page.note && <Addenda noteId={page.note.id} initial={page.addenda} canAdd={page.mine} today={today} />}
    />
  );
}
