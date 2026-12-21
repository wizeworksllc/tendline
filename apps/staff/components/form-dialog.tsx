"use client";

import { createContext, use, useActionState, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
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
  FieldLabel,
  FieldStatus,
  Fieldset,
  FieldsetLegend,
  Label,
  MultiSelect,
  NativeSelect,
  RadioGroup,
  RadioOption,
  Textarea,
} from "@wizeworks/silicaui-react";
import { FieldMessage } from "@tendline/ui/field-message";
import { DateField } from "@tendline/ui/date-field";
import { useKeepFields } from "@tendline/ui/keep-fields";
import { initialFormState, type FormState } from "@/lib/form-state";
import { useWords } from "./lang";
import { guardAction } from "@tendline/ui/app-updated";

type Action = (prev: FormState, form: FormData) => Promise<FormState>;

/**
 * PLAT-08: a field's own error, from the last save, under the field and tied to it
 * (FieldMessage). It goes away as soon as the person changes that field.
 */
const FieldErrors = createContext<{ errors: Record<string, string>; clear: (name: string) => void }>({ errors: {}, clear: () => {} });

function useFieldError(name: string) {
  const { errors, clear } = use(FieldErrors);
  const error = errors[name];
  return { error, status: error ? { status: "error" as const } : {}, onInput: error ? () => clear(name) : undefined };
}

/** S26: the same field errors for a form that is not in a dialog (the crisis call screen). */
export function FieldErrorsProvider({ errors, onClear, children }: { errors: Record<string, string>; onClear: (name: string) => void; children: React.ReactNode }) {
  return <FieldErrors value={{ errors, clear: onClear }}>{children}</FieldErrors>;
}

const WIDTH = { sm: "sm:max-w-md", md: "sm:max-w-lg", lg: "sm:max-w-2xl", xl: "sm:max-w-5xl" };

interface Props {
  /** The button that opens the dialog. Leave out to open it from elsewhere with open and onOpenChange. */
  trigger?: React.ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  action: Action;
  submitLabel: string;
  /** The dialog is as wide as its fields need. */
  size?: keyof typeof WIDTH;
  /** Fields. `values` holds what was typed when a save was refused, to put back. */
  children: (values: Record<string, string> | null) => React.ReactNode;
  /** Shown above the form, for example a service's rate history. */
  before?: React.ReactNode;
  /** The words on the close button, when "Cancel" would read as the action itself. Cancel when left out. */
  closeLabel?: string;
  /** "error" for a save that removes or stops something. */
  submitColor?: "primary" | "error";
  /** One more thing to do from here, at the far end of the buttons: "End service". Its button never sends the form. */
  aside?: React.ReactNode;
}

/** A dialog with one form. It closes when the save works and keeps what was typed when it does not. */
export function FormDialog({ trigger, title, description, action, submitLabel, size = "md", children, before, closeLabel, submitColor = "primary", aside, ...control }: Props) {
  const { t } = useWords();
  const [own, setOwn] = useState(false);
  const open = control.open ?? own;
  const setOpen = control.onOpenChange ?? setOwn;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger>{trigger}</DialogTrigger>}
      <DialogContent className={`w-full ${WIDTH[size]}`}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {description && <DialogDescription>{description}</DialogDescription>}
        {before}
        {/* Mounted only while open, so each opening starts clean. */}
        {open && (
          <DialogForm action={action} submitLabel={submitLabel} closeLabel={closeLabel ?? t.common.cancel} submitColor={submitColor} aside={aside} onSaved={() => setOpen(false)}>
            {children}
          </DialogForm>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DialogForm({
  action,
  submitLabel,
  closeLabel,
  submitColor,
  aside,
  onSaved,
  children,
}: Pick<Props, "action" | "submitLabel" | "aside" | "children"> & { closeLabel: string; submitColor: "primary" | "error"; onSaved: () => void }) {
  const { t } = useWords();
  const [state, formAction, pending] = useActionState(guardAction(action), initialFormState);
  const form = useRef<HTMLFormElement>(null);
  useKeepFields(form);
  // The answer whose warning is ticked. A new warning starts with no tick.
  const [understood, setUnderstood] = useState<FormState | null>(null);
  // The fields the person has changed since this answer: their errors are gone.
  const [cleared, setCleared] = useState<{ from: FormState; names: string[] }>({ from: state, names: [] });
  const gone = cleared.from === state ? cleared.names : [];
  const fieldErrors = {
    errors: Object.fromEntries(Object.entries(state.fieldErrors ?? {}).filter(([name]) => !gone.includes(name))),
    clear: (name: string) => setCleared({ from: state, names: [...gone, name] }),
  };
  useEffect(() => {
    if (state.saved > 0) onSaved();
  }, [state.saved, onSaved]);
  // The first field an answer says is wrong takes the focus.
  useEffect(() => {
    const first = Object.keys(state.fieldErrors ?? {})[0];
    if (first) form.current?.querySelector<HTMLElement>(`[name="${CSS.escape(first)}"]`)?.focus();
  }, [state]);
  return (
    <form ref={form} action={formAction} className="mt-2 flex flex-col gap-4">
      <FieldErrors value={fieldErrors}>{children(state.values)}</FieldErrors>
      {state.warning && (
        <Alert role="alert" color="warning" variant="soft" className="flex-col items-start gap-3">
          <span className="whitespace-pre-line">{state.warning}</span>
          {/* AUTH-05: the next save goes ahead only with this ticked. */}
          <Checkbox name="acknowledge" value="yes" checked={understood === state} onChange={(e) => setUnderstood(e.target.checked ? state : null)} required color="warning">
            {t.shared.form.understand}
          </Checkbox>
        </Alert>
      )}
      {state.error && (
        <Alert role="alert" color="error" variant="soft">
          {state.error}
        </Alert>
      )}
      <DialogFooter>
        {aside && <div className="sm:me-auto">{aside}</div>}
        <DialogClose>
          <Button type="button" variant="ghost" color="neutral">{closeLabel}</Button>
        </DialogClose>
        <Button type="submit" color={submitColor} loading={pending}>{submitLabel}</Button>
      </DialogFooter>
    </form>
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
  inputMode,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  hint?: string;
  required?: boolean;
  mono?: boolean;
  type?: "text" | "time" | "tel" | "email";
  maxLength?: number;
  inputMode?: "decimal" | "numeric";
}) {
  const { error, status, onInput } = useFieldError(name);
  return (
    <Field {...status}>
      <FieldLabel required={required}>{label}</FieldLabel>
      {/* A plain input with Silica's input class: with a status, FieldControl otherwise wraps the input in a group, and when the error clears React builds a new input, so the typed letter and the focus are lost (S26). */}
      <FieldControl
        render={<input className={mono ? "input font-mono" : "input"} />}
        name={name}
        type={type}
        aria-invalid={Boolean(error)}
        onInput={onInput}
        defaultValue={defaultValue ?? ""}
        required={required}
        maxLength={maxLength}
        inputMode={inputMode}
        autoComplete="off"
      />
      {hint && <FieldDescription>{hint}</FieldDescription>}
      <FieldMessage>{error}</FieldMessage>
    </Field>
  );
}

/**
 * A labelled date (PLAT-08). `type` for a day the person knows and types (a birthday,
 * the day a paper came in); `pick` for a day chosen from a calendar (a start, a last day).
 * The form sends it as yyyy-mm-dd under `name`.
 */
export function DateTextField({
  label,
  name,
  mode,
  defaultValue,
  hint,
  required,
  min,
  max,
}: {
  label: string;
  name: string;
  mode: "type" | "pick";
  defaultValue?: string | null;
  hint?: string;
  required?: boolean;
  min?: string;
  max?: string;
}) {
  const { lang, t } = useWords();
  const { error, status, onInput } = useFieldError(name);
  const id = useId();
  return (
    <Field {...status}>
      <FieldLabel id={`${id}-label`} required={required}>{label}</FieldLabel>
      <DateField
        mode={mode}
        lang={lang}
        name={name}
        defaultValue={defaultValue}
        min={min}
        max={max}
        required={required}
        invalid={Boolean(error)}
        placeholder={t.shared.form.pickDate}
        labelledBy={`${id}-label`}
        describedBy={[hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined}
        onValueChange={onInput}
      />
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
      <FieldMessage id={`${id}-error`}>{error}</FieldMessage>
    </Field>
  );
}

/** A labelled choice from a short fixed list. */
export function ChoiceField({
  label,
  name,
  options,
  defaultValue,
  hint,
  onChange,
}: {
  label: string;
  name: string;
  options: Record<string, string>;
  defaultValue: string;
  hint?: string;
  /** For a form that shows a field only for some choices. */
  onChange?: (value: string) => void;
}) {
  const { error, onInput } = useFieldError(name);
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {/* A failed save resets the form; the key makes the select take the value that was sent, not its first one. */}
      <NativeSelect
        key={defaultValue}
        id={id}
        name={name}
        defaultValue={defaultValue}
        aria-invalid={Boolean(error)}
        aria-describedby={[hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined}
        onInput={onInput}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      >
        {Object.entries(options).map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </NativeSelect>
      {hint && <p id={`${id}-hint`} className="field-description">{hint}</p>}
      {error && <FieldStatus id={`${id}-error`} status="error" attached={false}>{error}</FieldStatus>}
    </div>
  );
}

/** The boxes ticked when the form was last sent, from its kept values. */
export const picked = (sent: string | undefined): string[] => (sent ? sent.split("\n") : []);

/** A labelled set of checkboxes sharing one name; the form sends every checked value. */
export function CheckboxesField({
  legend,
  name,
  options,
  checked,
}: {
  legend: string;
  name: string;
  options: Record<string, string>;
  checked: string[];
}) {
  // S26: the group's own error, under the boxes and read with the group.
  const { error, onInput } = useFieldError(name);
  const id = useId();
  return (
    <Fieldset aria-describedby={error ? `${id}-error` : undefined} onChange={onInput}>
      <FieldsetLegend>{legend}</FieldsetLegend>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {Object.entries(options).map(([value, text]) => (
          <Checkbox key={value} name={name} value={value} defaultChecked={checked.includes(value)} color="primary">
            {text}
          </Checkbox>
        ))}
      </div>
      {error && <FieldStatus id={`${id}-error`} status="error" attached={false} className="mt-2">{error}</FieldStatus>}
    </Fieldset>
  );
}

/**
 * A question with one answer from a few, each with what it does under it. Nothing
 * is picked for the person when `value` starts empty; the save then says so here.
 */
export function RadiosField<K extends string>({
  legend,
  text,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  text?: string;
  name: string;
  options: { value: K; label: string; hint?: string }[];
  value: K | "";
  onChange: (value: K) => void;
}) {
  const { error, onInput } = useFieldError(name);
  const id = useId();
  return (
    <Fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <FieldsetLegend>{legend}</FieldsetLegend>
      {text && <p className="text-sm text-secondary">{text}</p>}
      <RadioGroup
        name={name}
        value={value}
        onValueChange={(next) => {
          onInput?.();
          onChange(next as K);
        }}
        color="primary"
        className="mt-2"
      >
        {options.map((o) => (
          <RadioOption key={o.value} value={o.value} className="items-start max-sm:min-h-11">
            <span className="flex flex-col">
              <span className="font-semibold">{o.label}</span>
              {o.hint && <span className="text-sm text-secondary">{o.hint}</span>}
            </span>
          </RadioOption>
        ))}
      </RadioGroup>
      {error && <FieldStatus id={`${id}-error`} status="error" attached={false} className="mt-2">{error}</FieldStatus>}
    </Fieldset>
  );
}

/** A labelled pick of several values from a long list: type to filter, picks show as chips. The form sends every picked value. */
export function MultiSelectField({
  label,
  name,
  options,
  defaultValue,
  placeholder,
}: {
  label: string;
  name: string;
  options: Record<string, string>;
  defaultValue: string[];
  placeholder?: string;
}) {
  const { t } = useWords();
  const id = useId();
  const items = useMemo(() => Object.entries(options).map(([value, text]) => ({ value, label: text })), [options]);
  const [initial] = useState(() => items.filter((i) => defaultValue.includes(i.value)));
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <MultiSelect id={id} name={name} items={items} defaultValue={initial} color="primary" emptyMessage={t.common.noOptionMatch} {...(placeholder ? { placeholder } : {})} />
    </div>
  );
}

/** A labelled multi-line text input. */
export function TextAreaField({
  label,
  name,
  defaultValue,
  maxLength,
  required,
  hint,
  rows = 5,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  maxLength?: number;
  required?: boolean;
  hint?: string;
  rows?: number;
}) {
  const { error, status, onInput } = useFieldError(name);
  return (
    <Field {...status}>
      <FieldLabel required={required}>{label}</FieldLabel>
      <FieldControl render={<Textarea rows={rows} />} name={name} maxLength={maxLength} required={required} defaultValue={defaultValue ?? ""} aria-invalid={Boolean(error)} onInput={onInput} />
      {hint && <FieldDescription>{hint}</FieldDescription>}
      <FieldMessage>{error}</FieldMessage>
    </Field>
  );
}

/** A dialog that only shows something, with one Close button. */
export function ViewDialog({ trigger, title, description, size = "md", children }: { trigger: React.ReactElement; title: string; description?: React.ReactNode; size?: keyof typeof WIDTH; children: React.ReactNode }) {
  const { t } = useWords();
  return (
    <Dialog>
      <DialogTrigger>{trigger}</DialogTrigger>
      <DialogContent className={`w-full ${WIDTH[size]}`}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {description && <DialogDescription>{description}</DialogDescription>}
        <div className="mt-2 flex flex-col gap-4">{children}</div>
        <DialogFooter>
          <DialogClose>
            <Button type="button">{t.common.close}</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
