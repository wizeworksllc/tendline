"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardBody, Field, FieldControl, FieldLabel, FieldStatus, Heading, Textarea } from "@wizeworks/silicaui-react";
import { SERVICE_LOG_TEXT_MAX, type ServiceLogDetails } from "@tendline/contracts";
import { saveDetails } from "@/app/visits/[id]/note/actions";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { onLogFlush } from "@/lib/log-flush";
import { failedWords, withDeadline } from "@/lib/settle";

/** How long typing has to pause before the words are saved. */
const SAVE_AFTER_MS = 1200;
type Saving = { state: "idle" | "saving" | "saved" } | { state: "failed"; error: string };

/**
 * VISIT-27 (D-138): what the consultant did, and anything else to say, on the
 * service log. It saves a moment after each change until the visit is
 * submitted; then it only reads, and draws nothing when nothing was written.
 */
export function DetailsCard({ visitId, details, open }: { visitId: string; details: ServiceLogDetails; open: boolean }) {
  return open ? <DetailsForm visitId={visitId} details={details} /> : <DetailsRead details={details} />;
}

function DetailsRead({ details }: { details: ServiceLogDetails }) {
  const { t } = useWords();
  const rows = [
    { title: t.submit.servicesPerformed, text: details.servicesPerformed },
    { title: t.submit.additionalDetails, text: details.additionalDetails },
  ].filter((r) => r.text);
  if (!rows.length) return null;
  return (
    <Card>
      <CardBody className="gap-4">
        {rows.map((r) => (
          <section key={r.title} className="flex flex-col gap-1">
            <Heading level={2} size={6}>{r.title}</Heading>
            <p className="max-w-prose whitespace-pre-line break-words">{r.text}</p>
          </section>
        ))}
      </CardBody>
    </Card>
  );
}

function DetailsForm({ visitId, details }: { visitId: string; details: ServiceLogDetails }) {
  const router = useRouter();
  const { t } = useWords();
  const [text, setText] = useState({ servicesPerformed: details.servicesPerformed ?? "", additionalDetails: details.additionalDetails ?? "" });
  const [saving, setSaving] = useState<Saving>({ state: "idle" });
  const latest = useRef(text);
  const kept = useRef(text);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Saves go one after the other, so an older one never lands on top of a newer one.
  const last = useRef<Promise<boolean>>(Promise.resolve(true));

  const save = useCallback((): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    last.current = last.current.then(async () => {
      const sent = latest.current;
      if (sent === kept.current) return true;
      setSaving({ state: "saving" });
      const result = await withDeadline(saveDetails(visitId, sent)).catch((e: unknown) => ({ visit: null, error: failedWords(e, t.outbox) }));
      if (result.visit === null) {
        setSaving({ state: "failed", error: result.error });
        return false;
      }
      kept.current = sent;
      if (latest.current === sent) setSaving({ state: "saved" });
      // Coming back to this page must show the new words, not the ones it opened with.
      router.refresh();
      return true;
    });
    return last.current;
  }, [visitId, router, t.outbox]);

  useEffect(() => onLogFlush(visitId, save), [visitId, save]);
  // Leaving the screen before the pause ends saves at once.
  useEffect(() => () => {
    if (timer.current) void save();
  }, [save]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (latest.current !== kept.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  function change(key: keyof typeof text, value: string) {
    const next = { ...latest.current, [key]: value };
    latest.current = next;
    setText(next);
    setSaving({ state: "saving" });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_AFTER_MS);
  }

  const field = (key: keyof typeof text, label: string, rows: number) => (
    <Field>
      <FieldLabel className="font-semibold">{label} <OptionalMark /></FieldLabel>
      <FieldControl
        render={<Textarea rows={rows} maxLength={SERVICE_LOG_TEXT_MAX} />}
        value={text[key]}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => change(key, e.target.value)}
      />
    </Field>
  );

  return (
    <Card>
      <CardBody className="gap-4">
        {field("servicesPerformed", t.submit.servicesPerformed, 4)}
        {field("additionalDetails", t.submit.additionalDetails, 3)}
        {saving.state === "failed" ? (
          <FieldStatus status="error" attached={false} role="alert">{saving.error}</FieldStatus>
        ) : (
          <span role="status" className="min-h-5 text-sm text-secondary">
            {saving.state === "saving" ? t.note.saving : saving.state === "saved" ? t.submit.detailsSaved : null}
          </span>
        )}
      </CardBody>
    </Card>
  );
}
