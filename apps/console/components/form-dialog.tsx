"use client";

import { useActionState, useEffect, useId, useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogClose,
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
import { DateField } from "@tendline/ui/date-field";
import { initialFormState, type FormState } from "@/lib/form-state";
import { guardAction } from "@tendline/ui/app-updated";

type Action = (prev: FormState, form: FormData) => Promise<FormState>;

interface Props {
  trigger: React.ReactElement;
  title: string;
  description?: React.ReactNode;
  action: Action;
  submitLabel: string;
  /** Fields. `values` holds what was typed when a save was refused, to put back. */
  children: (values: Record<string, string> | null) => React.ReactNode;
}

/** A dialog with one form (components.md: Dialog). It closes when the save works and keeps what was typed when it does not. */
export function FormDialog({ trigger, title, description, action, submitLabel, children }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>{trigger}</DialogTrigger>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {description && <DialogDescription>{description}</DialogDescription>}
        {/* Mounted only while open, so each opening starts clean. */}
        {open && (
          <DialogForm action={action} submitLabel={submitLabel} onSaved={() => setOpen(false)}>
            {children}
          </DialogForm>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DialogForm({ action, submitLabel, onSaved, children }: Pick<Props, "action" | "submitLabel" | "children"> & { onSaved: () => void }) {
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
      <DialogFooter>
        <DialogClose>
          <Button type="button" variant="ghost" color="neutral">Cancel</Button>
        </DialogClose>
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
