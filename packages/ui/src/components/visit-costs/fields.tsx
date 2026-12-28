"use client";

import { useImperativeHandle, useRef, useState, type ChangeEvent, type KeyboardEvent, type Ref } from "react";
import { Button, Field, FieldControl, FieldDescription, FieldLabel, FieldStatus, Input, Label, NativeSelect, Textarea } from "@wizeworks/silicaui-react";
import { EXPENSE_CATEGORIES, EXPENSE_MAX_CENTS, RECEIPT_MAX_BYTES, type ExpenseCategory, type VisitTrip } from "@tendline/contracts";
import { mileageCents } from "@tendline/domain";
import { fieldFormat, fileDropWords, milesText, terms, visitCostWords, type Lang } from "@tendline/i18n";
import { Camera, FileText, X } from "../../icons";
import type { CostExpense, Costs } from "./costs";

/** What a form that holds these fields asks of them. `read`: what was typed, or null once the field to put right says so. */
export interface CostFields<T> {
  read: () => T | null;
  typed: () => boolean;
}

const decimal = (s: string) => s.replace(/[^\d.]/g, "");
const tenths = (n: number) => Math.round(n * 10) / 10;
const isCategory = (v: string): v is ExpenseCategory => (EXPENSE_CATEGORIES as readonly string[]).includes(v);

/** EXP-02: the miles, and why only when other miles were worked out. `trip`: null on a log that is not saved yet. */
export function MilesFields({ ref, id, lang, trip, miles }: { ref: Ref<CostFields<Costs["miles"]>>; id: string; lang: Lang; trip: VisitTrip | null; miles: Costs["miles"] }) {
  const w = visitCostWords(lang);
  const worked = trip?.calculatedMiles ?? null;
  const first = miles ? String(miles.typed) : worked ? String(worked) : "";
  const [typed, setTyped] = useState(first);
  const [reason, setReason] = useState(miles?.reason ?? "");
  const [error, setError] = useState<"miles" | "reason" | null>(null);
  const n = tenths(Number(typed));
  const valid = typed !== "" && Number.isFinite(n) && n >= 0.1 && n <= 500;
  const differs = worked !== null && valid && n !== worked;
  const whole = trip?.from === "home" && trip.roadMiles === null;
  const pays = trip?.rateMills && valid && !whole ? mileageCents(n, trip.rateMills) : null;

  useImperativeHandle(ref, () => ({
    typed: () => typed !== first || reason !== (miles?.reason ?? ""),
    read: () => {
      const bad = !valid ? "miles" : differs && !reason.trim() ? "reason" : null;
      setError(bad);
      if (!bad) return { typed: n, reason: differs ? reason.trim() : null };
      document.getElementById(`${id}-${bad}`)?.focus();
      return null;
    },
  }));

  return (
    <>
      <Field invalid={error === "miles"}>
        <FieldLabel>{w.milesLabel}</FieldLabel>
        <FieldControl
          id={`${id}-miles`}
          render={<Input inputMode="decimal" />}
          value={typed}
          autoComplete="off"
          aria-invalid={error === "miles" || undefined}
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            setTyped(decimal(e.target.value));
            setError(null);
          }}
        />
        {(whole || worked !== null) && (
          <FieldDescription>
            {whole ? w.wholeDrive : trip!.from === "none" ? w.firstVisit : trip!.commuteMiles > 0 ? w.weWorkedOutLess(milesText(worked!, lang), milesText(trip!.commuteMiles, lang)) : w.weWorkedOut(milesText(worked!, lang))}
          </FieldDescription>
        )}
        {error === "miles" && <FieldStatus status="error" attached={false}>{w.milesRange}</FieldStatus>}
      </Field>
      {differs && (
        <Field invalid={error === "reason"}>
          <FieldLabel>{w.why}</FieldLabel>
          <FieldControl
            id={`${id}-reason`}
            render={<Textarea rows={2} />}
            value={reason}
            maxLength={500}
            aria-invalid={error === "reason" || undefined}
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              setReason(e.target.value);
              setError(null);
            }}
          />
          {error === "reason" && <FieldStatus status="error" attached={false}>{w.sayWhy}</FieldStatus>}
        </Field>
      )}
      {pays !== null && (
        <p className="flex items-baseline justify-between gap-3 border-t border-base-300 pt-4 font-semibold" aria-live="polite">
          <span>{w.pays}</span>
          <span className="tabular-nums">{fieldFormat(lang).money(pays)}</span>
        </p>
      )}
    </>
  );
}

const ACCEPT = "image/*,application/pdf,.heic";
const isReceipt = (f: File) => f.type.startsWith("image/") || f.type === "application/pdf" || /\.heic$/i.test(f.name);

/** EXP-03: one expense: what for, how much, a note, and its receipt. */
export function ExpenseFields({ ref, id, lang, expense, disabled = false }: { ref: Ref<CostFields<CostExpense>>; id: string; lang: Lang; expense: CostExpense | null; disabled?: boolean }) {
  const w = visitCostWords(lang);
  const names = terms(lang).expenseCategory;
  const [category, setCategory] = useState<ExpenseCategory | "">(expense?.category ?? "");
  const firstAmount = expense ? (expense.amountCents / 100).toFixed(2) : "";
  const [amount, setAmount] = useState(firstAmount);
  const [note, setNote] = useState(expense?.note ?? "");
  const [file, setFile] = useState<File | null>(expense?.file ?? null);
  const [kept, setKept] = useState(expense?.receipt ?? false);
  const [error, setError] = useState<{ at: "category" | "amount" | "note" | "receipt"; text: string } | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  /** A field that changes drops its own error: it may be right now. */
  const change = (at: NonNullable<typeof error>["at"], set: () => void) => {
    set();
    setError((e) => (e?.at === at ? null : e));
  };
  const problem = (at: NonNullable<typeof error>["at"]) => error?.at === at && <FieldStatus status="error" attached={false} role="alert">{error.text}</FieldStatus>;

  useImperativeHandle(ref, () => ({
    typed: () => category !== (expense?.category ?? "") || amount !== firstAmount || note !== (expense?.note ?? "") || file !== (expense?.file ?? null) || kept !== (expense?.receipt ?? false),
    read: () => {
      const cents = /^\d{1,6}(\.\d{1,2})?$/.test(amount) ? Math.round(Number(amount) * 100) : 0;
      const bad = !isCategory(category)
        ? { at: "category" as const, text: w.chooseCategory }
        : cents < 1
          ? { at: "amount" as const, text: w.amountFormat }
          : cents > EXPENSE_MAX_CENTS
            ? { at: "amount" as const, text: w.amountMost }
            : category === "other" && !note.trim()
              ? { at: "note" as const, text: w.sayWhat }
              : null;
      setError(bad);
      if (bad || !isCategory(category)) {
        document.getElementById(`${id}-${bad?.at}`)?.focus();
        return null;
      }
      return { key: expense?.key ?? crypto.randomUUID(), id: expense?.id ?? null, category, amountCents: cents, note: note.trim() || null, receipt: kept, file };
    },
  }));

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const next = e.target.files?.[0];
    // The same file again is a change too.
    e.target.value = "";
    if (!next) return;
    const say = fileDropWords(lang);
    const why = !isReceipt(next) ? say.type(next.name) : next.size > RECEIPT_MAX_BYTES ? say.size(next.name) : null;
    setError(why ? { at: "receipt", text: why } : null);
    if (why) return;
    setFile(next);
    setKept(false);
  }

  return (
    <>
      <div className="@container">
        <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={`${id}-category`}>{w.whatFor}</Label>
            <NativeSelect id={`${id}-category`} value={category} disabled={disabled} aria-invalid={error?.at === "category" || undefined} onChange={(e) => change("category", () => setCategory(isCategory(e.target.value) ? e.target.value : ""))}>
              <option value="" disabled>{w.choose}</option>
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{names[c]}</option>)}
            </NativeSelect>
            {problem("category")}
          </div>
          <Field invalid={error?.at === "amount"}>
            <FieldLabel>{w.amount}</FieldLabel>
            <FieldControl
              id={`${id}-amount`}
              render={<Input inputMode="decimal" placeholder="0.00" />}
              value={amount}
              autoComplete="off"
              disabled={disabled}
              aria-invalid={error?.at === "amount" || undefined}
              onChange={(e: ChangeEvent<HTMLInputElement>) => change("amount", () => setAmount(decimal(e.target.value)))}
            />
            {problem("amount")}
          </Field>
        </div>
      </div>
      <Field invalid={error?.at === "note"}>
        <FieldLabel>{category === "other" ? w.whatItWas : <>{w.note} <span className="font-normal text-secondary">{w.optional}</span></>}</FieldLabel>
        <FieldControl
          id={`${id}-note`}
          value={note}
          maxLength={300}
          autoComplete="off"
          disabled={disabled}
          aria-invalid={error?.at === "note" || undefined}
          onChange={(e: ChangeEvent<HTMLInputElement>) => change("note", () => setNote(e.target.value))}
        />
        {problem("note")}
      </Field>
      <div className="flex flex-col items-start gap-1.5">
        {file || kept ? (
          <span className="flex max-w-full items-center gap-2">
            <FileText aria-hidden className="size-5 shrink-0" />
            <span className="min-w-0 truncate">{file ? file.name : w.receipt}</span>
            <Button type="button" variant="ghost" shape="square" disabled={disabled} aria-label={w.removeReceipt} title={w.removeReceipt} onClick={() => { setFile(null); setKept(false); }}>
              <X aria-hidden />
            </Button>
          </span>
        ) : (
          <Button type="button" disabled={disabled} onClick={() => picker.current?.click()}>
            <Camera aria-hidden />
            {w.addReceipt}
          </Button>
        )}
        <input ref={picker} type="file" hidden aria-label={w.addReceipt} accept={ACCEPT} onChange={pick} />
        {problem("receipt")}
      </div>
    </>
  );
}

/** Enter in a field of a line that is open inside a bigger form is for that line, not for the whole form. */
export const enterHere = (go: () => void) => (e: KeyboardEvent<HTMLElement>) => {
  if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
  e.preventDefault();
  go();
};
