"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Field, FieldControl, FieldDescription, FieldLabel, FieldStatus, Fieldset, FieldsetLegend, Filter, FilterItem, Input, Progress, Textarea } from "@wizeworks/silicaui-react";
import { EXPENSE_CATEGORIES, type ApiError, type ExpenseCategory } from "@tendline/contracts";
import { FormSheet } from "@/components/form-sheet";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { ReceiptPick } from "@/components/receipt-pick";
import { isOffline } from "@/lib/outbox";

/**
 * EXP-03: money the consultant paid for this visit besides miles, with an
 * optional photo of the receipt. It goes up with real progress; it needs a
 * connection, because the receipt is too big to wait in the outbox. Mounted
 * again each time it opens, so it starts empty.
 */
export function ExpenseSheet({ visitId, open, onClose }: { visitId: string; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { t, terms } = useWords();
  const w = t.checkout.expenses;
  const [category, setCategory] = useState<ExpenseCategory | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<{ at: "category" | "amount" | "note" | "send"; text: string } | null>(null);
  const sending = useRef<XMLHttpRequest | null>(null);
  const saving = progress !== null;

  function save() {
    if (!category) return setError({ at: "category", text: w.chooseCategory });
    if (!/^\d{1,4}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) return setError({ at: "amount", text: w.amountFormat });
    if (category === "other" && !note.trim()) return setError({ at: "note", text: w.sayWhat });
    const fail = (text: string) => {
      setProgress(null);
      setError({ at: "send", text });
    };
    if (isOffline()) return fail(w.offline);
    const form = new FormData();
    form.set("category", category);
    form.set("amount", amount);
    if (note.trim()) form.set("note", note.trim());
    if (file) form.set("receipt", file);
    const req = new XMLHttpRequest();
    sending.current = req;
    req.open("POST", `/visits/${encodeURIComponent(visitId)}/expenses`);
    req.upload.onprogress = (p) => p.lengthComputable && setProgress(Math.round((p.loaded / p.total) * 100));
    req.onload = () => {
      if (req.status === 201) {
        setProgress(null);
        onClose();
        router.refresh();
        return;
      }
      try {
        fail((JSON.parse(req.responseText) as ApiError).error.message);
      } catch {
        fail(w.notSaved);
      }
    };
    req.onerror = () => fail(w.notSavedConnection);
    req.onabort = () => setProgress(null);
    setError(null);
    setProgress(0);
    req.send(form);
  }

  /** A field that changes drops its own error: it may be right now. */
  function change(at: NonNullable<typeof error>["at"], set: () => void) {
    set();
    setError((e) => (e?.at === at ? null : e));
  }
  const problem = (at: NonNullable<typeof error>["at"]) =>
    error?.at === at && (
      <FieldStatus status="error" attached={false} role="alert">
        {error.text}
      </FieldStatus>
    );

  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={w.title}
      typed={category !== null || amount !== "" || note !== "" || file !== null}
      busy={saving}
      save={
        saving ? (
          <Button size="lg" className="max-md:w-full" onClick={() => sending.current?.abort()}>
            {w.stop}
          </Button>
        ) : (
          <Button color="primary" size="lg" className="max-md:w-full" onClick={save}>
            {w.save}
          </Button>
        )
      }
    >
      <Fieldset>
        <FieldsetLegend className="mb-2 font-semibold">{w.whatFor}</FieldsetLegend>
        <Filter color="primary" value={category ?? undefined} showReset={false} onValueChange={(v) => change("category", () => setCategory((v as ExpenseCategory | undefined) ?? null))} className="flex-wrap">
          {EXPENSE_CATEGORIES.map((c) => (
            <FilterItem key={c} value={c} className="min-h-11 px-4">
              {terms.expenseCategory[c]}
            </FilterItem>
          ))}
        </Filter>
        {problem("category")}
      </Fieldset>
      <Field>
        <FieldLabel className="font-semibold">{w.amount}</FieldLabel>
        <FieldControl
          render={<Input inputMode="decimal" placeholder="0.00" />}
          value={amount}
          autoComplete="off"
          disabled={saving}
          aria-invalid={error?.at === "amount" || undefined}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => change("amount", () => setAmount(e.target.value.replace(/[^\d.]/g, "")))}
        />
        <FieldDescription>{w.amountHint}</FieldDescription>
        {problem("amount")}
      </Field>
      {saving ? <Progress color="primary" value={progress} showValue label={file ? w.sendingReceipt : w.saving} /> : <ReceiptPick file={file} onPick={setFile} />}
      <Field>
        <FieldLabel className="font-semibold">
          {category === "other" ? (
            w.whatItWasFor
          ) : (
            <>
              {w.note} <OptionalMark />
            </>
          )}
        </FieldLabel>
        <FieldControl
          render={<Textarea rows={2} />}
          value={note}
          maxLength={300}
          disabled={saving}
          aria-invalid={error?.at === "note" || undefined}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => change("note", () => setNote(e.target.value))}
        />
        {problem("note")}
      </Field>
      {problem("send")}
    </FormSheet>
  );
}
