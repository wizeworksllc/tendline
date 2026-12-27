"use client";
import { PageNote } from "../page-note/page-note";
import { useState, type FormEvent } from "react";
import { AlertContent, AlertTitle, Button, Field, FieldControl, FieldLabel, Heading, PasswordInput, PinInput, Step, Steps } from "@wizeworks/silicaui-react";
import { authWords, type Lang } from "@tendline/i18n";
import { Copy, Download, Smartphone } from "../../icons";
import { QrImage } from "../qr-image/qr-image";
import { authCall } from "./auth-call";
import { markUse } from "./last-use";
import { FieldMessage } from "../field-message/field-message";

type Stage = "password" | "scan" | "codes";
const STAGES: Stage[] = ["password", "scan", "codes"]; // slop-ok: this page's own three steps, in order

/** The key inside an otpauth:// address, in groups of four so it is easy to type. */
function keyOf(uri: string): string {
  const secret = new URL(uri).searchParams.get("secret") ?? "";
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

/**
 * PLAT-01: turn on two-step sign-in. Confirm the password, add the account to
 * an authenticator app and prove it with one code, then keep the backup codes.
 */
export function TwoStepSetup({ lang, home }: { lang: Lang; /** Where the app starts once setup is done. */ home: string }) {
  const t = authWords(lang);
  const [stage, setStage] = useState<Stage>("password");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uri, setUri] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [keyCopied, setKeyCopied] = useState(false);

  const failed = (status: number) => setFailure(status === 429 ? t.tooMany : t.failed);

  const start = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) return setError(t.passwordMissing);
    setBusy(true);
    setFailure(null);
    const res = await authCall<{ totpURI: string; backupCodes: string[] }>("/two-factor/enable", { password });
    setBusy(false);
    if (res.ok && res.data) {
      setUri(res.data.totpURI);
      setBackupCodes(res.data.backupCodes);
      setPassword("");
      setError(undefined);
      return setStage("scan");
    }
    if (res.status === 400 || res.status === 401) return setError(t.wrongPassword);
    failed(res.status);
  };

  const confirm = async (value: string) => {
    if (value.length < 6) return setError(t.codeLabel);
    setBusy(true);
    setFailure(null);
    const res = await authCall("/two-factor/verify-totp", { code: value });
    setBusy(false);
    if (res.ok) {
      setError(undefined);
      return setStage("codes");
    }
    if (res.status === 0 || res.status === 429 || res.status >= 500) return failed(res.status);
    setError(t.badCode);
    setCode("");
  };

  // The key without its spaces, as the apps take it.
  const copyKey = async () => {
    await navigator.clipboard.writeText(new URL(uri).searchParams.get("secret") ?? "");
    setKeyCopied(true);
  };
  const codesText = backupCodes.join("\n");
  const copy = async () => {
    await navigator.clipboard.writeText(codesText);
    setCopied(true);
  };
  const download = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([`${codesText}\n`], { type: "text/plain" }));
    link.download = t.codesFile;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const at = STAGES.indexOf(stage);
  const labels = [t.stepPassword, t.stepScan, t.stepCodes];

  return (
    <div className="flex flex-col gap-page">
      <div className="flex flex-col gap-1.5">
        <Heading level={1} size={4}>{t.twoStepTitle}</Heading>
        <p className="text-sm text-secondary">{t.twoStepLede}</p>
      </div>

      {/* Three steps always fit: no scroll box. Silica's steps scroll, and a two-line label at 390 px made a 2 px scroll bar (S02). */}
      <Steps className="w-full overflow-visible text-xs sm:text-sm" aria-label={t.stepOf(at + 1, STAGES.length)}>
        {labels.map((label, i) => (
          <Step
            key={label}
            {...(i <= at ? { color: "primary" as const } : {})}
            {...(i < at ? { "data-content": "✓" } : {})}
            aria-current={i === at ? "step" : undefined}
          >
            {label}
          </Step>
        ))}
      </Steps>

      {failure && (
        <PageNote color="error" role="alert">
          <AlertContent>
            <AlertTitle>{failure}</AlertTitle>
          </AlertContent>
        </PageNote>
      )}

      {stage === "password" && (
        <form method="post" className="flex flex-col gap-5" noValidate onSubmit={start}>
          <input type="text" name="username" autoComplete="username" hidden readOnly />
          <Field {...(error ? { status: "error" as const } : {})}>
            <FieldLabel>{t.password}</FieldLabel>
            <FieldControl
              render={<PasswordInput className="w-full [&_button]:relative [&_button]:after:absolute [&_button]:after:-inset-2.5 [&_button]:after:content-['']" toggleAriaLabel={{ show: t.showPassword, hide: t.hidePassword }} />}
              name="password"
              autoComplete="current-password"
              maxLength={128}
              autoFocus
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(undefined);
              }}
              aria-invalid={Boolean(error)}
            />
            <FieldMessage>{error}</FieldMessage>
          </Field>
          <Button type="submit" color="primary" block loading={busy}>{t.start}</Button>
        </form>
      )}

      {stage === "scan" && (
        <form method="post"
          className="flex flex-col gap-5"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void confirm(code);
          }}
        >
          {/* S02 F02 C02: a phone cannot scan its own screen. Under sm the code gives way to a button that opens the authenticator app with the account (the otpauth address). */}
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
            <QrImage value={uri} label={t.qrLabel} size={168} className="shrink-0 max-sm:hidden" />
            <div className="flex w-full min-w-0 flex-col gap-3">
              <p className="text-sm max-sm:hidden">{t.scanLede}</p>
              <p className="text-sm sm:hidden">{t.phoneLede}</p>
              <div className="flex flex-col gap-1.5 sm:hidden">
                <a href={uri} className="btn btn-block">
                  <Smartphone aria-hidden />
                  {t.addToApp}
                </a>
                <span className="text-sm text-secondary">{t.addToAppHint}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-sm text-secondary max-sm:hidden">{t.manualKey}</span>
                <span className="text-sm text-secondary sm:hidden">{t.manualKeyPhone}</span>
                <div className="flex items-start gap-2">
                  <code className="min-w-0 flex-1 rounded-field bg-base-200 px-2 py-1.5 font-mono text-sm break-words select-all">{keyOf(uri)}</code>
                  <Button type="button" size="sm" className="shrink-0" onClick={() => void copyKey()}>
                    <Copy aria-hidden />
                    {keyCopied ? t.keyCopied : t.copyKey}
                  </Button>
                </div>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span id="app-code-label" className="text-sm font-medium">{t.appCodeLabel}</span>
            <PinInput
              length={6}
              size="lg"
              value={code}
              onValueChange={(v) => {
                setCode(v);
                if (error) setError(undefined);
              }}
              onComplete={(v) => void confirm(v)}
              disabled={busy}
              aria-labelledby="app-code-label"
              aria-describedby={error ? "app-code-error" : undefined}
              aria-invalid={Boolean(error)}
              {...(error ? { color: "error" as const } : {})}
            />
            {error && <p id="app-code-error" className="text-sm text-error">{error}</p>}
          </div>
          <Button type="submit" color="primary" block loading={busy}>{t.turnOn}</Button>
        </form>
      )}

      {stage === "codes" && (
        <div className="flex flex-col gap-5">
          <p className="text-sm">{t.codesLede}</p>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-box bg-base-200 p-4 font-mono text-sm" aria-label={t.stepCodes}>
            {backupCodes.map((c) => <li key={c}>{c}</li>)}
          </ul>
          <div className="grid grid-cols-2 gap-3">
            <Button type="button" onClick={() => void copy()}>
              <Copy aria-hidden />
              {copied ? t.copied : t.copyCodes}
            </Button>
            <Button type="button" onClick={download}>
              <Download aria-hidden />
              {t.downloadCodes}
            </Button>
          </div>
          <Button type="button" color="primary" block onClick={() => {
            markUse();
            window.location.assign(home);
          }}>{t.codesDone}</Button>
        </div>
      )}
    </div>
  );
}
