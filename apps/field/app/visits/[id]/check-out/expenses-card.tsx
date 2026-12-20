"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { guardAppUpdated } from "@tendline/ui/app-updated";
import {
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
  Filter,
  FilterItem,
  Heading,
  Input,
  List,
  ListRow,
  Progress,
  Textarea,
} from "@wizeworks/silicaui-react";
import { FileDrop } from "@tendline/ui/file-drop";
import { EXPENSE_CATEGORIES, RECEIPT_MAX_BYTES, type ApiError, type ExpenseCategory, type VisitExpense } from "@tendline/contracts";
import { FileText, Receipt } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { isOffline } from "@/lib/outbox";
import { removeExpense } from "../actions";

// React only honours autoFocus on form fields. A stable ref callback moves
// focus into the editor once, when it opens, so Escape closes it at once.
const focusOnOpen = (el: HTMLDivElement | null) => el?.focus();

const ACCEPT = "image/*,application/pdf,.heic";
const MB = Math.round(RECEIPT_MAX_BYTES / 1024 / 1024);

/**
 * EXP-03: money the consultant paid for this visit besides miles, each with an
 * optional photo of the receipt. It goes up with real progress; an expense
 * needs a connection, because the receipt is too big to wait in the outbox.
 * `startAdding`: opened by Add on the visit after check-out, so the form is open.
 */
export function ExpensesCard({ visitId, expenses, startAdding = false }: { visitId: string; expenses: VisitExpense[]; startAdding?: boolean }) {
  const router = useRouter();
  const { lang, t, terms, f } = useWords();
  const w = t.checkout.expenses;
  const [adding, setAdding] = useState(startAdding);
  const [category, setCategory] = useState<ExpenseCategory | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const xhr = useRef<XMLHttpRequest | null>(null);
  const add = useRef<HTMLButtonElement>(null);
  const total = expenses.reduce((sum, e) => sum + e.amountCents, 0);

  function open() {
    setCategory(null);
    setAmount("");
    setNote("");
    setFiles([]);
    setError(null);
    setAdding(true);
  }

  /** Stop any upload and go back to the list; the keyboard goes back to Add expense. */
  function close() {
    xhr.current?.abort();
    setProgress(null);
    setAdding(false);
    setError(null);
    requestAnimationFrame(() => add.current?.focus());
  }

  function save() {
    if (!category) return setError(w.chooseCategory);
    if (!/^\d{1,4}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) return setError(w.amountFormat);
    if (category === "other" && !note.trim()) return setError(w.sayWhat);
    if (isOffline()) return setError(w.offline);
    const form = new FormData();
    form.set("category", category);
    form.set("amount", amount);
    if (note.trim()) form.set("note", note.trim());
    if (files[0]) form.set("receipt", files[0]);
    const req = new XMLHttpRequest();
    xhr.current = req;
    req.open("POST", `/visits/${encodeURIComponent(visitId)}/expenses`);
    req.upload.onprogress = (p) => p.lengthComputable && setProgress(Math.round((p.loaded / p.total) * 100));
    req.onload = () => {
      xhr.current = null;
      setProgress(null);
      if (req.status === 201) {
        close();
        router.refresh();
        return;
      }
      try {
        setError((JSON.parse(req.responseText) as ApiError).error.message);
      } catch {
        setError(w.notSaved);
      }
    };
    req.onerror = () => {
      xhr.current = null;
      setProgress(null);
      setError(w.notSavedConnection);
    };
    req.onabort = () => {
      xhr.current = null;
      setProgress(null);
    };
    setError(null);
    setProgress(0);
    req.send(form);
  }

  async function remove(id: string) {
    setRemoving(id);
    const result = await removeExpense(visitId, id).catch((e: unknown) => {
      guardAppUpdated(e);
      return { visit: null, error: w.notRemoved };
    });
    setRemoving(null);
    if (result.error !== null) return setError(result.error);
    setError(null);
    router.refresh();
  }

  const saving = progress !== null;
  return (
    <Card>
      <CardBody className="gap-2">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={6}>
            {w.title}
          </Heading>
          {!adding && (
            <Button ref={add} size="sm" onClick={open} className="-my-2 min-h-11">
              {w.add}
            </Button>
          )}
        </div>

        {expenses.length === 0 && !adding && (
          <p className="text-sm text-secondary">{w.empty}</p>
        )}

        {expenses.length > 0 && (
          <List className="-mx-1">
            {expenses.map((e) => (
              <ListRow key={e.id} className="items-start gap-3 px-1 py-2.5">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-sm font-medium">{terms.expenseCategory[e.category]}</span>
                  {e.note && <span className="text-sm break-words text-secondary">{e.note}</span>}
                  {e.receipt ? (
                    <a
                      href={`/expenses/${e.id}/receipt`}
                      target="_blank"
                      rel="noopener"
                      className="link inline-flex w-fit items-center gap-1.5 text-sm link-primary"
                    >
                      {e.receipt.type === "application/pdf" ? <FileText aria-hidden className="size-4" /> : <Receipt aria-hidden className="size-4" />}
                      {w.receipt}
                    </a>
                  ) : (
                    <span className="text-sm text-secondary">{w.noReceipt}</span>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-sm font-semibold tabular-nums">{f.money(e.amountCents)}</span>
                  <Button size="sm" loading={removing === e.id} disabled={removing !== null || saving} onClick={() => remove(e.id)}>
                    {w.remove}
                  </Button>
                </div>
              </ListRow>
            ))}
          </List>
        )}

        {expenses.length > 1 && (
          <div className="flex items-baseline justify-between gap-3 border-t border-base-300 pt-2 text-sm">
            <span className="text-secondary">{w.total}</span>
            <span className="font-semibold tabular-nums">{f.money(total)}</span>
          </div>
        )}

        {adding && (
          <div tabIndex={-1} ref={focusOnOpen} className="flex flex-col gap-4 pt-1 outline-none" onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), close())}>
            <Fieldset>
              <FieldsetLegend className="font-semibold">{w.whatFor}</FieldsetLegend>
              <Filter
                color="primary"
                value={category ?? undefined}
                showReset={false}
                onValueChange={(v) => setCategory((v as ExpenseCategory | undefined) ?? null)}
                className="flex-wrap"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <FilterItem key={c} value={c} className="min-h-11 px-4">
                    {terms.expenseCategory[c]}
                  </FilterItem>
                ))}
              </Filter>
            </Fieldset>
            <Field>
              <FieldLabel className="font-semibold">{w.amount}</FieldLabel>
              <FieldControl
                render={<Input inputMode="decimal" placeholder="0.00" />}
                value={amount}
                autoComplete="off"
                disabled={saving}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
              />
              <FieldDescription>{w.amountHint}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel className="font-semibold">{category === "other" ? w.whatItWasFor : <>{w.note} <OptionalMark /></>}</FieldLabel>
              <FieldControl
                render={<Textarea rows={2} />}
                value={note}
                maxLength={300}
                disabled={saving}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNote(e.target.value)}
              />
            </Field>
            {saving ? (
              <Progress color="primary" value={progress} showValue label={files[0] ? w.sendingReceipt : w.saving} />
            ) : (
              <FileDrop lang={lang}
                accept={ACCEPT}
                multiple={false}
                maxSize={RECEIPT_MAX_BYTES}
                value={files}
                onFilesChange={(next: File[]) => setFiles(next.length ? [next.at(-1)!] : [])}
                title={w.uploadTitle}
                hint={w.uploadHint(MB)}
              />
            )}
            {error && (
              <FieldStatus status="error" attached={false}>
                {error}
              </FieldStatus>
            )}
            <div className="flex flex-wrap gap-2">
              <Button color="primary" onClick={save} loading={saving}>
                {w.save}
              </Button>
              <Button onClick={close}>
                {t.checkout.cancel}
              </Button>
            </div>
          </div>
        )}

        {!adding && error && (
          <FieldStatus status="error" attached={false}>
            {error}
          </FieldStatus>
        )}
      </CardBody>
    </Card>
  );
}
