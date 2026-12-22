"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef } from "react";
import type { IndividualNoteDraft, NoteAnswers } from "@tendline/contracts";
import { NoteEditor, type SaveOutcome } from "@/components/note/note-editor";
import { clientName } from "@/lib/format";
import { withDeadline } from "@/lib/settle";
import { createNote, saveDraft, submitDraft, type DraftResult } from "./actions";

/**
 * VISIT-24 (D-128): a note about an individual with no visit. A new one is
 * saved the first time something is typed, and the address becomes the note's
 * own, so it opens again from the list. It needs a connection: only a visit's
 * note waits on the phone.
 */
export function DraftForm({ initial, today }: { initial: IndividualNoteDraft; today: string }) {
  const router = useRouter();
  // The note's ID once it is saved; while the first save is on its way, that save.
  const id = useRef<string | Promise<DraftResult> | null>(initial.id);
  const { client, template } = initial;

  /** Saves the answers: the first time it makes the note, after that it keeps the draft. */
  const write = useCallback(
    async (answers: NoteAnswers): Promise<DraftResult> => {
      if (id.current instanceof Promise) await id.current;
      if (typeof id.current === "string") return saveDraft(id.current, answers);
      const first = createNote(client.id, template.id, answers);
      id.current = first;
      const made = await first.catch((e: unknown) => {
        id.current = null;
        throw e;
      });
      id.current = made.page?.id ?? null;
      if (made.page) window.history.replaceState(null, "", `/notes/${made.page.id}`);
      return made;
    },
    [client.id, template.id],
  );
  const save = useCallback(async (answers: NoteAnswers): Promise<SaveOutcome<IndividualNoteDraft>> => ({ queued: false, result: await withDeadline(write(answers)).catch(() => null) }), [write]);
  const submit = useCallback(
    async (answers: NoteAnswers): Promise<DraftResult> => {
      const saved = await write(answers);
      if (saved.page === null) return saved;
      const done = await submitDraft(saved.page.id!, answers);
      if (done.page) router.replace(`/notes/${done.page.id}`);
      return done;
    },
    [write, router],
  );
  return <NoteEditor initial={initial} today={today} about={clientName(client)} save={save} submit={submit} />;
}
