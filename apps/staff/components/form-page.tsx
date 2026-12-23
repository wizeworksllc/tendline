"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, CardBody, Checkbox } from "@wizeworks/silicaui-react";
import { guardAction } from "@tendline/ui/app-updated";
import { useKeepFields } from "@tendline/ui/keep-fields";
import { FormActions, FormColumn } from "@tendline/ui/record-parts";
import { initialFormState, type FormState } from "@/lib/form-state";
import { FieldErrorsProvider } from "./form-dialog";
import { useWords } from "./lang";

type Action = (prev: FormState, form: FormData) => Promise<FormState>;

/**
 * D-131 (form pages): a form of five fields or more on its own page. The same
 * fields as a dialog (`TextField`, `ChoiceField`…, each with its own error under
 * it), in one column of sections in a card, and Cancel then the main job at the
 * bottom right. When the save works it goes to `done`; when it does not, what
 * was typed stays, and the first field it names takes the focus.
 */
export function PageForm({
  action,
  submitLabel,
  cancelHref,
  done,
  children,
}: {
  action: Action;
  /** Names the job ("Save profile", "Add authorization"), never Submit or Save alone. */
  submitLabel: string;
  cancelHref: string;
  /** Where the page goes once saved: usually the record. */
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
  const [understood, setUnderstood] = useState<FormState | null>(null);
  const [cleared, setCleared] = useState<{ from: FormState; names: string[] }>({ from: state, names: [] });
  const gone = cleared.from === state ? cleared.names : [];
  const errors = Object.fromEntries(Object.entries(state.fieldErrors ?? {}).filter(([name]) => !gone.includes(name)));

  useEffect(() => {
    if (state.saved > 0) router.push(done);
  }, [state.saved, done, router]);
  // After a refused save: the first field it names takes the focus, or the alert does.
  useEffect(() => {
    const first = Object.keys(state.fieldErrors ?? {})[0];
    if (first) form.current?.querySelector<HTMLElement>(`[name="${CSS.escape(first)}"]`)?.focus();
    else if (state.error || state.warning) errorBox.current?.focus();
  }, [state]);

  return (
    <FormColumn>
      <Card>
        <CardBody>
          <form ref={form} action={formAction} className="flex flex-col gap-page">
            <FieldErrorsProvider errors={errors} onClear={(name) => setCleared({ from: state, names: [...gone, name] })}>
              {children(state.values)}
            </FieldErrorsProvider>
            <div ref={errorBox} tabIndex={-1} className="flex flex-col gap-3 outline-none empty:hidden">
              {state.warning && (
                <Alert role="alert" color="warning" variant="soft" className="flex-col items-start gap-3">
                  <span className="whitespace-pre-line">{state.warning}</span>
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
            </div>
            <FormActions>
              <Link href={cancelHref} className="btn">{t.common.cancel}</Link>
              <Button type="submit" color="primary" loading={pending}>{submitLabel}</Button>
            </FormActions>
          </form>
        </CardBody>
      </Card>
    </FormColumn>
  );
}
