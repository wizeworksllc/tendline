"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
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
  MetadataItem,
  MetadataList,
  Textarea,
} from "@wizeworks/silicaui-react";
import { NOTE_ANSWER_LIMITS, type LocalTime, type NoteAnswer, type NoteAnswers, type NoteField, type SessionNotePage } from "@tendline/contracts";
import { needsAnswer, sentenceCount, tooShort } from "@tendline/domain";
import { ConsequenceDialog, type ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { Car, ChevronLeft, CircleAlert, CircleCheck, Lock } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { AppBar, PAGE } from "@/components/app-bar";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { clientName } from "@/lib/format";
import { answered, compact, progress } from "@/lib/note";
import { listOutbox, OUTBOX_EVENT } from "@/lib/outbox";
import { sendOrQueue } from "@/lib/send-or-queue";
import { failedWords, withDeadline } from "@/lib/settle";
import { noteImpact, saveNote, signNote } from "./actions";
import { Dictate } from "./dictate";

/** How long typing has to pause before the draft is saved. */
const SAVE_AFTER_MS = 1200;

// queued: no signal, so the answers wait on this phone and send later (VISIT-06).
type Saving = { state: "saved" } | { state: "pending" } | { state: "saving" } | { state: "queued" } | { state: "failed"; error: string };

/**
 * VISIT-07, VISIT-09: the session note. One control per field kind, saved a
 * moment after each change, then signed once. Signing locks the note and
 * submits the visit; the API approves it on its own when the agency allows.
 *
 * `inVisit`: the note as a card on the visit screen from 1024 px, beside the
 * plan and the visit (the consultant app mockup). Answers save the same way;
 * signing waits for check-out, on the note's own screen.
 */
export function NoteForm({ initial, today, inVisit = false, ai = false }: { initial: SessionNotePage; today: string; inVisit?: boolean; ai?: boolean }) {
  const router = useRouter();
  const { t, terms, f } = useWords();
  const [page, setPage] = useState(initial);
  const [answers, setAnswers] = useState<NoteAnswers>(initial.note?.answers ?? {});
  const [saving, setSaving] = useState<Saving>({ state: "saved" });
  const [missing, setMissing] = useState<Set<string>>(new Set());
  const [signing, startSigning] = useTransition();
  // The confirm dialog: open, what signing changes (null while it loads), and why it can't go ahead.
  const [confirming, setConfirming] = useState(false);
  const [impact, setImpact] = useState<ConsequenceLine[] | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const latest = useRef(answers);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const run = useRef(0);

  const { visit, template, note, lock } = page;
  const locked = lock !== null;
  const fields = template?.fields ?? [];
  const { done, of } = progress(fields, answers, page);
  // APPR-03: after a send-back the page opens on the signed version, and the fix is signed as a new one.
  const justSigned = note?.signedAt && (!initial.note?.signedAt || note.version !== initial.note.version);
  // The footer names what is still missing, and shrinks as each one is answered.
  const stillMissing = fields.filter((field) => missing.has(field.key));
  const footerError = stillMissing.length ? t.note.answerFirst(stillMissing.map((field) => field.label).join(", ")) : null;

  const save = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const mine = ++run.current;
    setSaving({ state: "saving" });
    const answers = compact(latest.current);
    const sent = await sendOrQueue(() => saveNote(visit.id, answers), "note", visit.id, { answers }, { client: clientName(visit.client), what: t.note.what });
    if (sent.queued) {
      if (mine === run.current) setSaving({ state: "queued" });
      return true;
    }
    const result = sent.result ?? { page: null, error: t.outbox.failed };
    if (mine !== run.current) return result.error === null; // a newer save is on its way
    if (result.page === null) {
      setSaving({ state: "failed", error: result.error });
      return false;
    }
    setPage(result.page);
    setSaving({ state: "saved" });
    return true;
  }, [visit.id, t.note.what, t.outbox.failed]);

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

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // When the waiting answers leave the phone, say they are saved, or why the office refused them.
  useEffect(() => {
    if (saving.state !== "queued") return;
    const check = () =>
      void listOutbox().then((items) => {
        const mine = items.find((i) => i.item.kind === "note" && i.item.visitId === visit.id);
        if (!mine) setSaving({ state: "saved" });
        else if (mine.refused) setSaving({ state: "failed", error: mine.refused });
      });
    window.addEventListener(OUTBOX_EVENT, check);
    return () => window.removeEventListener(OUTBOX_EVENT, check);
  }, [saving.state, visit.id]);

  async function back(e: React.MouseEvent) {
    if (saving.state !== "pending") return;
    e.preventDefault();
    if (await save()) router.push("/");
  }

  /** Ask first: every required answer, then what signing will change, from the API. */
  async function askToSign() {
    const empty = fields.filter(
      (field) => (needsAnswer(field, page) && !answered(latest.current[field.key])) || tooShort(field, latest.current[field.key]),
    );
    if (empty.length) {
      setMissing(new Set(empty.map((field) => field.key)));
      document.getElementById(`field-${empty[0]!.key}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setImpact(null);
    setConfirmError(null);
    setConfirming(true);
    try {
      const result = await noteImpact(visit.id);
      if (result.lines) setImpact(result.lines);
      else setConfirmError(result.error);
    } catch {
      setConfirmError(t.note.impactFailed);
    }
  }

  function sign() {
    setConfirmError(null);
    startSigning(async () => {
      if (timer.current) clearTimeout(timer.current);
      run.current++;
      // PLAT-08: a sign that never answers, or a release mid-sign, still comes back with a message.
      const result = await withDeadline(signNote(visit.id, compact(latest.current))).catch((e: unknown) => ({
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
      // From 1024 px the page panel scrolls, not the window (navigation.md §5).
      window.scrollTo({ top: 0, behavior: "smooth" });
      document.querySelector(".app-canvas")?.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  if (inVisit) {
    return (
      <Card>
        <CardBody className="gap-5">
          {/* The save state takes the row below the title when both don't fit, as on a phone. */}
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
            <div className="flex min-w-0 flex-col gap-0.5">
              <Heading level={2} size={6}>{t.note.title}</Heading>
              {/* PLAT-08: the heading says what it is; the template's name and version are office words. */}
              {of > 0 && <span className="text-sm text-secondary">{t.note.progress(done, of)}</span>}
            </div>
            <SaveState saving={saving} savedAt={note?.savedAt ?? null} idle={t.note.notStarted} today={today} locked={false} />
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
          {fields.map((field) => (
            <NoteControl key={field.key} field={field} value={answers[field.key]} behaviors={page.behaviors} steps={page.steps} disabled={false} missing={false} onChange={(v) => change(field.key, v)} />
          ))}
        </CardBody>
      </Card>
    );
  }

  return (
    <>
      <AppBar
        start={
          <Link href="/" onClick={back} aria-label={t.note.backToToday} className="btn btn-ghost btn-square -ml-2">
            <ChevronLeft aria-hidden />
          </Link>
        }
        title={t.note.title}
        end={
          <SaveState
            saving={saving}
            savedAt={note?.signedAt ? null : (note?.savedAt ?? null)}
            idle={note?.signedAt ? t.note.notChangedYet : t.note.notStarted}
            today={today}
            locked={locked}
          />
        }
      />

      <main className={`${PAGE} flex flex-col gap-5 pb-44 lg:pb-12`}>
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,48rem)_minmax(16rem,22rem)] lg:items-start lg:gap-8">
        <div className="flex flex-col gap-0.5 lg:sticky lg:top-6 lg:order-2">
          <span className="font-semibold">
            {clientName(visit.client)} · {visit.service.name}
          </span>
          <span className="text-sm text-secondary">
            {f.label(f.shortDay(visit.scheduledStart.day))}
            {visit.checkIn && `, ${f.clock(visit.checkIn.time)}`}
            {template && ` · ${template.name}`}
            {of > 0 && !locked && ` · ${t.note.progress(done, of)}`}
          </span>
          {/* EXP-02: the miles and expenses can change until the note is signed. */}
          {visit.status === "in_progress" && visit.checkOut && !note?.signedAt && (
            <Link href={`/visits/${visit.id}/check-out`} className="btn btn-sm mt-2 self-start">
              <Car aria-hidden />
              {t.note.milesAndExpenses}
            </Link>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-5 lg:order-1">

        {justSigned ? (
          <Alert color="success" variant="soft">
            <CircleCheck aria-hidden />
            <AlertContent>
              <AlertTitle>{visit.status === "approved" ? t.note.signedApproved : t.note.signedSent}</AlertTitle>
              <AlertDescription>
                {visit.status === "approved"
                  ? t.note.signedApprovedText
                  : t.note.signedSentText}
              </AlertDescription>
            </AlertContent>
          </Alert>
        ) : (
          lock && (
            <Alert color={lock === "signed" ? "success" : "info"} variant="soft">
              {lock === "signed" ? <CircleCheck aria-hidden /> : <Lock aria-hidden />}
              <AlertContent>
                <AlertTitle>
                  {lock === "signed" && note?.signedAt
                    ? t.note.signed(note.signedAt.day === today ? f.clock(note.signedAt.time) : f.shortDay(note.signedAt.day), note.signedBy?.name ?? null)
                    : lock === "no_kind" || lock === "no_template" || lock === "not_started"
                      ? t.note.notYet
                      : t.note.cantChange}
                </AlertTitle>
                <AlertDescription>{terms.noteLock[lock]}</AlertDescription>
              </AlertContent>
            </Alert>
          )
        )}

        {visit.status === "sent_back" && !locked && (
          <Alert color="warning" variant="soft">
            <CircleAlert aria-hidden />
            <AlertContent>
              <AlertTitle>
                {page.sentBack?.by ? t.note.sentBackBy(page.sentBack.by.name) : t.note.sentBackOffice}
                {page.sentBack && `, ${f.shortDay(page.sentBack.at.day)}`}
              </AlertTitle>
              <AlertDescription>
                {page.sentBack?.comment && <span className="mb-1 block whitespace-pre-line font-semibold">“{page.sentBack.comment}”</span>}
                {t.note.sentBackText}
              </AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {saving.state === "failed" && (
          <Alert color="error" variant="soft" role="alert">
            <CircleAlert aria-hidden />
            <AlertContent>
              <AlertTitle>{t.note.notSavedTitle}</AlertTitle>
              <AlertDescription>{saving.error}</AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {!locked && note?.aiDrafted && <p className="text-sm text-secondary">{t.note.aiDrafted}</p>}

        {ai && !locked && template && (
          <Dictate
            visitId={visit.id}
            flush={async () => {
              if (saving.state === "pending") await save();
            }}
            onFilled={(result) => {
              const next = result.page.note?.answers ?? {};
              latest.current = next;
              setAnswers(next);
              setPage(result.page);
              setSaving({ state: "saved" });
              if (result.filled.length) setMissing((m) => new Set([...m].filter((k) => !result.filled.includes(k))));
            }}
          />
        )}

        {locked ? (
          template && note && <ReadOnlyNote fields={fields} answers={note.answers} />
        ) : (
          template && (
            <div className="flex flex-col gap-6">
              {fields.map((field) => (
                <NoteControl
                  key={field.key}
                  field={field}
                  value={answers[field.key]}
                  behaviors={page.behaviors}
                  steps={page.steps}
                  disabled={signing}
                  missing={missing.has(field.key)}
                  onChange={(v) => change(field.key, v)}
                />
              ))}
            </div>
          )
        )}
        </div>
        </div>
      </main>

      <ActionFooter>
        {locked ? (
          <Button render={<Link href="/" />} size="lg" className="w-full md:w-auto md:px-8">
            {t.note.backToToday}
          </Button>
        ) : (
          <>
            {footerError && (
              <div role="alert" className="flex items-start gap-2 text-sm text-error outline-none">
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                {footerError}
              </div>
            )}
            {!footerError && <p className="text-sm text-secondary">{visit.checkOut ? t.note.signText : t.note.signAfterEnd}</p>}
            {/* PLAT-08: a note can't be signed while the visit runs, so the action then is ending it. */}
            {visit.checkOut ? (
              <Button color="primary" size="lg" className="w-full md:w-auto md:px-8" onClick={() => void askToSign()} disabled={signing}>
                {t.note.signAndSubmit}
              </Button>
            ) : (
              <Button render={<Link href={`/visits/${visit.id}/check-out`} />} color="primary" size="lg" className="w-full md:w-auto md:px-8">
                {t.visit.endVisit}
              </Button>
            )}
          </>
        )}
      </ActionFooter>

      <ConsequenceDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t.note.confirmTitle(clientName(visit.client))}
        lines={impact}
        error={confirmError}
        loadingLabel={t.note.impactLoading}
        confirmLabel={t.note.signAndSubmit}
        pendingLabel={t.note.signing}
        cancelLabel={t.note.keepEditing}
        pending={signing}
        onConfirm={sign}
      />
    </>
  );
}

/** A signed or closed note, as text to read rather than greyed-out boxes. */
function ReadOnlyNote({ fields, answers }: { fields: NoteField[]; answers: NoteAnswers }) {
  const { t } = useWords();
  return (
    <Card>
      <CardBody>
        <MetadataList layout="stack">
          {fields.map((f) => {
            const a = answers[f.key];
            return (
              <MetadataItem key={f.key} label={f.label} className={answered(a) ? "whitespace-pre-line" : "text-secondary"}>
                {!answered(a)
                  ? t.note.noAnswer
                  : Array.isArray(a)
                    ? a.length ? a.join(", ") : f.kind === "plan_steps" ? t.note.noneUsed : t.note.noneSeen
                    : typeof a === "boolean"
                      ? a ? t.note.yes : t.note.no
                      : typeof a === "number"
                        ? <span className="font-mono">{a}</span>
                        : a}
              </MetadataItem>
            );
          })}
        </MetadataList>
      </CardBody>
    </Card>
  );
}

function SaveState({ saving, savedAt, idle, today, locked }: { saving: Saving; savedAt: LocalTime | null; idle: string; today: string; locked: boolean }) {
  const { t, f } = useWords();
  let text: string;
  if (saving.state === "pending" || saving.state === "saving") text = t.note.saving;
  else if (saving.state === "failed") text = t.note.notSaved;
  else if (saving.state === "queued") text = t.note.savedOnDevice;
  else if (locked) text = "";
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
  behaviors: string[];
  /** The steps of the client's plan, for a plan_steps field. */
  steps: string[];
  disabled: boolean;
  missing: boolean;
  onChange: (v: NoteAnswer | undefined) => void;
}

/** The label, with "(optional)" on fields that may stay empty. */
const labelOf = (f: NoteField) => (f.required ? f.label : <>{f.label} <OptionalMark /></>);

function NoteControl({ field: f, value, behaviors, steps, disabled, missing, onChange }: ControlProps) {
  const { t } = useWords();
  const missingText = tooShort(f, value) && f.minSentences ? t.note.moreSentences(f.minSentences) : t.note.answerThis;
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
        {long && f.minSentences && <FieldDescription>{t.note.sentences(f.minSentences, typeof value === "string" ? sentenceCount(value) : 0)}</FieldDescription>}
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
          <CheckboxGroup value={picked} onValueChange={(v) => onChange(v.length ? v : undefined)} disabled={disabled} color="primary" className="gap-0">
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
