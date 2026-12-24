"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardBody, FieldStatus, Heading } from "@wizeworks/silicaui-react";
import { LOG_KEYS, SERVICE_LOG_TEXT_MAX, type NoteAnswer, type NoteAnswers, type ServiceLogDetails, type ServiceLogForm } from "@tendline/contracts";
import { logAnswers, logDetails, unfinishedLogFields } from "@tendline/domain";
import { logFieldLabel } from "@tendline/i18n";
import { saveDetails } from "@/app/visits/[id]/note/actions";
import { useWords } from "@/components/lang";
import { NoteControl } from "@/components/note/note-control";
import { onLogFlush, type FlushState } from "@/lib/log-flush";
import { failedWords, withDeadline } from "@/lib/settle";

/** How long typing has to pause before the words are saved. */
const SAVE_AFTER_MS = 1200;
type Saving = { state: "idle" | "saving" | "saved" } | { state: "failed"; error: string };

/**
 * VISIT-27, VISIT-28 (D-146): what was done, on the service's own form. Services
 * performed is always on it and always required. It saves a moment after each
 * change until the visit is submitted; then it only reads.
 */
export function DetailsCard({ visitId, details, form, open }: { visitId: string; details: ServiceLogDetails; form: ServiceLogForm; open: boolean }) {
  return open ? <DetailsForm visitId={visitId} details={details} form={form} /> : <DetailsRead details={details} form={form} />;
}

function DetailsRead({ details, form }: { details: ServiceLogDetails; form: ServiceLogForm }) {
  const { lang, t } = useWords();
  const answers = logAnswers(details);
  const said = (a: NoteAnswer) => (Array.isArray(a) ? a.join(", ") : typeof a === "boolean" ? (a ? t.note.yes : t.note.no) : String(a));
  const rows = form.fields.flatMap((x) => (answers[x.key] === undefined ? [] : [{ key: x.key, title: logFieldLabel(x, lang), text: said(answers[x.key]!) }]));
  if (!rows.length) return null;
  return (
    <Card>
      <CardBody className="gap-4">
        {rows.map((r) => (
          <section key={r.key} className="flex flex-col gap-1">
            <Heading level={2} size={6}>{r.title}</Heading>
            <p className="max-w-prose whitespace-pre-line break-words">{r.text}</p>
          </section>
        ))}
      </CardBody>
    </Card>
  );
}

function DetailsForm({ visitId, details, form }: { visitId: string; details: ServiceLogDetails; form: ServiceLogForm }) {
  const router = useRouter();
  const { lang, t } = useWords();
  const [answers, setAnswers] = useState<NoteAnswers>(() => logAnswers(details));
  const [saving, setSaving] = useState<Saving>({ state: "idle" });
  /** Submit visit was pressed with something empty: it is marked until it is answered. */
  const [tried, setTried] = useState(false);
  const latest = useRef(answers);
  const kept = useRef(answers);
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
      const result = await withDeadline(saveDetails(visitId, logDetails(sent))).catch((e: unknown) => ({ visit: null, error: failedWords(e, t.outbox) }));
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

  const flush = useCallback(async (): Promise<FlushState> => {
    if (!(await save())) return "failed";
    const [first] = unfinishedLogFields(form.fields, logDetails(latest.current));
    if (!first) return "saved";
    setTried(true);
    const box = document.getElementById(`field-${first.key}`);
    box?.scrollIntoView({ block: "center" });
    box?.querySelector<HTMLElement>("textarea, input, button")?.focus({ preventScroll: true });
    return "missing";
  }, [save, form.fields]);

  useEffect(() => onLogFlush(visitId, flush), [visitId, flush]);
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

  function change(key: string, value: NoteAnswer | undefined) {
    const next = { ...latest.current };
    if (value === undefined) delete next[key];
    else next[key] = value;
    latest.current = next;
    setAnswers(next);
    setSaving({ state: "saving" });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_AFTER_MS);
  }

  const missing = tried ? new Set(unfinishedLogFields(form.fields, logDetails(answers)).map((x) => x.key)) : new Set<string>();
  return (
    <Card>
      <CardBody className="@container gap-4">
        <Heading level={2} size={5}>{t.submit.whatWasDone}</Heading>
        {form.fields.map((x) => (
          <NoteControl
            key={x.key}
            field={{ ...x, label: logFieldLabel(x, lang) }}
            value={answers[x.key]}
            behaviors={[]}
            steps={[]}
            disabled={false}
            missing={missing.has(x.key)}
            missingText={x.key === LOG_KEYS.performed ? t.submit.performedNeeded : undefined}
            max={x.key === LOG_KEYS.performed || x.key === LOG_KEYS.details ? SERVICE_LOG_TEXT_MAX : undefined}
            onChange={(v) => change(x.key, v)}
          />
        ))}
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
