"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, AlertContent, AlertTitle, Button, Field, FieldControl, FieldLabel, Heading } from "@wizeworks/silicaui-react";
import { RESEND_WAIT_SECONDS, SET_PASSWORD_HOURS } from "@tendline/contracts";
import { authWords, type Lang } from "@tendline/i18n";
import { MailCheck } from "../../icons";
import { authCall, EMAIL } from "./auth-call";
import { FieldMessage } from "../field-message/field-message";

/**
 * PLAT-01: ask for a set-password link. The answer is the same whether or not
 * the email has an account, so the page never tells anyone who works here.
 * Once sent, the link can be sent again after a short wait, or the person can
 * start over with a different email.
 */
export function ForgotForm({ lang }: { lang: Lang }) {
  const t = authWords(lang);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [failure, setFailure] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const [sentAgain, setSentAgain] = useState(false);

  // "Send it again" counts down to zero, one second at a time, after each send.
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const request = async (to: string) => {
    setBusy(true);
    setFailure(null);
    const res = await authCall("/request-password-reset", { email: to });
    setBusy(false);
    if (res.ok) {
      setWait(RESEND_WAIT_SECONDS);
      return true;
    }
    setFailure(res.status === 429 ? t.tooMany : t.failed);
    return false;
  };

  const check = (value: string) => (!value.trim() ? t.emailMissing : EMAIL.test(value.trim()) ? undefined : t.emailBad);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const found = check(email);
    setError(found);
    if (found) return;
    if (await request(email.trim())) setSentTo(email.trim());
  };

  const sendAgain = async () => {
    setSentAgain(false);
    if (sentTo && (await request(sentTo))) setSentAgain(true);
  };

  const startOver = () => {
    setSentTo(null);
    setEmail("");
    setError(undefined);
    setFailure(null);
    setSentAgain(false);
    setWait(0);
  };

  const problem = failure && (
    <Alert color="error" variant="soft" role="alert">
      <AlertContent>
        <AlertTitle>{failure}</AlertTitle>
      </AlertContent>
    </Alert>
  );

  if (sentTo) {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col items-center gap-4 text-center" role="status">
          <span className="grid size-12 place-items-center rounded-full bg-success/15 text-success">
            <MailCheck aria-hidden className="size-6" />
          </span>
          <Heading level={1} size={4}>{t.forgotSentTitle}</Heading>
          <p className="text-sm text-secondary">{t.forgotSent(sentTo, SET_PASSWORD_HOURS)}</p>
        </div>
        {problem}
        {sentAgain && !failure && (
          <Alert color="success" variant="soft" role="status">
            <AlertContent>
              <AlertTitle>{t.sentAgain}</AlertTitle>
            </AlertContent>
          </Alert>
        )}
        <div className="flex flex-col gap-3">
          <p className="text-center text-sm text-secondary">{t.forgotNotGot}</p>
          <Button type="button" block loading={busy} disabled={wait > 0} onClick={() => void sendAgain()}>
            {t.sendAgain}
          </Button>
          {wait > 0 && <p className="text-center text-sm text-secondary">{t.sendAgainIn(wait)}</p>}
          <Button type="button" variant="link" className="self-center" onClick={startOver}>
            {t.useOtherEmail}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form method="post" className="flex flex-col gap-5" noValidate onSubmit={send}>
      <div className="flex flex-col gap-1.5">
        <Heading level={1} size={4}>{t.forgotTitle}</Heading>
        <p className="text-sm text-secondary">{t.forgotLede}</p>
      </div>
      {problem}
      <Field {...(error ? { status: "error" as const } : {})}>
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
          autoFocus
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError(check(e.target.value));
          }}
          onBlur={() => email && setError(check(email))}
          aria-invalid={Boolean(error)}
        />
        <FieldMessage>{error}</FieldMessage>
      </Field>
      <Button type="submit" color="primary" block loading={busy}>{t.sendLink}</Button>
    </form>
  );
}
