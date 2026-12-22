"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardBody,
  CheckboxGroup,
  CheckboxOption,
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
  FieldStatus,
  Fieldset,
  FieldsetLegend,
  Filter,
  FilterItem,
  Heading,
  Textarea,
} from "@wizeworks/silicaui-react";
import { NOTE_ANSWER_LIMITS, type IndividualNote, type LocalTime, type NoteAnswer, type NoteAnswers, type NoteField, type NoteLock, type NotePlanChoices, type NoteTemplate } from "@tendline/contracts";
import { needsAnswer, sentenceCount, tooShort } from "@tendline/domain";
import { ConsequenceDialog, type ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { CircleAlert, CircleCheck, Lock, Save, Send } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { ReadOnlyNote } from "@/components/read-only-note";
import { useBeforeEnd, useNoteProgress } from "@/components/visit/running-visit";
import { answered, compact, progress, type NoteResult } from "@/lib/note";
import { listOutbox, OUTBOX_EVENT } from "@/lib/outbox";
import { failedWords, withDeadline } from "@/lib/settle";

/** How long typing has to pause before the draft is saved. */
const SAVE_AFTER_MS = 1200;

// queued: no signal, so the answers wait on this phone and send later (VISIT-06).
type Saving = { state: "saved" } | { state: "pending" } | { state: "saving" } | { state: "queued" } | { state: "failed"; error: string };

/** What the editor needs of a note, with a visit or with none. */
export interface EditorPage extends NotePlanChoices {
  template: NoteTemplate | null;
  note: IndividualNote | null;
  lock: NoteLock | null;
}

/** A save that sent, or that waits on the phone with no signal (VISIT-06). */
export type SaveOutcome<P> = { queued: true } | { queued: false; result: NoteResult<P> | null };

export interface NoteEditorProps<P extends EditorPage> {
  initial: P;
  today: string;
  /** Whom the note is about, for the confirm dialog. */
  about: string;
  /** Say from the start which started answers are too short: after a visit's check-out. */
  flagShort?: boolean;
  save: (answers: NoteAnswers) => Promise<SaveOutcome<P>>;
  /** Save the last changes and submit. */
  submit: (answers: NoteAnswers) => Promise<NoteResult<P>>;
  /** The visit whose note can wait on the phone: the editor watches it leave. */
  outboxVisit?: string;
  /** VISIT-13 (AI pack): dictation, on a visit's note. */
  dictate?: (h: { flush: () => Promise<void>; filled: (page: P, filled: string[]) => void }) => ReactNode;
  /** Under a submitted note: its addenda (VISIT-25). */
  afterLock?: (page: P) => ReactNode;
}

/**
 * VISIT-07, VISIT-09, VISIT-24, D-128: an individual note, with a visit or with
 * none. One control per field kind. It is a draft, saved a moment after each
 * change and with Save draft, until its writer submits it; then it locks for
 * good. A note is clinical: submitting it never submits a visit, and nobody
 * reviews it. A visit's service log is submitted on its own (SubmitVisit).
 */
export function NoteEditor<P extends EditorPage>({ initial, today, about, flagShort = false, save: persist, submit: send, outboxVisit, dictate, afterLock }: NoteEditorProps<P>) {
  const router = useRouter();
  const { t, terms, f } = useWords();
  const [page, setPage] = useState(initial);
  const [answers, setAnswers] = useState<NoteAnswers>(initial.note?.answers ?? {});
  const [saving, setSaving] = useState<Saving>({ state: "saved" });
  // After check-out an answer that is started but too short to submit says so from the start.
  const [missing, setMissing] = useState<Set<string>>(
    () => new Set(flagShort && !initial.lock ? (initial.template?.fields ?? []).filter((x) => tooShort(x, initial.note?.answers[x.key])).map((x) => x.key) : []),
  );
  // Submit was pressed with answers missing, so the row names them.
  const [asked, setAsked] = useState(false);
  // The note as the page opened: submitting refreshes the page around it, and "Submitted" must stay.
  const [first] = useState(initial.note);
  const [submitting, startSubmitting] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const latest = useRef(answers);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const run = useRef(0);

  const { template, note, lock } = page;
  const fields = template?.fields ?? [];
  const { done, of } = progress(fields, answers, page);
  useNoteProgress({ done, of });
  const justSubmitted = note?.submittedAt && !first?.submittedAt;
  // The row names what is still missing, and shrinks as each one is answered.
  const stillMissing = fields.filter((field) => missing.has(field.key));
  const rowError = asked && stillMissing.length ? t.note.answerFirst(stillMissing.map((field) => field.label).join(", ")) : null;

  const sendNow = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const mine = ++run.current;
    setSaving({ state: "saving" });
    const answers = compact(latest.current);
    const sent = await persist(answers);
    if (sent.queued) {
      if (mine === run.current) setSaving({ state: "queued" });
      return true;
    }
    const result: NoteResult<P> = sent.result ?? { page: null, error: t.outbox.failed };
    if (mine !== run.current) return result.error === null; // a newer save is on its way
    if (result.error !== null) {
      setSaving({ state: "failed", error: result.error });
      return false;
    }
    setPage(result.page);
    setSaving({ state: "saved" });
    return true;
  }, [persist, t.outbox.failed]);
  const last = useRef<Promise<boolean>>(Promise.resolve(true));
  const save = useCallback(() => (last.current = sendNow()), [sendNow]);
  // The visit does not end before the last answer is kept.
  useBeforeEnd("note", async () => (!timer.current && (await last.current) ? true : save()));

  function change(key: string, value: NoteAnswer | undefined) {
    const next = { ...latest.current };
    if (value === undefined) delete next[key];
    else next[key] = value;
    latest.current = next;
    setAnswers(next);
    if (missing.has(key) && answered(value) && !tooShort(fields.find((x) => x.key === key)!, value)) setMissing((m) => new Set([...m].filter((k) => k !== key)));
    setSaving({ state: "pending" });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_AFTER_MS);
  }

  // Keep what was typed if the phone leaves the page before the pause ends.
  useEffect(() => {
    const unsaved = saving.state === "pending" || saving.state === "saving";
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving.state]);

  // Leaving the screen before the pause ends saves at once.
  useEffect(() => () => {
    if (timer.current) void save();
  }, [save]);

  // When the waiting answers leave the phone, say they are saved, or why the office refused them.
  useEffect(() => {
    if (saving.state !== "queued" || !outboxVisit) return;
    const check = () =>
      void listOutbox().then((items) => {
        const mine = items.find((i) => i.item.kind === "note" && i.item.visitId === outboxVisit);
        if (!mine) setSaving({ state: "saved" });
        else if (mine.refused) setSaving({ state: "failed", error: mine.refused });
      });
    window.addEventListener(OUTBOX_EVENT, check);
    return () => window.removeEventListener(OUTBOX_EVENT, check);
  }, [saving.state, outboxVisit]);

  /** Ask first: every required answer, then confirm, since a submitted note never changes. */
  function askToSubmit() {
    const empty = fields.filter(
      (field) => (needsAnswer(field, page) && !answered(latest.current[field.key])) || tooShort(field, latest.current[field.key]),
    );
    if (empty.length) {
      setAsked(true);
      setMissing(new Set(empty.map((field) => field.key)));
      document.getElementById(`field-${empty[0]!.key}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setConfirmError(null);
    setConfirming(true);
  }

  function submit() {
    setConfirmError(null);
    startSubmitting(async () => {
      if (timer.current) clearTimeout(timer.current);
      run.current++;
      // PLAT-08: a submit that never answers, or a release mid-submit, still comes back with a message.
      const result: NoteResult<P> = await withDeadline(send(compact(latest.current))).catch((e: unknown) => ({
        page: null,
        error: failedWords(e, t.outbox),
      }));
      if (result.page === null) {
        setConfirmError(result.error);
        return;
      }
      setConfirming(false);
      setPage(result.page);
      setSaving({ state: "saved" });
      router.refresh();
    });
  }

  if (lock) {
    const at = note?.submittedAt;
    return (
      <>
        <Alert color={lock === "submitted" ? "success" : "info"} variant="soft">
          {lock === "submitted" ? <CircleCheck aria-hidden /> : <Lock aria-hidden />}
          <AlertContent>
            <AlertTitle>
              {lock === "submitted" && at
                ? justSubmitted
                  ? t.note.submittedTitle
                  : t.note.submitted(at.day === today ? f.clock(at.time) : f.shortDay(at.day), note?.submittedBy?.name ?? null)
                : lock === "closed"
                  ? t.note.cantChange
                  : t.note.notYet}
            </AlertTitle>
            <AlertDescription>{lock === "submitted" ? t.note.submittedText : terms.noteLock[lock]}</AlertDescription>
          </AlertContent>
        </Alert>
        {template && note && <ReadOnlyNote fields={fields} answers={note.answers} title={t.note.title} />}
        {lock === "submitted" && afterLock?.(page)}
      </>
    );
  }

  const left = of - done;
  const busy = saving.state === "pending" || saving.state === "saving";
  const lines: ConsequenceLine[] = [
    { tone: "main", result: t.note.locks, detail: t.note.locksText },
    { tone: "none", result: t.note.nothingElse, detail: t.note.nothingElseText },
  ];
  return (
    <Card className="@container">
      <CardBody className="gap-5">
        {/* The save state takes the row below the title when both don't fit, as on a phone. */}
        <div className="flex flex-col gap-0.5">
          <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-3">
            <Heading level={2} size={6}>{t.note.title}</Heading>
            {of > 0 && <span className="text-sm text-secondary">{t.note.progress(done, of)}</span>}
          </div>
          <SaveState saving={saving} savedAt={note?.savedAt ?? null} idle={t.note.notStarted} today={today} />
        </div>
        {saving.state === "failed" && (
          <Alert color="error" variant="soft" role="alert">
            <CircleAlert aria-hidden />
            <AlertContent>
              <AlertTitle>{t.note.notSavedTitle}</AlertTitle>
              <AlertDescription>{saving.error}</AlertDescription>
            </AlertContent>
          </Alert>
        )}
        {note?.aiDrafted && <p className="text-sm text-secondary">{t.note.aiDrafted}</p>}
        {dictate &&
          template &&
          dictate({
            flush: async () => {
              if (saving.state === "pending") await save();
            },
            filled: (next, filled) => {
              const kept = next.note?.answers ?? {};
              latest.current = kept;
              setAnswers(kept);
              setPage(next);
              setSaving({ state: "saved" });
              if (filled.length) setMissing((m) => new Set([...m].filter((k) => !filled.includes(k))));
            },
          })}
        {fields.map((field) => (
          <NoteControl
            key={field.key}
            field={field}
            value={answers[field.key]}
            behaviors={page.behaviors}
            steps={page.steps}
            disabled={submitting}
            missing={missing.has(field.key)}
            onChange={(v) => change(field.key, v)}
          />
        ))}
        {/* D-128: the note's own row. Save draft keeps it to come back to; Submit note locks it. */}
        <div className="flex flex-col gap-3 border-t border-base-300 pt-4 @lg:flex-row @lg:items-center">
          {rowError ? (
            <div role="alert" className="flex items-start gap-2 text-sm text-error @lg:mr-auto">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {rowError}
            </div>
          ) : (
            <p className="text-sm text-secondary @lg:mr-auto">{left > 0 ? `${t.note.left(left)}. ${t.note.draftText}` : t.note.submitText}</p>
          )}
          <div className="grid grid-cols-2 gap-2 @lg:flex">
            <Button onClick={() => void save()} disabled={submitting || saving.state === "saving"}>
              <Save aria-hidden />
              {busy ? t.note.savingDraft : t.note.saveDraft}
            </Button>
            <Button onClick={askToSubmit} disabled={submitting}>
              <Send aria-hidden />
              {t.note.submitNote}
            </Button>
          </div>
        </div>
      </CardBody>
      <ConsequenceDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t.note.confirmTitle(about)}
        lines={lines}
        error={confirmError}
        loadingLabel={t.note.submitting}
        confirmLabel={t.note.submitNote}
        pendingLabel={t.note.submitting}
        cancelLabel={t.note.keepEditing}
        pending={submitting}
        onConfirm={submit}
      />
    </Card>
  );
}

function SaveState({ saving, savedAt, idle, today }: { saving: Saving; savedAt: LocalTime | null; idle: string; today: string }) {
  const { t, f } = useWords();
  let text: string;
  if (saving.state === "pending" || saving.state === "saving") text = t.note.saving;
  else if (saving.state === "failed") text = t.note.notSaved;
  else if (saving.state === "queued") text = t.note.savedOnDevice;
  else if (savedAt) text = f.saved(savedAt, today);
  else text = idle;
  return (
    <span role="status" aria-live="polite" className={`shrink-0 text-sm ${saving.state === "failed" ? "text-error" : "text-secondary"}`}>
      {text}
    </span>
  );
}

interface ControlProps {
  field: NoteField;
  value: NoteAnswer | undefined;
  behaviors: readonly string[];
  /** The steps of the client's plan, for a plan_steps field. */
  steps: readonly string[];
  disabled: boolean;
  missing: boolean;
  onChange: (v: NoteAnswer | undefined) => void;
}

/** The label, with "(optional)" on fields that may stay empty. */
const labelOf = (f: NoteField) => (f.required ? f.label : <>{f.label} <OptionalMark /></>);

function NoteControl({ field: f, value, behaviors, steps, disabled, missing, onChange }: ControlProps) {
  const { t } = useWords();
  const missingText = tooShort(f, value) && f.minSentences && typeof value === "string" ? t.note.moreSentences(f.minSentences - sentenceCount(value)) : t.note.answerThis;
  const id = `field-${f.key}`;
  const L = NOTE_ANSWER_LIMITS;

  if (f.kind === "short_text" || f.kind === "long_text" || f.kind === "number") {
    const long = f.kind === "long_text";
    return (
      <Field id={id} disabled={disabled} className="scroll-mt-20">
        <FieldLabel className="font-semibold">{labelOf(f)}</FieldLabel>
        {f.kind === "number" ? (
          <NumberControl value={typeof value === "number" ? value : undefined} invalid={missing} onChange={onChange} />
        ) : (
          <FieldControl
            render={long ? <Textarea rows={4} /> : undefined}
            value={typeof value === "string" ? value : ""}
            maxLength={long ? L.longText : L.shortText}
            autoComplete="off"
            aria-invalid={missing || undefined}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value || undefined)}
          />
        )}
        {f.hint && <FieldDescription>{f.hint}</FieldDescription>}
        {long && f.minSentences && !missing && <FieldDescription>{t.note.sentences(f.minSentences)}</FieldDescription>}
        {missing && <FieldStatus status="error" attached={false}>{missingText}</FieldStatus>}
      </Field>
    );
  }

  if (f.kind === "choice" || f.kind === "yes_no") {
    const options = f.kind === "yes_no" ? [t.note.yes, t.note.no] : (f.options ?? []);
    const current = f.kind === "yes_no" ? (value === true ? t.note.yes : value === false ? t.note.no : undefined) : typeof value === "string" ? value : undefined;
    return (
      <Fieldset id={id} className="scroll-mt-20 gap-2">
        <FieldsetLegend>{labelOf(f)}</FieldsetLegend>
        <Filter
          color="primary"
          value={current}
          disabled={disabled}
          resetLabel={t.note.clear(f.label)}
          onValueChange={(v) => onChange(v === undefined ? undefined : f.kind === "yes_no" ? v === t.note.yes : v)}
          className="flex-wrap"
        >
          {options.map((o) => (
            <FilterItem key={o} value={o} className="min-h-11 px-4">
              {o}
            </FilterItem>
          ))}
        </Filter>
        {f.hint && <p className="text-sm text-secondary">{f.hint}</p>}
        {missing && <FieldStatus status="error" attached={false}>{missingText}</FieldStatus>}
      </Fieldset>
    );
  }

  // multi_choice, behaviors and plan_steps: a box for each option.
  const picked = Array.isArray(value) ? value : [];
  const fromPlan = f.kind === "behaviors" ? behaviors : f.kind === "plan_steps" ? steps : null;
  // Keep a saved answer the plan no longer lists, so signing never drops it silently.
  const options = fromPlan ? [...fromPlan, ...picked.filter((p) => !fromPlan.includes(p))] : (f.options ?? []);
  return (
    <Fieldset id={id} className="scroll-mt-20 gap-2">
      <FieldsetLegend>{labelOf(f)}</FieldsetLegend>
      {options.length === 0 ? (
        <p className="text-sm text-secondary">{f.kind === "plan_steps" ? t.note.noSteps : t.note.noBehaviors}</p>
      ) : (
        <>
          <CheckboxGroup value={picked} onValueChange={(v) => onChange(v.length ? v : undefined)} disabled={disabled} color="primary" className="gap-0 @lg:grid @lg:grid-cols-2 @lg:gap-x-5">
            {options.map((o) => (
              <CheckboxOption key={o} value={o} className="min-h-11">
                {o}
              </CheckboxOption>
            ))}
          </CheckboxGroup>
          {/* A plan list must be answerable when nothing on it happened: an empty list is that answer. */}
          {fromPlan && (
            <CheckboxGroup
              value={Array.isArray(value) && value.length === 0 ? ["none"] : []}
              onValueChange={(v) => onChange(v.length ? [] : undefined)}
              disabled={disabled}
              color="primary"
              className="gap-0 border-t border-base-300 pt-1"
            >
              <CheckboxOption value="none" className="min-h-11">
                {f.kind === "plan_steps" ? t.note.noneUsed : t.note.noneSeen}
              </CheckboxOption>
            </CheckboxGroup>
          )}
        </>
      )}
      {/* With nothing in the plan to pick, the line above says so; a hint about the targets would describe a list that isn't there. */}
      {options.length > 0 && (f.hint || fromPlan) && (
        <p className="text-sm text-secondary">{f.hint ?? (f.kind === "plan_steps" ? t.note.fromSteps : t.note.fromPlan)}</p>
      )}
      {missing && <FieldStatus status="error" attached={false}>{missingText}</FieldStatus>}
    </Fieldset>
  );
}

/** A number typed as text, so a half-typed "1." is kept until it is a number. */
function NumberControl({ value, invalid, onChange }: { value: number | undefined; invalid: boolean; onChange: (v: number | undefined) => void }) {
  const [text, setText] = useState(value === undefined ? "" : String(value));
  return (
    <FieldControl
      type="text"
      inputMode="decimal"
      value={text}
      autoComplete="off"
      className="font-mono"
      aria-invalid={invalid || undefined}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
        const t = e.target.value;
        setText(t);
        const n = Number(t);
        if (t.trim() === "") onChange(undefined);
        else if (Number.isFinite(n)) onChange(n);
      }}
    />
  );
}
