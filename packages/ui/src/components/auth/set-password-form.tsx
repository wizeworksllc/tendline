"use client";
import { PageNote } from "../page-note/page-note";
import { useState, type FormEvent } from "react";
import { AlertContent, AlertTitle, Button, Field, FieldControl, FieldDescription, FieldLabel, Heading, PasswordInput } from "@wizeworks/silicaui-react";
import { MIN_PASSWORD_LENGTH } from "@tendline/contracts";
import { authWords, type AuthWords, type Lang } from "@tendline/i18n";
import { CircleAlert, CircleCheck } from "../../icons";
import { authCall } from "./auth-call";
import { FieldMessage } from "../field-message/field-message";
import type { LinkCheck } from "./set-password-link";

/** PLAT-01: what the second box says: nothing when it matches, else why not. */
export function againProblem(again: string, first: string, t: Pick<AuthWords, "againMissing" | "mismatch">): string | undefined {
  if (!again) return t.againMissing;
  return again === first ? undefined : t.mismatch;
}

/**
 * PLAT-01: the page an invite or a reset email links to. Sets the password, then sends the person to sign in.
 * The page checks the link first (`link`): a dead one shows "expired" at once, a good one names the account.
 */
export function SetPasswordForm({ lang, token, link }: { lang: Lang; token: string | null; link: LinkCheck }) {
  const t = authWords(lang);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [errors, setErrors] = useState<{ password?: string | undefined; again?: string | undefined }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [state, setState] = useState<"form" | "done" | "expired">(token && link.valid !== false ? "form" : "expired");
  const [busy, setBusy] = useState(false);

  const checkPassword = (v: string) => (v.length >= MIN_PASSWORD_LENGTH ? undefined : t.tooShort(MIN_PASSWORD_LENGTH));
  const checkAgain = (v: string, first = password) => againProblem(v, first, t);
  const toggle = { show: t.showPassword, hide: t.hidePassword };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const found = { password: checkPassword(password), again: checkAgain(again) };
    setErrors(found);
    if (found.password || found.again) return;
    setBusy(true);
    setFailure(null);
    const res = await authCall("/reset-password", { newPassword: password, token });
    setBusy(false);
    if (res.ok) return setState("done");
    if (res.status === 400) return setState("expired");
    setFailure(res.status === 429 ? t.tooMany : t.failed);
  };

  if (state !== "form") {
    const done = state === "done";
    return (
      <div className="flex flex-col items-center gap-4 text-center" role="status">
        <span className={`grid size-12 place-items-center rounded-full ${done ? "bg-success/15 text-success" : "bg-warning/15 text-warning"}`}>
          {done ? <CircleCheck aria-hidden className="size-6" /> : <CircleAlert aria-hidden className="size-6" />}
        </span>
        <Heading level={1} size={4}>{done ? t.setDoneTitle : t.badLink}</Heading>
        {done && <p className="text-sm text-secondary">{t.setDoneBody}</p>}
        <a href={done ? "/sign-in" : "/forgot-password"} className="btn btn-primary w-full">
          {done ? t.signIn : t.askAgain}
        </a>
        {!done && <a href="/sign-in" className="link link-hover text-sm text-primary">{t.backToSignIn}</a>}
      </div>
    );
  }

  return (
    <form method="post" className="flex flex-col gap-5" noValidate onSubmit={save}>
      <div className="flex flex-col gap-1.5">
        <Heading level={1} size={4}>{t.setTitle}</Heading>
        {link.valid === true && <p className="text-sm font-medium break-all">{t.setFor(link.email)}</p>}
        <p className="text-sm text-secondary">{t.setLede}</p>
      </div>
      {failure && (
        <PageNote color="error" role="alert">
          <AlertContent>
            <AlertTitle>{failure}</AlertTitle>
          </AlertContent>
        </PageNote>
      )}
      {/* Lets a password manager save the new password against the right account. */}
      <input type="text" name="username" autoComplete="username" hidden readOnly value={link.valid === true ? link.email : ""} />
      <Field {...(errors.password ? { status: "error" as const } : {})}>
        <FieldLabel>{t.newPassword}</FieldLabel>
        <FieldControl
          render={<PasswordInput className="w-full [&_button]:relative [&_button]:after:absolute [&_button]:after:-inset-2.5 [&_button]:after:content-['']" toggleAriaLabel={toggle} />}
          name="new-password"
          autoComplete="new-password"
          maxLength={128}
          autoFocus
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (errors.password) setErrors((x) => ({ ...x, password: checkPassword(e.target.value) }));
            if (errors.again) setErrors((x) => ({ ...x, again: checkAgain(again, e.target.value) }));
          }}
          onBlur={() => password && setErrors((x) => ({ ...x, password: checkPassword(password) }))}
          aria-invalid={Boolean(errors.password)}
        />
        {!errors.password && <FieldDescription>{t.tooShort(MIN_PASSWORD_LENGTH)}</FieldDescription>}
        <FieldMessage>{errors.password}</FieldMessage>
      </Field>
      <Field {...(errors.again ? { status: "error" as const } : {})}>
        <FieldLabel>{t.confirmPassword}</FieldLabel>
        <FieldControl
          render={<PasswordInput className="w-full [&_button]:relative [&_button]:after:absolute [&_button]:after:-inset-2.5 [&_button]:after:content-['']" toggleAriaLabel={toggle} />}
          name="confirm-password"
          autoComplete="new-password"
          maxLength={128}
          value={again}
          onChange={(e) => {
            setAgain(e.target.value);
            if (errors.again) setErrors((x) => ({ ...x, again: checkAgain(e.target.value) }));
          }}
          onBlur={() => again && setErrors((x) => ({ ...x, again: checkAgain(again) }))}
          aria-invalid={Boolean(errors.again)}
        />
        <FieldMessage>{errors.again}</FieldMessage>
      </Field>
      <Button type="submit" color="primary" block loading={busy}>{t.setButton}</Button>
      <a href="/sign-in" className="link link-hover self-center text-sm text-primary">{t.backToSignIn}</a>
    </form>
  );
}
