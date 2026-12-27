"use client";
import { PageNote } from "@tendline/ui/page-note";
import { useRef, useState } from "react";
import { AlertContent, AlertDescription, AlertTitle, Button, Field, FieldControl, FieldDescription, FieldLabel, Textarea } from "@wizeworks/silicaui-react";
import { WALKTHROUGH_MAX } from "@tendline/contracts";
import { contactForm as t } from "@/content/contact";
import { FieldMessage } from "@tendline/ui/field-message";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type FieldName = "name" | "email" | "agency";
const REQUIRED: FieldName[] = ["name", "email", "agency"]; // slop-ok: this form's own required fields, in page order

/** What is wrong with one answer, or null. The API checks everything again. */
function check(name: FieldName, form: FormData): string | null {
  const v = String(form.get(name) ?? "").trim();
  if (name === "email") return EMAIL.test(v) ? null : t.errors.email;
  return v ? null : t.errors[name];
}

/**
 * MKT-07: an agency asks for a walkthrough. Each answer is checked when the
 * person leaves it, and on every keystroke once it shows an error
 * (components.md: Forms). Nothing typed is lost when sending fails.
 */
export function ContactForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  /* One key for this visit's request, made at the first send. A retry sends it again, so the API keeps and emails it once. */
  const keyRef = useRef<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const recheck = (target: EventTarget, onlyIfShown: boolean) => {
    const name = (target as HTMLInputElement).name as FieldName;
    if (!REQUIRED.includes(name) || !formRef.current || (onlyIfShown && !errors[name])) return;
    const message = check(name, new FormData(formRef.current));
    setErrors((e) => ({ ...e, [name]: message ?? undefined }));
  };
  /* The message is always given (empty when fine) so Field keeps the same children and the input keeps its text. */
  const status = (name: FieldName) => (errors[name] ? { status: "error" as const } : {});

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const found = Object.fromEntries(REQUIRED.map((n) => [n, check(n, form) ?? undefined]).filter(([, m]) => m)) as Partial<Record<FieldName, string>>;
    setErrors(found);
    const count = Object.keys(found).length;
    if (count) {
      setFailure(t.fixBelow(count));
      requestAnimationFrame(() => alertRef.current?.focus());
      return;
    }
    setSending(true);
    setFailure(null);
    keyRef.current ??= crypto.randomUUID();
    try {
      const res = await fetch("/contact/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...Object.fromEntries(form), key: keyRef.current }) });
      if (res.ok) {
        setSentTo(String(form.get("email")).trim());
        requestAnimationFrame(() => alertRef.current?.focus());
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      setFailure(res.status === 400 || res.status === 429 ? (body?.error?.message ?? t.sendFailed) : t.sendFailed);
    } catch {
      setFailure(t.sendFailed);
    }
    setSending(false);
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  if (sentTo) {
    return (
      <div ref={alertRef} tabIndex={-1} className="outline-none">
        <PageNote color="success">
          <AlertContent>
            <AlertTitle>{t.sentTitle}</AlertTitle>
            <AlertDescription>{t.sent(sentTo)}</AlertDescription>
          </AlertContent>
        </PageNote>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={send}
      onBlur={(e) => recheck(e.target, false)}
      onChange={(e) => recheck(e.target, true)}
      noValidate
      className="relative flex min-w-0 flex-col gap-5"
      aria-busy={sending}
    >
      {failure && (
        <div ref={alertRef} tabIndex={-1} className="outline-none">
          <PageNote color="error">
            <AlertContent>
              <AlertTitle>{failure}</AlertTitle>
            </AlertContent>
          </PageNote>
        </div>
      )}

      {/* People never see this field. A robot that fills it is answered as if it worked. */}
      <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field {...status("name")}>
          <FieldLabel>{t.name}</FieldLabel>
          <FieldControl render={<input className="input" />} name="name" maxLength={WALKTHROUGH_MAX.name} autoComplete="name" aria-invalid={Boolean(errors.name)} />
          <FieldMessage>{errors.name}</FieldMessage>
        </Field>
        <Field {...status("agency")}>
          <FieldLabel>{t.agency}</FieldLabel>
          <FieldControl render={<input className="input" />} name="agency" maxLength={WALKTHROUGH_MAX.agency} autoComplete="organization" aria-invalid={Boolean(errors.agency)} />
          <FieldMessage>{errors.agency}</FieldMessage>
        </Field>
        <Field {...status("email")}>
          <FieldLabel>{t.email}</FieldLabel>
          <FieldControl render={<input className="input" />} name="email" type="email" inputMode="email" maxLength={WALKTHROUGH_MAX.email} autoComplete="email" aria-invalid={Boolean(errors.email)} />
          {!errors.email && <FieldDescription>{t.emailHint}</FieldDescription>}
          <FieldMessage>{errors.email}</FieldMessage>
        </Field>
        <Field>
          <FieldLabel>{t.phone} <span className="font-normal text-secondary">{t.optional}</span></FieldLabel>
          <FieldControl render={<input className="input" />} name="phone" type="tel" maxLength={WALKTHROUGH_MAX.phone} autoComplete="tel" />
        </Field>
      </div>
      <Field>
        <FieldLabel>{t.message} <span className="font-normal text-secondary">{t.optional}</span></FieldLabel>
        <FieldControl name="message" maxLength={WALKTHROUGH_MAX.message} render={<Textarea rows={5} />} />
        <FieldDescription>{t.messageHint}</FieldDescription>
      </Field>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" color="primary" size="lg" loading={sending}>{sending ? t.sending : t.send}</Button>
        <span className="text-sm text-secondary">{t.sendNote}</span>
      </div>
    </form>
  );
}
