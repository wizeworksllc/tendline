"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Checkbox } from "@wizeworks/silicaui-react";
import { guardAction } from "@tendline/ui/app-updated";
import { useKeepFields } from "@tendline/ui/keep-fields";
import { refreshAfterClose } from "@tendline/ui/page-behind";
import { FormModalBody, FormModalFoot, useFormModal } from "@tendline/ui/form-modal";
import { initialFormState, type FormState } from "@/lib/form-state";
import { FieldErrorsProvider, sent } from "./form-dialog";
import { useWords } from "./lang";
import { useOverPage } from "./page-behind";

type Action = (prev: FormState, form: FormData) => Promise<FormState>;

/**
 * D-152: the form inside a `PageModal`. The same fields as a dialog (`TextField`, `ChoiceField`…, each with its own
 * error under it) in `FormSection`s that scroll, and Cancel then the main job always in reach under them. When the save
 * works it closes, or goes to `done` when it was opened by its own address; when it does not, what was typed stays,
 * and the first field it names takes the focus.
 */
export function PageForm({
  action,
  submitLabel,
  done,
  children,
}: {
  action: Action;
  /** Names the job ("Save profile", "Add authorization"), never Submit or Save alone. */
  submitLabel: string;
  /** Where it goes once saved, when it was opened by its own address: usually the record. */
  done: string;
  /** `FormSection`s of fields. `values` holds what was typed when a save was refused, to put back. */
  children: (values: Record<string, string> | null) => React.ReactNode;
}) {
  const { t } = useWords();
  const router = useRouter();
  const [state, formAction, pending] = useActionState(guardAction(action), initialFormState);
  const form = useRef<HTMLFormElement>(null);
  const errorBox = useRef<HTMLDivElement>(null);
  useKeepFields(form);
  const over = useOverPage();
  // What the form held once its fields had drawn: closing asks only when this changed.
  const start = useRef<string | null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (form.current) start.current = sent(form.current);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const { leave } = useFormModal(() => form.current !== null && start.current !== null && sent(form.current) !== start.current);
  const [understood, setUnderstood] = useState<FormState | null>(null);
  const [cleared, setCleared] = useState<{ from: FormState; names: string[] }>({ from: state, names: [] });
  const gone = cleared.from === state ? cleared.names : [];
  const errors = Object.fromEntries(Object.entries(state.fieldErrors ?? {}).filter(([name]) => !gone.includes(name)));

  useEffect(() => {
    if (state.saved === 0) return;
    refreshAfterClose();
    if (over) router.back();
    else router.replace(done);
  }, [state.saved, done, over, router]);
  // After a refused save: the first field it names takes the focus, or the alert does.
  useEffect(() => {
    const first = Object.keys(state.fieldErrors ?? {})[0];
    if (first) form.current?.querySelector<HTMLElement>(`[name="${CSS.escape(first)}"]`)?.focus();
    else if (state.error || state.warning) errorBox.current?.focus();
  }, [state]);

  return (
    <form ref={form} action={formAction} className="flex min-h-0 flex-auto flex-col">
      <FormModalBody>
            <FieldErrorsProvider errors={errors} onClear={(name) => setCleared({ from: state, names: [...gone, name] })}>
              {children(state.values)}
            </FieldErrorsProvider>
            <div ref={errorBox} tabIndex={-1} className="flex flex-col gap-3 outline-none empty:hidden">
              {state.warning && (
                <PageNote role="alert" color="warning" className="flex-col items-start gap-3">
                  <span className="whitespace-pre-line">{state.warning}</span>
                  <Checkbox name="acknowledge" value="yes" checked={understood === state} onChange={(e) => setUnderstood(e.target.checked ? state : null)} required color="warning">
                    {t.shared.form.understand}
                  </Checkbox>
                </PageNote>
              )}
              {state.error && (
                <PageNote role="alert" color="error">
                  {state.error}
                </PageNote>
              )}
            </div>
      </FormModalBody>
      <FormModalFoot>
        <Button type="button" onClick={leave}>{t.common.cancel}</Button>
        <Button type="submit" color="primary" loading={pending}>{submitLabel}</Button>
      </FormModalFoot>
    </form>
  );
}
