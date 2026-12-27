"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { AlertContent, AlertDescription, Card, CardBody, Field, FieldControl, FieldLabel, FieldStatus, Fieldset, Heading, SelectableCard, Textarea } from "@wizeworks/silicaui-react";
import { MANUAL_REASONS, type ManualReason } from "@tendline/contracts";
import { Circle, CircleCheck, UserRoundCheck } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import type { CheckIn } from "./use-check-in";

const NOTE_MAX = 500;
/** The footer's button sends this form. */
export const HAND_FORM = "check-in-by-hand";

/** VISIT-05: check in without the visit code, with why. Always reviewed; the location is still read. `action`: the way back to the camera, on a computer. */
export function HandForm({ send, action }: Pick<CheckIn, "send"> & { action?: ReactNode }) {
  const { t, terms, f } = useWords();
  const m = t.checkin.manual;
  const [reason, setReason] = useState<ManualReason | null>(null);
  const [note, setNote] = useState("");
  const [missing, setMissing] = useState(false);
  const reasons = useRef<HTMLFieldSetElement>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!reason) {
      setMissing(true);
      reasons.current?.querySelector("input")?.focus();
      return;
    }
    void send({ method: "manual", reason, note: note.trim() || undefined }, m.outboxWhat);
  }

  return (
    <Card>
      <CardBody>
        <form id={HAND_FORM} onSubmit={submit} noValidate className="flex flex-col gap-5">
          <Fieldset ref={reasons} aria-labelledby="hand-why" className="flex flex-col gap-3">
            <div className="flex min-h-11 items-center justify-between gap-3">
              <Heading level={2} size={6} id="hand-why">{m.why}</Heading>
              {action}
            </div>
            <div className="flex flex-col gap-2">
              {MANUAL_REASONS.map((r) => (
                <SelectableCard
                  key={r}
                  name="reason"
                  value={r}
                  checked={reason === r}
                  aria-describedby={missing ? "reason-missing" : undefined}
                  onChange={() => {
                    setReason(r);
                    setMissing(false);
                  }}
                >
                  <CardBody className="min-h-12 flex-row items-center gap-3 p-1 font-medium">
                    {reason === r ? <CircleCheck aria-hidden className="ml-2 size-5 shrink-0 text-primary" /> : <Circle aria-hidden className="ml-2 size-5 shrink-0 text-secondary" />}
                    {terms.manualReason[r]}
                  </CardBody>
                </SelectableCard>
              ))}
            </div>
            {missing && (
              <FieldStatus id="reason-missing" status="error" attached={false}>
                {m.chooseWhy}
              </FieldStatus>
            )}
          </Fieldset>

          <Field>
            <FieldLabel>
              {m.noteLabel} <OptionalMark />
            </FieldLabel>
            <FieldControl render={<Textarea rows={3} maxLength={NOTE_MAX} placeholder={m.noteHint} />} value={note} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNote(e.target.value)} />
            {note.length > NOTE_MAX - 50 && (
              <FieldStatus status="warning" attached={false}>
                {m.charsLeft(f.number(NOTE_MAX - note.length))}
              </FieldStatus>
            )}
          </Field>

          <PageNote color="warning" icon={<UserRoundCheck aria-hidden />}>
            <AlertContent>
              <AlertDescription>{m.alwaysReviewed}</AlertDescription>
            </AlertContent>
          </PageNote>
        </form>
      </CardBody>
    </Card>
  );
}
