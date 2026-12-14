"use client";
import { useState, type FormEvent } from "react";
import { Alert, AlertContent, AlertTitle, Button, Field, FieldControl, FieldLabel, Heading, PinInput } from "@wizeworks/silicaui-react";
import { authWords, portalWords, type Lang } from "@tendline/i18n";
import { authCall, EMAIL, markUse } from "@tendline/ui/auth";
import { FieldMessage } from "@tendline/ui/field-message";

/** A US mobile number: 10 digits, with an optional leading 1. The API checks it again. */
const PHONE = /^1?[2-9]\d{2}[2-9]\d{6}$/;

/**
 * PORTAL-01: the email, then the 6-digit code emailed to it. Where the agency
 * has a text sender, the person may ask for the code by text instead. There is
 * no password. Both forms say method="post": a press before the page script
 * starts must never put an email or number in the address.
 */
export function CodeSignIn({ agency, lang, minutes, idleMinutes, next, note, textOn = false }: { agency: string; lang: Lang; minutes: number; idleMinutes: number; next: string; note: "out" | "ended" | "idle" | null; textOn?: boolean }) {
  const t = portalWords(lang);
  const [stage, setStage] = useState<"email" | "code">("email");
  const [via, setVia] = useState<"email" | "text">("email");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | undefined>();
  const [failure, setFailure] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);

  const checkEmail = (value: string) => (!value.trim() ? t.emailMissing : EMAIL.test(value.trim()) ? undefined : t.emailBad);
  const checkPhone = (value: string) => (!value.trim() ? t.phoneMissing : PHONE.test(value.replace(/\D/g, "")) ? undefined : t.phoneBad);
  const check = via === "email" ? checkEmail : checkPhone;
  const failureFor = (status: number) => (status === 429 ? t.tooMany : t.failed);

  /** Asks for a code. Better Auth answers the same whether or not the email is known, so nobody learns who has access. */
  const sendCode = async () => {
    setBusy(true);
    setFailure(null);
    const res =
      via === "email"
        ? await authCall("/email-otp/send-verification-otp", { email: email.trim(), type: "sign-in" }, lang)
        : await authCall("/text/send", { phone: phone.trim() }, lang);
    setBusy(false);
    if (!res.ok) {
      setFailure(failureFor(res.status));
      return false;
    }
    return true;
  };

  const start = async (e: FormEvent) => {
    e.preventDefault();
    const problem = check(via === "email" ? email : phone);
    setEmailError(problem);
    // The cursor goes back to the field that needs fixing, as on the staff sign-in.
    if (problem) return e.currentTarget.querySelector<HTMLInputElement>(via === "email" ? "input[name=email]" : "input[name=phone]")?.focus();
    if (await sendCode()) {
      setStage("code");
      setCode("");
      setCodeError(undefined);
      setResent(false);
    }
  };

  const verify = async (value: string) => {
    if (value.length < 6) return setCodeError(t.codeLabel);
    setBusy(true);
    setFailure(null);
    const res = via === "email" ? await authCall("/sign-in/email-otp", { email: email.trim(), otp: value }) : await authCall("/text/sign-in", { phone: phone.trim(), code: value });
    setBusy(false);
    if (res.ok) {
      markUse();
      return window.location.assign(next);
    }
    if (res.status === 403) return setFailure(t.notHere(agency));
    if (res.status === 0 || res.status === 429 || res.status >= 500) return setFailure(failureFor(res.status));
    setCodeError(t.badCode);
    setCode("");
  };

  const problem = failure && (
    <Alert color="error" variant="soft" role="alert">
      <AlertContent>
        <AlertTitle>{failure}</AlertTitle>
      </AlertContent>
    </Alert>
  );

  if (stage === "code") {
    return (
      <form
        method="post"
        className="flex flex-col gap-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void verify(code);
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Heading level={1} size={4}>{t.codeTitle}</Heading>
          <p className="text-sm text-secondary">{via === "email" ? t.codeLede(email.trim(), minutes) : t.codeLedeText(phone.trim(), minutes)}</p>
        </div>
        {problem}
        {resent && !failure && (
          <Alert color="success" variant="soft" role="status">
            <AlertContent>
              <AlertTitle>{t.codeSent}</AlertTitle>
            </AlertContent>
          </Alert>
        )}
        <div className="flex flex-col gap-2">
          <span id="code-label" className="text-sm font-medium">{t.codeLabel}</span>
          <PinInput
            length={6}
            size="lg"
            value={code}
            onValueChange={(v) => {
              setCode(v);
              if (codeError) setCodeError(undefined);
            }}
            onComplete={(v) => void verify(v)}
            autoFocus
            disabled={busy}
            aria-labelledby="code-label"
            aria-describedby={codeError ? "code-error" : undefined}
            aria-invalid={Boolean(codeError)}
            {...(codeError ? { color: "error" as const } : {})}
            className="justify-between"
          />
          {codeError && <p id="code-error" className="text-sm text-error">{codeError}</p>}
        </div>
        <Button type="submit" color="primary" block loading={busy}>{t.signInTitle}</Button>
        <div className="flex flex-col items-center gap-1">
          <Button
            type="button"
            variant="link"
            disabled={busy}
            onClick={async () => {
              setCode("");
              setCodeError(undefined);
              setResent(await sendCode());
            }}
          >
            {t.newCode}
          </Button>
          <Button
            type="button"
            variant="link"
            onClick={() => {
              setStage("email");
              setFailure(null);
              setCode("");
            }}
          >
            {via === "email" ? t.otherEmail : t.otherPhone}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form method="post" className="flex flex-col gap-5" noValidate onSubmit={start}>
      <div className="flex flex-col gap-1.5">
        <Heading level={1} size={4}>{t.signInTitle}</Heading>
        <p className="text-sm text-secondary">{via === "email" ? t.signInLede(agency) : t.textLede(agency)}</p>
      </div>
      {note && !failure && (
        <Alert color={note === "ended" ? "warning" : note === "idle" ? "info" : "success"} variant="soft" role="status">
          <AlertContent>
            <AlertTitle>{note === "ended" ? t.ended(agency) : note === "idle" ? authWords(lang).idleNote(idleMinutes) : t.signedOut}</AlertTitle>
          </AlertContent>
        </Alert>
      )}
      {problem}
      {via === "text" ? (
        <Field key="phone" {...(emailError ? { status: "error" as const } : {})}>
          <FieldLabel>{t.phone}</FieldLabel>
          <FieldControl
            render={<input className="input" />}
            type="tel"
            name="phone"
            autoComplete="tel"
            inputMode="tel"
            maxLength={20}
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (emailError) setEmailError(checkPhone(e.target.value));
            }}
            aria-invalid={Boolean(emailError)}
          />
          <FieldMessage>{emailError}</FieldMessage>
        </Field>
      ) : (
      <Field key="email" {...(emailError ? { status: "error" as const } : {})}>
        <FieldLabel>{t.email}</FieldLabel>
        <FieldControl
          render={<input className="input" />}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={200}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (emailError) setEmailError(checkEmail(e.target.value));
          }}
          aria-invalid={Boolean(emailError)}
        />
        <FieldMessage>{emailError}</FieldMessage>
      </Field>
      )}
      <Button type="submit" color="primary" block loading={busy}>{t.sendCode}</Button>
      {textOn && (
        <Button
          type="button"
          variant="link"
          className="self-center"
          onClick={() => {
            setVia(via === "email" ? "text" : "email");
            setEmailError(undefined);
            setFailure(null);
          }}
        >
          {via === "email" ? t.textInstead : t.emailInstead}
        </Button>
      )}
      {/* From 1024 px the side panel says this. */}
      <p className="text-center text-sm text-secondary lg:hidden">{t.noPassword}</p>
    </form>
  );
}
