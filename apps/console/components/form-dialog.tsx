"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertTitle,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  Label,
  NativeSelect,
  Textarea,
} from "@wizeworks/silicaui-react";
import { consoleWords } from "@tendline/i18n";
import { X } from "@tendline/ui/icons";
import { DateField } from "@tendline/ui/date-field";
import { initialFormState, type FormState } from "@/lib/form-state";
import { guardAction } from "@tendline/ui/app-updated";

const w = consoleWords.dialog;

type Action = (prev: FormState, form: FormData) => Promise<FormState>;

interface Props {
  /** The button that opens the dialog. Leave out to open it from elsewhere (a More menu) with open and onOpenChange. */
  trigger?: React.ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The task as a verb: "Invite an Owner". */
  title: string;
  /** The line under the title that names the thing it is done to: the agency, the release. */
  subject?: React.ReactNode;
  description?: React.ReactNode;
  action: Action;
  submitLabel: string;
  /** Fields. `values` holds what was typed when a save was refused, to put back. */
  children: (values: Record<string, string> | null) => React.ReactNode;
}

/** The first thing to type in or choose: the dialog opens on it, not on the X. */
export const firstField = (root: React.RefObject<HTMLElement | null>) => () =>
  root.current?.querySelector<HTMLElement>("input:not([type=hidden]):not([disabled]), select, textarea, [role=combobox]") ?? true;

/**
 * D-131 (components.md, Overlays): a dialog with one form of one to four fields. 460 px wide, a sheet from the
 * bottom on a phone (tendline.css). The title is the task and the line under it names the thing. Focus starts on
 * the first field. Escape, the X and Cancel close it, and once anything was typed they ask "Discard changes?"
 * inside the dialog first, never in a second one. It closes when the save works and keeps what was typed when it
 * does not.
 */
export function FormDialog({ trigger, title, subject, description, action, submitLabel, children, ...control }: Props) {
  const [own, setOwn] = useState(false);
  const open = control.open ?? own;
  const setOpen = control.onOpenChange ?? setOwn;
  const [typed, setTyped] = useState(false);
  const [asking, setAsking] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const close = () => {
    setAsking(false);
    setTyped(false);
    setOpen(false);
  };
  const leave = () => {
    if (!typed) return close();
    setAsking(true);
    requestAnimationFrame(() => keep.current?.focus());
  };
  return (
    <Dialog open={open} disablePointerDismissal onOpenChange={(next) => (next ? setOpen(true) : leave())}>
      {trigger && <DialogTrigger>{trigger}</DialogTrigger>}
      <DialogContent className="w-full max-w-[460px]" initialFocus={firstField(body)}>
        <DialogHeader className="flex items-start justify-between gap-3">
          <span className="flex min-w-0 flex-col gap-0.5">
            <DialogTitle>{title}</DialogTitle>
            {subject && <span className="text-secondary">{subject}</span>}
          </span>
          <Button type="button" variant="ghost" color="neutral" shape="square" aria-label={w.close} onClick={leave} className="-me-2 -mt-1">
            <X aria-hidden className="size-5" />
          </Button>
        </DialogHeader>
        {description && <DialogDescription>{description}</DialogDescription>}
        {asking && (
          <Alert role="alert" color="warning" variant="soft" className="mt-4 flex-col items-start gap-3">
            <AlertContent>
              <AlertTitle>{w.discardAsk}</AlertTitle>
              <AlertDescription>{w.discardText}</AlertDescription>
            </AlertContent>
            <span className="flex flex-wrap gap-2">
              <Button ref={keep} type="button" size="sm" className="max-sm:min-h-11" onClick={() => setAsking(false)}>{w.keepEditing}</Button>
              <Button type="button" size="sm" className="max-sm:min-h-11" onClick={close}>{w.discard}</Button>
            </span>
          </Alert>
        )}
        {/* Mounted only while open, so each opening starts clean. */}
        <div ref={body} onInput={() => setTyped(true)} onChange={() => setTyped(true)}>
          {open && (
            <DialogForm action={action} submitLabel={submitLabel} onCancel={leave} onSaved={close}>
              {children}
            </DialogForm>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DialogForm({ action, submitLabel, onCancel, onSaved, children }: Pick<Props, "action" | "submitLabel" | "children"> & { onCancel: () => void; onSaved: () => void }) {
  const [state, formAction, pending] = useActionState(guardAction(action), initialFormState);
  useEffect(() => {
    if (state.saved > 0) onSaved();
  }, [state.saved, onSaved]);
  return (
    <form action={formAction} className="mt-4 flex flex-col gap-4">
      {children(state.values)}
      {state.error && (
        <Alert role="alert" color="error" variant="soft">
          {state.error}
        </Alert>
      )}
      <DialogFooter className="max-sm:*:min-h-11 max-sm:*:flex-1">
        <Button type="button" onClick={onCancel}>{w.cancel}</Button>
        <Button type="submit" color="primary" loading={pending}>{submitLabel}</Button>
      </DialogFooter>
    </form>
  );
}

/** A labelled date the person types (PLAT-08). The console is in English. The form sends yyyy-mm-dd under `name`. */
export function DateTextField({ label, name, mode, defaultValue, hint, required }: { label: string; name: string; mode: "type" | "pick"; defaultValue?: string | null; hint?: string; required?: boolean }) {
  const id = useId();
  return (
    <Field>
      <FieldLabel id={`${id}-label`}>{label}</FieldLabel>
      <DateField
        mode={mode}
        lang="en"
        name={name}
        defaultValue={defaultValue}
        required={required}
        placeholder="Pick a date"
        labelledBy={`${id}-label`}
        describedBy={hint ? `${id}-hint` : undefined}
      />
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
    </Field>
  );
}

/** A labelled text input. */
export function TextField({
  label,
  name,
  defaultValue,
  hint,
  required,
  mono,
  type = "text",
  maxLength,
  optional,
  value,
  onChange,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  /** Set both to drive the field from the dialog, as New tenant does for the short name. */
  value?: string;
  onChange?: (value: string) => void;
  hint?: string;
  required?: boolean;
  mono?: boolean;
  type?: "text" | "email";
  maxLength?: number;
  /** Adds "(optional)" to the label (components.md: Forms). */
  optional?: boolean;
}) {
  return (
    <Field>
      <FieldLabel>
        {label}
        {optional && <span className="font-normal text-secondary"> (optional)</span>}
      </FieldLabel>
      <FieldControl
        name={name}
        type={type}
        {...(value === undefined ? { defaultValue: defaultValue ?? "" } : { value, onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange?.(e.target.value) })}
        required={required}
        maxLength={maxLength}
        autoComplete="off"
        spellCheck={mono ? false : undefined}
        className={mono ? "font-mono" : undefined}
      />
      {hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  );
}

/**
 * A labelled choice from a short fixed list. With a placeholder it starts on no
 * choice, so nobody sends the first one by mistake; the form checks it was
 * chosen and passes the error, which goes under the select (components.md: Forms).
 */
export function ChoiceField({
  label,
  name,
  options,
  defaultValue,
  hint,
  placeholder,
  error,
  selectRef,
  onChange,
}: {
  label: string;
  name: string;
  options: Record<string, string>;
  defaultValue: string;
  hint?: string;
  /** Shown while nothing is chosen ("Choose an agency"); it can't be chosen again. */
  placeholder?: string;
  error?: string | null;
  selectRef?: React.Ref<HTMLSelectElement>;
  onChange?: (value: string) => void;
}) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {/* A failed save resets the form; the key makes the select take the value that was sent. */}
      <NativeSelect
        key={defaultValue}
        ref={selectRef}
        id={id}
        name={name}
        defaultValue={defaultValue}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        data-invalid={error ? "" : undefined}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      >
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {Object.entries(options).map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </NativeSelect>
      {hint && <p id={`${id}-hint`} className="field-description">{hint}</p>}
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>
  );
}

/** A labelled multi-line text input. */
export function TextAreaField({ label, name, defaultValue, maxLength, required, hint, rows = 4, error, onChange }: { label: string; name: string; defaultValue?: string | null; maxLength?: number; required?: boolean; hint?: string; rows?: number; error?: string | null; onChange?: (value: string) => void }) {
  return (
    <Field invalid={error ? true : undefined}>
      <FieldLabel>{label}</FieldLabel>
      <FieldControl render={<Textarea rows={rows} />} name={name} maxLength={maxLength} required={required} defaultValue={defaultValue ?? ""} onChange={onChange ? (e) => onChange(e.currentTarget.value) : undefined} />
      {hint && <FieldDescription>{hint}</FieldDescription>}
      {/* A plain error line: a status panel wraps the control, and the box would be rebuilt (and emptied) when the error clears. */}
      {error && <FieldError match>{error}</FieldError>}
    </Field>
  );
}
