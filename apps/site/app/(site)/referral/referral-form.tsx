"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, type KeyboardEvent } from "react";
import {
  Alert,
  AlertContent,
  AlertTitle,
  Button,
  Card,
  CardBody,
  CheckboxGroup,
  CheckboxOption,
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
  FieldStatus,
  Fieldset,
  FieldsetLegend,
  FileUpload,
  NativeSelect,
  RadioGroup,
  RadioOption,
  Textarea,
} from "@wizeworks/silicaui-react";
import {
  DOCUMENT_MAX_BYTES,
  DOCUMENT_TYPES,
  GUARDIAN_ROLES,
  LANGUAGES,
  LIVING_SITUATIONS,
  REFERRAL_RISKS,
  REFERRAL_URGENCIES,
  type ClientService,
  type GuardianRole,
  type Language,
  type LivingSituation,
  type ReferralRisk,
  type ReferralUrgency,
} from "@tendline/contracts";
import { siteWords, type Lang, type SiteWords } from "@tendline/i18n";
import { FieldMessage } from "@tendline/ui/field-message";
import { DateField } from "@tendline/ui/date-field";

const ACCEPT = "application/pdf,image/jpeg,image/png,image/heic,.pdf,.jpg,.jpeg,.png,.heic";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SECTION = "flex min-w-0 flex-col gap-4";
const ROW = "grid gap-4 sm:grid-cols-2";

type FieldName = "coordinatorName" | "regionalCenterId" | "coordinatorEmail" | "firstName" | "lastName" | "dob" | "uci" | "service" | "reason" | "file";

/** What is wrong with one answer, in the visitor's language, or null. The API checks everything again. */
function check(name: FieldName, form: FormData, file: File | null, t: SiteWords): string | null {
  const v = String(form.get(name) ?? "").trim();
  switch (name) {
    case "coordinatorName": return v ? null : t.errors.name;
    case "regionalCenterId": return v ? null : t.errors.center;
    case "coordinatorEmail": return EMAIL.test(v) ? null : t.errors.email;
    case "firstName": return v ? null : t.errors.firstName;
    case "lastName": return v ? null : t.errors.lastName;
    case "dob": return !v ? t.errors.dob : v > new Date().toLocaleDateString("en-CA") ? t.errors.dobFuture : null;
    case "uci": return !v || /^\d{7}$/.test(v) ? null : t.errors.uci;
    case "service": return v ? null : t.errors.service;
    case "reason": return v ? null : t.errors.reason;
    case "file":
      if (!file) return null;
      if (file.size > DOCUMENT_MAX_BYTES) return t.errors.fileSize;
      return (DOCUMENT_TYPES as readonly string[]).includes(file.type) || /\.(pdf|jpe?g|png|heic)$/i.test(file.name) ? null : t.errors.fileType;
  }
}

/** A file input opens its picker on Enter or Space, the same way a click on the box does. */
function openPickerOnKey(e: KeyboardEvent<HTMLInputElement>) {
  e.stopPropagation();
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  e.currentTarget.click();
}

const ALL: FieldName[] = ["coordinatorName", "regionalCenterId", "coordinatorEmail", "firstName", "lastName", "dob", "uci", "service", "reason", "file"]; // slop-ok: this form's own field names, in page order

/**
 * REF-01: a Service Coordinator refers someone with no account. Each answer is
 * checked when the person leaves it and again on every keystroke once it shows
 * an error (components.md: Forms). Nothing typed is lost when sending fails.
 */
export function ReferralForm({
  lang,
  centers,
  services,
  languages,
  urgencies,
  risks: riskWords,
  livings,
  guardianRoles,
}: {
  lang: Lang;
  centers: { id: string; name: string }[];
  services: { kind: ClientService; label: string }[];
  languages: Record<Language, string>;
  urgencies: Record<ReferralUrgency, string>;
  risks: Record<ReferralRisk, string>;
  livings: Record<LivingSituation, string>;
  guardianRoles: Record<GuardianRole, string>;
}) {
  const t = siteWords(lang);
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [risks, setRisks] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const file = files[0] ?? null;

  const recheck = (name: FieldName, onlyIfShown: boolean) => {
    if (!formRef.current || (onlyIfShown && !errors[name])) return;
    const message = check(name, new FormData(formRef.current), file, t);
    setErrors((e) => ({ ...e, [name]: message ?? undefined }));
  };
  const fieldOf = (target: EventTarget) => {
    const name = (target as HTMLInputElement).name as FieldName;
    return ALL.includes(name) ? name : null;
  };

  /*
   * The message is always given (empty when the answer is fine) so Field keeps
   * the same children. If the tree changed, React would build a new input and
   * the person would lose what they typed and their place.
   */
  const status = (name: FieldName) => (errors[name] ? { status: "error" as const } : {});

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const found = Object.fromEntries(ALL.map((n) => [n, check(n, form, file, t) ?? undefined]).filter(([, m]) => m)) as Partial<Record<FieldName, string>>;
    setErrors(found);
    const count = Object.keys(found).length;
    if (count) {
      setFailure(t.fixBelow(count));
      requestAnimationFrame(() => alertRef.current?.focus());
      return;
    }
    form.delete("file");
    if (file) form.set("file", file);
    setSending(true);
    setFailure(null);
    try {
      const res = await fetch("/referral/send", { method: "POST", body: form });
      if (res.ok) {
        router.push("/referral/sent");
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      setFailure(body?.error?.message ?? t.sendFailed);
    } catch {
      setFailure(t.sendFailed);
    }
    setSending(false);
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  return (
    <form
      ref={formRef}
      onSubmit={send}
      onBlur={(e) => {
        const name = fieldOf(e.target);
        if (name && name !== "file") recheck(name, false);
      }}
      onChange={(e) => {
        const name = fieldOf(e.target);
        if (name) recheck(name, true);
      }}
      noValidate
      className="flex min-w-0 flex-[999_1_36rem] flex-col gap-5"
      aria-busy={sending}
    >
      {failure && (
        <div ref={alertRef} tabIndex={-1} className="outline-none">
          <Alert color="error" variant="soft">
            <AlertContent>
              <AlertTitle>{failure}</AlertTitle>
            </AlertContent>
          </Alert>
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
        <CardBody className="p-5 sm:p-6">
      <Fieldset className={SECTION}>
        <FieldsetLegend className="float-left mb-1 w-full p-0 text-lg font-semibold">{t.you}</FieldsetLegend>
        <div className={ROW}>
          <Field {...status("coordinatorName")}>
            <FieldLabel>{t.yourName}</FieldLabel>
            <FieldControl render={<input className="input" />} name="coordinatorName" maxLength={120} autoComplete="name" aria-invalid={Boolean(errors.coordinatorName)} />
            <FieldMessage>{errors.coordinatorName}</FieldMessage>
          </Field>
          <Field {...status("regionalCenterId")}>
            <FieldLabel>{t.regionalCenter}</FieldLabel>
            <FieldControl
              name="regionalCenterId"
              defaultValue={centers.length === 1 ? centers[0]!.id : ""}
              aria-invalid={Boolean(errors.regionalCenterId)}
              render={
                <NativeSelect>
                  <option value="">{t.chooseCenter}</option>
                  {centers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </NativeSelect>
              }
            />
            <FieldMessage>{errors.regionalCenterId}</FieldMessage>
          </Field>
          <Field {...status("coordinatorEmail")}>
            <FieldLabel>{t.workEmail}</FieldLabel>
            <FieldControl render={<input className="input" />} name="coordinatorEmail" type="email" maxLength={200} autoComplete="email" inputMode="email" aria-invalid={Boolean(errors.coordinatorEmail)} />
            {!errors.coordinatorEmail && <FieldDescription>{t.workEmailHint}</FieldDescription>}
            <FieldMessage>{errors.coordinatorEmail}</FieldMessage>
          </Field>
          <Field>
            <FieldLabel>{t.workPhone} <span className="font-normal text-secondary">{t.optional}</span></FieldLabel>
            <FieldControl name="coordinatorPhone" type="tel" maxLength={40} autoComplete="tel" />
          </Field>
        </div>
      </Fieldset>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="p-5 sm:p-6">
      <Fieldset className={SECTION}>
        <FieldsetLegend className="float-left mb-1 w-full p-0 text-lg font-semibold">{t.person}</FieldsetLegend>
        <div className={ROW}>
          <Field {...status("firstName")}>
            <FieldLabel>{t.firstName}</FieldLabel>
            <FieldControl render={<input className="input" />} name="firstName" maxLength={80} autoComplete="off" aria-invalid={Boolean(errors.firstName)} />
            <FieldMessage>{errors.firstName}</FieldMessage>
          </Field>
          <Field {...status("lastName")}>
            <FieldLabel>{t.lastName}</FieldLabel>
            <FieldControl render={<input className="input" />} name="lastName" maxLength={80} autoComplete="off" aria-invalid={Boolean(errors.lastName)} />
            <FieldMessage>{errors.lastName}</FieldMessage>
          </Field>
          <Field {...status("dob")}>
            <FieldLabel id="dob-label">{t.dob}</FieldLabel>
            {/* The date is typed, so its own boxes have no name: check it when it changes and when the person leaves it. */}
            <div
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) requestAnimationFrame(() => recheck("dob", false));
              }}
            >
              <DateField
                mode="type"
                lang={lang}
                name="dob"
                max={new Date().toLocaleDateString("en-CA")}
                labelledBy="dob-label"
                describedBy={errors.dob ? "dob-error" : undefined}
                invalid={Boolean(errors.dob)}
                onValueChange={() => requestAnimationFrame(() => recheck("dob", true))}
              />
            </div>
            <FieldMessage id="dob-error">{errors.dob}</FieldMessage>
          </Field>
          <Field {...status("uci")}>
            <FieldLabel>{t.uci} <span className="font-normal text-secondary">{t.optional}</span></FieldLabel>
            <FieldControl render={<input className="input font-mono" />} name="uci" inputMode="numeric" maxLength={7} autoComplete="off" aria-invalid={Boolean(errors.uci)} />
            {!errors.uci && <FieldDescription>{t.uciHint}</FieldDescription>}
            <FieldMessage>{errors.uci}</FieldMessage>
          </Field>
          <Field>
            <FieldLabel>{t.homeLanguage}</FieldLabel>
            <FieldControl
              name="language"
              defaultValue="en"
              render={
                <NativeSelect>
                  {LANGUAGES.map((l) => <option key={l} value={l}>{languages[l]}</option>)}
                </NativeSelect>
              }
            />
          </Field>
          <Field>
            <FieldLabel>{t.city} <span className="font-normal text-secondary">{t.optional}</span></FieldLabel>
            <FieldControl name="city" maxLength={80} autoComplete="off" />
          </Field>
          {/* REF-02: the interpreter question belongs with the family's language, on its own row. */}
          <label className="flex min-h-11 items-center gap-3 sm:col-span-2">
            <input type="checkbox" name="interpreter" className="checkbox checkbox-primary" />
            <span>{t.interpreter}</span>
          </label>
        </div>
      </Fieldset>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="p-5 sm:p-6">
      <Fieldset className={SECTION}>
        <FieldsetLegend className="float-left mb-1 w-full p-0 text-lg font-semibold">{t.needs}</FieldsetLegend>
        <div className={ROW}>
          <Field>
            <FieldLabel>{t.diagnosis} <span className="font-normal text-secondary">{t.optional}</span></FieldLabel>
            <FieldControl name="diagnosis" maxLength={300} autoComplete="off" />
            <FieldDescription>{t.diagnosisHint}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel>{t.living} <span className="font-normal text-secondary">{t.optional}</span></FieldLabel>
            <FieldControl
              name="living"
              defaultValue=""
              render={
                <NativeSelect>
                  <option value="">{t.chooseLiving}</option>
                  {LIVING_SITUATIONS.map((l) => <option key={l} value={l}>{livings[l]}</option>)}
                </NativeSelect>
              }
            />
          </Field>
          <Field>
            <FieldLabel>{t.school} <span className="font-normal text-secondary">{t.optional}</span></FieldLabel>
            <FieldControl name="school" maxLength={200} autoComplete="off" />
          </Field>
        </div>
        <span id="guardian-label" className="font-semibold">{t.guardian} <span className="font-normal text-secondary">{t.optional}</span></span>
        <div role="group" aria-labelledby="guardian-label" className="grid gap-4 sm:grid-cols-3">
          <Field>
            <FieldLabel>{t.guardianName}</FieldLabel>
            <FieldControl name="guardianName" maxLength={120} autoComplete="off" />
          </Field>
          <Field>
            <FieldLabel>{t.guardianRole}</FieldLabel>
            <FieldControl
              name="guardianRole"
              defaultValue=""
              render={
                <NativeSelect>
                  <option value="">{t.chooseRole}</option>
                  {GUARDIAN_ROLES.map((g) => <option key={g} value={g}>{guardianRoles[g]}</option>)}
                </NativeSelect>
              }
            />
          </Field>
          <Field>
            <FieldLabel>{t.guardianPhone}</FieldLabel>
            <FieldControl name="guardianPhone" type="tel" maxLength={40} autoComplete="off" />
          </Field>
        </div>
      </Fieldset>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="p-5 sm:p-6">
      <Fieldset className={SECTION}>
        <FieldsetLegend className="float-left mb-1 w-full p-0 text-lg font-semibold">{t.request}</FieldsetLegend>
        <div className="flex flex-col gap-1.5">
          <span id="service-label" className="font-semibold">{t.service}</span>
          <RadioGroup
            name="service"
            aria-labelledby="service-label"
            defaultValue={services.length === 1 ? services[0]!.kind : undefined}
            orientation="horizontal"
            color="primary"
            className="flex flex-wrap gap-x-6 gap-y-1"
            onValueChange={() => setErrors((e) => ({ ...e, service: undefined }))}
          >
            {services.map((s) => <RadioOption key={s.kind} value={s.kind} className="min-h-11">{s.label}</RadioOption>)}
          </RadioGroup>
          {errors.service && <FieldStatus status="error" attached={false}>{errors.service}</FieldStatus>}
        </div>
        <div className="flex flex-col gap-1.5">
          <span id="urgency-label" className="font-semibold">{t.howSoon}</span>
          <RadioGroup name="urgency" aria-labelledby="urgency-label" defaultValue="week" orientation="horizontal" color="primary" className="flex flex-wrap gap-x-6 gap-y-1">
            {REFERRAL_URGENCIES.map((u) => <RadioOption key={u} value={u} className="min-h-11">{urgencies[u]}</RadioOption>)}
          </RadioGroup>
        </div>
        <div className="flex flex-col gap-1.5">
          <span id="risks-label" className="font-semibold">{t.risks} <span className="font-normal text-secondary">{t.optional}</span></span>
          <span id="risks-hint" className="text-sm text-secondary">{t.risksHint}</span>
          <CheckboxGroup
            aria-labelledby="risks-label"
            aria-describedby="risks-hint"
            value={risks}
            onValueChange={setRisks}
            color="primary"
            className="grid gap-x-6 gap-y-1 sm:grid-cols-2"
          >
            {REFERRAL_RISKS.map((r) => <CheckboxOption key={r} value={r} className="min-h-11">{riskWords[r]}</CheckboxOption>)}
          </CheckboxGroup>
          {risks.map((r) => <input key={r} type="hidden" name="risks" value={r} />)}
        </div>
        <Field>
          <FieldLabel>{t.behaviors} <span className="font-normal text-secondary">{t.optional}</span></FieldLabel>
          <FieldControl name="behaviors" maxLength={2000} render={<Textarea rows={4} />} />
          <FieldDescription>{t.behaviorsHint}</FieldDescription>
        </Field>
        <Field {...status("reason")}>
          <FieldLabel>{t.reason}</FieldLabel>
          <FieldControl name="reason" maxLength={4000} aria-invalid={Boolean(errors.reason)} render={<Textarea rows={5} />} />
          {!errors.reason && <FieldDescription>{t.reasonHint}</FieldDescription>}
          <FieldMessage>{errors.reason}</FieldMessage>
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="font-semibold">{t.attach} <span className="font-normal text-secondary">{t.optional}</span></span>
          <FileUpload
            accept={ACCEPT}
            multiple={false}
            maxSize={DOCUMENT_MAX_BYTES}
            value={files}
            onFilesChange={(list) => {
              const next = list.slice(-1);
              setFiles(next);
              setErrors((e) => ({ ...e, file: check("file", new FormData(), next[0] ?? null, t) ?? undefined }));
            }}
            onReject={() => setErrors((e) => ({ ...e, file: t.errors.fileType }))}
            showRejections={false}
            previewImages={false}
            title={t.attach}
            hint={t.attachHint}
            // The real file input is the control: Tab reaches it, Enter or Space opens the picker, and
            // screen readers name it. The box around it only takes the mouse and dropped files, so it is
            // not a second button wrapped around the first (WCAG 4.1.2).
            role="none"
            tabIndex={-1}
            // Enter and Space open the picker from the input itself; the box never sees them.
            inputProps={{ tabIndex: 0, "aria-label": t.attach, onKeyDown: openPickerOnKey }}
          />
          {errors.file && <FieldStatus status="error" attached={false}>{errors.file}</FieldStatus>}
        </div>
      </Fieldset>
        </CardBody>
      </Card>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" color="primary" size="lg" loading={sending}>{sending ? t.sending : t.send}</Button>
        <span className="text-sm text-secondary">{t.sendNote}</span>
      </div>
    </form>
  );
}
