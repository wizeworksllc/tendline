"use client";

import { PAGE } from "@/components/app-bar";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  AlertContent,
  AlertDescription,
  Button,
  Card,
  CardBody,
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
  FieldStatus,
  Fieldset,
  FieldsetLegend,
  RadioGroup,
  RadioOption,
  Textarea,
} from "@wizeworks/silicaui-react";
import { MANUAL_REASONS, type ManualReason, type MyVisit } from "@tendline/contracts";
import { CircleAlert, Clock } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { useWords } from "@/components/lang";
import { clientName } from "@/lib/format";
import { locate } from "@/lib/geo";
import { openOutbox, sendOrQueue } from "@/lib/send-or-queue";
import { checkIn } from "../../actions";

const NOTE_MAX = 500;
type Step = "idle" | "locating" | "sending";

/** VISIT-05: check in without the card. Always flagged, always reviewed; the location is still read. */
export function ManualForm({ mine }: { mine: MyVisit }) {
  const v = mine.visit;
  const { t, terms, f } = useWords();
  const m = t.checkin.manual;
  const router = useRouter();
  const [reason, setReason] = useState<ManualReason | null>(null);
  const [note, setNote] = useState("");
  const [step, setStep] = useState<Step>("idle");
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState<string | null>(null);
  const reasons = useRef<HTMLFieldSetElement>(null);

  useEffect(() => {
    const tick = () => setNow(new Date().toTimeString().slice(0, 5));
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);

  async function submit() {
    if (!reason) {
      setMissing(true);
      reasons.current?.querySelector("input")?.focus();
      return;
    }
    setError(null);
    setStep("locating");
    const where = await locate();
    setStep("sending");
    const body = { method: "manual" as const, reason, note: note.trim() || undefined, point: where.point, deviceTime: new Date().toISOString() };
    const sent = await sendOrQueue(() => checkIn(v.id, body), "check_in", v.id, body, { client: clientName(v.client), what: m.outboxWhat });
    if (sent.queued) return openOutbox();
    const result = sent.result;
    if (result.error !== null) {
      setError(result.error);
      setStep("idle");
      return;
    }
    router.replace(`/visits/${v.id}`);
  }

  return (
    <>
      <main className={`${PAGE} flex max-w-2xl flex-col gap-5 pb-36 lg:pb-12`}>
        <Card>
          <CardBody className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3">
            <div className="flex min-w-0 grow basis-48 flex-col gap-0.5">
              <span className="truncate font-semibold">{clientName(v.client)}</span>
              <span className="text-sm text-base-content/70">
                {v.service.name} · {t.checkin.bookedFor(f.clock(v.scheduledStart.time))}
              </span>
            </div>
            {now && (
              <span className="flex shrink-0 items-center gap-1.5 font-mono text-sm tabular-nums" aria-label={m.now(f.clock(now))}>
                <Clock aria-hidden className="size-4" />
                {f.clock(now)}
              </span>
            )}
          </CardBody>
        </Card>

        <Fieldset ref={reasons}>
          <FieldsetLegend>{m.why}</FieldsetLegend>
          <RadioGroup
            value={reason ?? undefined}
            onValueChange={(r) => {
              setReason(r as ManualReason);
              setMissing(false);
            }}
            aria-invalid={missing || undefined}
            aria-describedby={missing ? "reason-missing" : undefined}
            color="primary"
          >
            {MANUAL_REASONS.map((r) => (
              <RadioOption key={r} value={r} className="min-h-11">
                {terms.manualReason[r]}
              </RadioOption>
            ))}
          </RadioGroup>
          {missing && (
            <p id="reason-missing" className="flex items-center gap-1.5 text-sm text-error">
              <CircleAlert aria-hidden className="size-4 shrink-0" />
              {m.chooseWhy}
            </p>
          )}
        </Fieldset>

        <Field>
          <FieldLabel>
            {m.noteLabel} <span className="font-normal text-base-content/70">{m.optional}</span>
          </FieldLabel>
          <FieldControl render={<Textarea rows={3} maxLength={NOTE_MAX} />} value={note} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNote(e.target.value)} />
          {note.length > NOTE_MAX - 50 ? (
            <FieldStatus status="warning" attached={false}>
              {m.charsLeft(f.number(NOTE_MAX - note.length))}
            </FieldStatus>
          ) : (
            <FieldDescription>{m.noteHint}</FieldDescription>
          )}
        </Field>

        <Alert color="warning" variant="soft">
          <CircleAlert aria-hidden />
          <AlertContent>
            <AlertDescription>
              {m.alwaysReviewed}
            </AlertDescription>
          </AlertContent>
        </Alert>
      </main>

      <ActionFooter>
        {error && (
          <p role="alert" className="flex items-start gap-2 text-sm text-error">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
        <Button color="primary" size="lg" className="w-full md:w-auto md:px-8" onClick={submit} disabled={step !== "idle"}>
          {step === "locating" ? t.checkin.findingLocation : step === "sending" ? t.checkin.checkingIn : m.checkIn}
        </Button>
      </ActionFooter>
    </>
  );
}
