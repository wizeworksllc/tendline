"use client";
import { useState, type FormEvent } from "react";
import {
  Alert,
  AlertContent,
  AlertTitle,
  Button,
  Field,
  FieldControl,
  FieldLabel,
  Heading,
  PasswordInput,
  PinInput,
} from "@wizeworks/silicaui-react";
import { authWords, type Lang } from "@tendline/i18n";
import { authCall, EMAIL } from "./auth-call";

type Stage = "password" | "app" | "backup";

/**
 * PLAT-01: email and password, then the code from the authenticator app (or a backup code).
 * Every sign-in form says method="post": a press before the page script starts must never put a password in the address.
 */
export function SignInForm({
  agency,
  lang,
  next,
  signedOut,
  lede,
}: {
  agency: string;
  lang: Lang;
  next: string;
  signedOut: boolean;
  /** The line under the heading, when "Staff sign-in for ..." is not who signs in here (the operator console). */
  lede?: string;
}) {
  const t = authWords(lang);
  const [stage, setStage] = useState<Stage>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<{ email?: string | undefined; password?: string | undefined; code?: string | undefined }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const status = (name: keyof typeof errors) => ({
    ...(errors[name] ? { status: "error" as const } : {}),
    statusMessage: errors[name] ?? "",
  });

  const checkEmail = (value: string) => (!value.trim() ? t.emailMissing : EMAIL.test(value.trim()) ? undefined : t.emailBad);
  const checkPassword = (value: string) => (value ? undefined : t.passwordMissing);

  /** Shown above the form for anything that is not one field's fault. */
  const failureFor = (statusCode: number) => (statusCode === 429 ? t.tooMany : t.failed);

  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    const found = { email: checkEmail(email), password: checkPassword(password) };
    setErrors(found);
    if (found.email || found.password) return;
    setBusy(true);
    setFailure(null);
    const res = await authCall<{ twoFactorRedirect?: boolean }>("/sign-in/email", { email: email.trim(), password });
    setBusy(false);
    if (res.ok && res.data?.twoFactorRedirect) {
      setStage("app");
      setCode("");
      return;
    }
    if (res.ok) return window.location.assign(next);
    if (res.status === 401) return setFailure(t.badPassword);
    if (res.status === 403) return setFailure((res.data as { code?: string } | null)?.code === "ACCOUNT_OFF" ? t.switchedOff(agency) : t.notHere(agency));
    setFailure(failureFor(res.status));
  };

  const verify = async (value: string) => {
    const typed = value.trim();
    if (!typed) return setErrors({ code: stage === "app" ? t.codeLabel : t.backupLabel });
    setBusy(true);
    setFailure(null);
    const res = await authCall(stage === "app" ? "/two-factor/verify-totp" : "/two-factor/verify-backup-code", { code: typed });
    setBusy(false);
    if (res.ok) return window.location.assign(next);
    if (res.status === 0 || res.status === 429 || res.status >= 500) return setFailure(failureFor(res.status));
    setErrors({ code: stage === "app" ? t.badCode : t.badBackup });
    setCode("");
  };

  const problem = failure && (
    <Alert color="error" variant="soft" role="alert">
      <AlertContent>
        <AlertTitle>{failure}</AlertTitle>
      </AlertContent>
    </Alert>
  );

  if (stage !== "password") {
    const app = stage === "app";
    return (
      <form method="post"
        className="flex flex-col gap-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void verify(code);
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Heading level={1} size={4}>{t.codeTitle}</Heading>
          <p className="text-sm text-secondary">{app ? t.codeLede(agency) : t.backupLede}</p>
        </div>
        {problem}
        {app ? (
          <div className="flex flex-col gap-2">
            <span id="code-label" className="text-sm font-medium">{t.codeLabel}</span>
            <PinInput
              key="app"
              length={6}
              size="lg"
              value={code}
              onValueChange={(v) => {
                setCode(v);
                if (errors.code) setErrors({});
              }}
              onComplete={(v) => void verify(v)}
              autoFocus
              disabled={busy}
              aria-labelledby="code-label"
              aria-describedby={errors.code ? "code-error" : undefined}
              aria-invalid={Boolean(errors.code)}
              {...(errors.code ? { color: "error" as const } : {})}
              className="justify-between"
            />
            {errors.code && <p id="code-error" className="text-sm text-error">{errors.code}</p>}
          </div>
        ) : (
          <Field key="backup" {...status("code")}>
            <FieldLabel>{t.backupLabel}</FieldLabel>
            <FieldControl
              render={<input className="input font-mono" />}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (errors.code) setErrors({});
              }}
              autoComplete="one-time-code"
              autoCapitalize="off"
              spellCheck={false}
              autoFocus
              maxLength={40}
              aria-invalid={Boolean(errors.code)}
            />
          </Field>
        )}
        <Button type="submit" color="primary" block loading={busy}>{t.verify}</Button>
        <Button
          type="button"
          variant="link"
          className="self-center"
          onClick={() => {
            setStage(app ? "backup" : "app");
            setCode("");
            setErrors({});
            setFailure(null);
          }}
        >
          {app ? t.useBackup : t.useApp}
        </Button>
      </form>
    );
  }

  return (
    <form method="post" className="flex flex-col gap-5" noValidate onSubmit={signIn}>
      <div className="flex flex-col gap-1.5">
        <Heading level={1} size={4}>{t.signInTitle}</Heading>
        <p className="text-sm text-secondary">{lede ?? t.signInLede(agency)}</p>
      </div>
      {signedOut && !failure && (
        <Alert color="success" variant="soft" role="status">
          <AlertContent>
            <AlertTitle>{t.signedOutNote}</AlertTitle>
          </AlertContent>
        </Alert>
      )}
      {problem}
      <Field {...status("email")}>
        <FieldLabel>{t.workEmail}</FieldLabel>
        <FieldControl
          render={<input className="input" />}
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={200}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email) setErrors((x) => ({ ...x, email: checkEmail(e.target.value) }));
          }}
          onBlur={() => email && setErrors((x) => ({ ...x, email: checkEmail(email) }))}
          aria-invalid={Boolean(errors.email)}
        />
      </Field>
      <Field {...status("password")}>
        <div className="flex items-baseline justify-between gap-3">
          <FieldLabel>{t.password}</FieldLabel>
          <a href="/forgot-password" className="link link-hover relative after:absolute after:-inset-y-3 after:inset-x-0 after:content-[''] text-sm text-primary">{t.forgotLink}</a>
        </div>
        <FieldControl
          render={<PasswordInput className="w-full [&_button]:relative [&_button]:after:absolute [&_button]:after:-inset-2.5 [&_button]:after:content-['']" toggleAriaLabel={{ show: t.showPassword, hide: t.hidePassword }} />}
          name="password"
          autoComplete="current-password"
          maxLength={128}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (errors.password) setErrors((x) => ({ ...x, password: checkPassword(e.target.value) }));
          }}
          aria-invalid={Boolean(errors.password)}
        />
      </Field>
      <Button type="submit" color="primary" block loading={busy}>{t.signIn}</Button>
    </form>
  );
}
