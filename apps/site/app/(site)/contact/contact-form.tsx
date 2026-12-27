"use client";
import { PageNote } from "@tendline/ui/page-note";
import { useRef, useState } from "react";
import { AlertContent, AlertTitle, Button, Card, CardBody, Field, FieldControl, FieldDescription, FieldLabel, Heading, NativeSelect, Textarea } from "@wizeworks/silicaui-react";
import { MESSAGE_MAX, MESSAGE_TOPICS, type MessageTopic } from "@tendline/contracts";
import { siteWords, type Lang } from "@tendline/i18n";
import { CircleCheck } from "@tendline/ui/icons";
import { FieldMessage } from "@tendline/ui/field-message";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type FieldName = "name" | "email" | "phone" | "body";
const ALL: FieldName[] = ["name", "email", "phone", "body"]; // slop-ok: this form's own field names, in page order

/** What is wrong with one answer, or null. An email or a phone is enough; the API checks everything again. */
function check(name: FieldName, form: FormData, lang: Lang): string | null {
  const e = siteWords(lang).contactPage.errors;
  const v = (n: string) => String(form.get(n) ?? "").trim();
  switch (name) {
    case "name": return v("name") ? null : e.name;
    case "email": return v("email") ? (EMAIL.test(v("email")) ? null : e.email) : v("phone") ? null : e.reach;
    case "phone": return null;
    case "body": return v("body") ? null : e.body;
  }
}

/**
 * WEB-16: a visitor writes to the agency. The message is kept in the agency's
 * Messages; the agency's email says only that one came in. Checked when the
 * person leaves an answer and on each keystroke once it shows an error
 * (components.md: Forms). Nothing typed is lost when sending fails.
 */
export function ContactForm({ lang, topics }: { lang: Lang; topics: Record<MessageTopic, string> }) {
  const t = siteWords(lang);
  const c = t.contactPage;
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  // One key per message: a second click, or a retry after a lost answer, keeps one.
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const recheck = (name: FieldName, onlyIfShown: boolean) => {
    if (!formRef.current || (onlyIfShown && !errors[name])) return;
    const form = new FormData(formRef.current);
    // The phone answers the email's "or a phone" error too.
    const target = name === "phone" ? "email" : name;
    if (name === "phone" && !errors.email) return;
    setErrors((e) => ({ ...e, [target]: check(target, form, lang) ?? undefined }));
  };
  const fieldOf = (target: EventTarget) => {
    const name = (target as HTMLInputElement).name as FieldName;
    return ALL.includes(name) ? name : null;
  };
  const status = (name: FieldName) => (errors[name] ? { status: "error" as const } : {});

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const found = Object.fromEntries(ALL.map((n) => [n, check(n, form, lang) ?? undefined]).filter(([, m]) => m)) as Partial<Record<FieldName, string>>;
    setErrors(found);
    const count = Object.keys(found).length;
    if (count) {
      setFailure(t.fixBelow(count));
      requestAnimationFrame(() => alertRef.current?.focus());
      return;
    }
    setSending(true);
    setFailure(null);
    try {
      const body = { ...Object.fromEntries(form), lang, key };
      const res = await fetch("/contact/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (res.ok) {
        formRef.current?.reset();
        setSent(true);
        setSending(false);
        return;
      }
      const answer = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      setFailure(answer?.error?.message ?? c.sendFailed);
    } catch {
      setFailure(c.sendFailed);
    }
    setSending(false);
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  if (sent) {
    return (
      <Card className="min-w-0 flex-[999_1_32rem]">
        <CardBody className="gap-4 p-6 sm:p-8" role="status">
          <span className="grid size-12 place-items-center rounded-full bg-success/15">
            <CircleCheck aria-hidden className="size-7 text-success" />
          </span>
          <Heading level={2} size={3}>{c.sentTitle}</Heading>
          <p className="text-lg text-secondary">{c.sentLede}</p>
          <Button
            className="self-start"
            onClick={() => {
              setKey(crypto.randomUUID());
              setSent(false);
            }}
          >
            {c.sendAnother}
          </Button>
        </CardBody>
      </Card>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={send}
      onBlur={(e) => {
        const name = fieldOf(e.target);
        if (name) recheck(name, false);
      }}
      onChange={(e) => {
        const name = fieldOf(e.target);
        if (name) recheck(name, true);
      }}
      noValidate
      className="flex min-w-0 flex-[999_1_32rem] flex-col gap-5"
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

      <Card>
        <CardBody className="flex flex-col gap-4 p-5 sm:p-6">
          <Field {...status("name")}>
            <FieldLabel>{c.name}</FieldLabel>
            <FieldControl render={<input className="input" />} name="name" maxLength={MESSAGE_MAX.name} autoComplete="name" aria-invalid={Boolean(errors.name)} />
            <FieldMessage>{errors.name}</FieldMessage>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field {...status("email")}>
              <FieldLabel>{c.email}</FieldLabel>
              <FieldControl render={<input className="input" />} name="email" type="email" maxLength={MESSAGE_MAX.email} autoComplete="email" inputMode="email" aria-invalid={Boolean(errors.email)} />
              {!errors.email && <FieldDescription>{c.reachHint}</FieldDescription>}
              <FieldMessage>{errors.email}</FieldMessage>
            </Field>
            <Field>
              <FieldLabel>{c.phone}</FieldLabel>
              <FieldControl render={<input className="input" />} name="phone" type="tel" maxLength={MESSAGE_MAX.phone} autoComplete="tel" />
            </Field>
          </div>
          <Field>
            <FieldLabel>{c.topic}</FieldLabel>
            <FieldControl
              name="topic"
              defaultValue="services"
              render={
                <NativeSelect>
                  {MESSAGE_TOPICS.map((k) => <option key={k} value={k}>{topics[k]}</option>)}
                </NativeSelect>
              }
            />
          </Field>
          <Field {...status("body")}>
            <FieldLabel>{c.body}</FieldLabel>
            <FieldControl name="body" maxLength={MESSAGE_MAX.body} aria-invalid={Boolean(errors.body)} render={<Textarea rows={6} />} />
            {!errors.body && <FieldDescription>{c.bodyHint}</FieldDescription>}
            <FieldMessage>{errors.body}</FieldMessage>
          </Field>
        </CardBody>
      </Card>

      <Button type="submit" color="primary" size="lg" loading={sending} className="self-start">{sending ? t.sending : c.send}</Button>
    </form>
  );
}
