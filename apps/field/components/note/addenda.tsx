"use client";

import { useState, useTransition } from "react";
import { Button, Card, CardBody, Field, FieldControl, FieldDescription, FieldLabel, FieldStatus, Heading, List, ListRow, Textarea } from "@wizeworks/silicaui-react";
import { NOTE_ADDENDUM_LIMIT, type NoteAddendum } from "@tendline/contracts";
import { ConsequenceDialog, type ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { Plus } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { addAddendum } from "@/app/notes/actions";
import { failedWords, withDeadline } from "@/lib/settle";

/**
 * VISIT-25 (D-128): what was added under a submitted note, oldest first. Its
 * writer adds one to correct or add to the note; the note itself never changes,
 * and an addendum never changes either. Nothing shows when there is none and
 * the reader cannot add one.
 */
export function Addenda({ noteId, initial, canAdd, today }: { noteId: string; initial: NoteAddendum[]; canAdd: boolean; today: string }) {
  const { t, f } = useWords();
  const w = t.notes;
  const [addenda, setAddenda] = useState(initial);
  const [text, setText] = useState("");
  const [empty, setEmpty] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, startAdding] = useTransition();
  if (!addenda.length && !canAdd) return null;

  function ask() {
    if (!text.trim()) {
      setEmpty(true);
      return;
    }
    setError(null);
    setConfirming(true);
  }

  function add() {
    startAdding(async () => {
      const result = await withDeadline(addAddendum(noteId, text)).catch((e: unknown) => ({ addenda: null, error: failedWords(e, t.outbox) }));
      if (result.addenda === null) {
        setError(result.error);
        return;
      }
      setAddenda(result.addenda);
      setText("");
      setConfirming(false);
    });
  }

  const lines: ConsequenceLine[] = [
    { tone: "main", result: w.keeps, detail: w.keepsText },
    { tone: "none", result: w.noteStays, detail: w.noteStaysText },
  ];
  return (
    <Card>
      <CardBody className="gap-4">
        <Heading level={2} size={6}>{w.addendaTitle}</Heading>
        {addenda.length > 0 && (
          <List className="-mx-2">
            {addenda.map((a) => (
              <ListRow key={a.id} className="flex-col items-start gap-1 px-2 py-3">
                <span className="text-sm text-secondary">{w.addedBy(a.at.day === today ? f.clock(a.at.time) : f.shortDay(a.at.day), a.by.name)}</span>
                <p className="whitespace-pre-line">{a.body}</p>
              </ListRow>
            ))}
          </List>
        )}
        {canAdd && (
          <div className="flex flex-col gap-3">
            <Field>
              <FieldLabel className="font-semibold">{w.addLabel}</FieldLabel>
              <FieldControl
                render={<Textarea rows={3} />}
                value={text}
                maxLength={NOTE_ADDENDUM_LIMIT}
                autoComplete="off"
                aria-invalid={empty || undefined}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  setText(e.target.value);
                  if (e.target.value.trim()) setEmpty(false);
                }}
              />
              <FieldDescription>{w.addHint}</FieldDescription>
              {empty && <FieldStatus status="error" attached={false}>{w.writeFirst}</FieldStatus>}
            </Field>
            <Button onClick={ask} disabled={adding} className="self-start max-sm:w-full">
              <Plus aria-hidden />
              {w.add}
            </Button>
          </div>
        )}
      </CardBody>
      <ConsequenceDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={w.confirmTitle}
        lines={lines}
        error={error}
        loadingLabel={w.adding}
        confirmLabel={w.add}
        pendingLabel={w.adding}
        cancelLabel={w.keepWriting}
        pending={adding}
        onConfirm={add}
      />
    </Card>
  );
}
